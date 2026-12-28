import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { audit } from "../utils/audit.js";
import { doctorOf } from "../utils/profiles.js";
import { evaluateClinicalAccess, clinicalAccess } from "../middleware/clinicalAccess.js";
import { firstError } from "../utils/validators.js";
import { readPrescriptionImage } from "../services/cloudflareAi.js";
import { hardenImage } from "../middleware/upload.js";

const REVIEW_BELOW = 0.9; // lines under this must be ticked by the doctor
const PLACEHOLDER_DX = "To be reviewed";
const DAILY_LIMIT = Number(process.env.RX_SCAN_DAILY_LIMIT) || 40;

// Wrong-patient mistakes are dangerous: flag when the name on paper shares no word with the selected patient.
const STOP = new Set(["mrs", "mr", "ms", "miss", "shri", "smt", "dr", "master", "baby"]);
const tokens = (s = "") =>
  String(s).toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((t) => t.length >= 3 && !STOP.has(t));

function nameMismatch(paperName, patientName) {
  const a = tokens(paperName);
  if (a.length === 0) return false; // nothing written, nothing to compare
  const b = tokens(patientName);
  return !a.some((t) => b.some((u) => u.includes(t) || t.includes(u)));
}

/* =========================================================
   POST scan: photo in, draft out. Nothing is visible to the patient yet.
   ========================================================= */
const createSchema = z.object({
  patientId: z.string().uuid("Select a patient"),
  appointmentId: z.union([z.string().uuid(), z.literal("")]).optional(),
});

export const scanPrescription = async (req, res) => {
  if (!req.file) throw new HttpError(400, "Prescription image is required");
  const p = createSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });
  const { patientId, appointmentId } = p.data;

  // Clinical access: verify doctor may scan for this patient
  if (!req.clinicalAccess?.granted) {
    return res.status(403).json({ message: req.clinicalAccess?.reason || "Access denied" });
  }

  const doctor = await doctorOf(req);

  const patientWhere = { id: patientId, deletedAt: null };
  if (req.user.activeOrganizationId) patientWhere.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) patientWhere.branchId = req.user.activeBranchId;

  const patient = await prisma.patient.findFirst({
    where: patientWhere,
    include: { user: { select: { name: true } } },
  });
  if (!patient) throw new HttpError(404, "Patient not found");

  // all cheap checks BEFORE spending an AI call
  // Clinical access middleware (running in the route) already validated:
  //   1. Direct care (appointment), 2. Same-coverage, 3. Delegation grants, 4. Break-glass
  // The appointment check below would incorrectly block doctors with grant/break-glass access,
  // so we skip it and rely on the middleware's policy-based evaluation instead.
  //
  // If a strict appointment-only requirement is ever needed, re-introduce this check
  // and disable the corresponding clinical access scopes in evaluateClinicalAccess.

  if (appointmentId) {
    const ownWhere = { id: appointmentId, doctorId: doctor.id, patientId };
    if (req.user.activeOrganizationId) ownWhere.organizationId = req.user.activeOrganizationId;
    if (req.user.activeBranchId) ownWhere.branchId = req.user.activeBranchId;

    const own = await prisma.appointment.findFirst({
      where: ownWhere,
      select: { id: true },
    });
    if (!own) throw new HttpError(404, "Appointment not found for this patient");
  }

  const todayWhere = { doctorId: doctor.id, source: "ocr", createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } };
  if (req.user.activeOrganizationId) todayWhere.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) todayWhere.branchId = req.user.activeBranchId;

  const todayCount = await prisma.prescription.count({ where: todayWhere });
  if (todayCount >= DAILY_LIMIT)
    throw new HttpError(429, "Daily scan limit reached. Try again tomorrow or write the prescription manually.");

  const { buffer, mimeType } = await hardenImage(req.file.buffer);
  const reading = await readPrescriptionImage(buffer, mimeType);

  const mismatch = nameMismatch(reading.patient_name, patient.user.name);
  const warnings = [];
  if (mismatch)
    warnings.push(
      `The name on the paper ("${reading.patient_name}") doesn't match the selected patient (${patient.user.name}).`
    );

  // one transaction: a failure midway can't leave a half-created draft behind
  const { rx, scan } = await prisma.$transaction(async (tx) => {
    const rxData = {
      patientId,
      doctorId: doctor.id,
      appointmentId: appointmentId || null,
      diagnosis: reading.diagnosis || PLACEHOLDER_DX,
      notes: "",
      status: "draft",
      source: "ocr",
      imageUrl: null,
    };
    if (req.user.activeOrganizationId) rxData.organizationId = req.user.activeOrganizationId;
    if (req.user.activeBranchId) rxData.branchId = req.user.activeBranchId;

    const rx = await tx.prescription.create({ data: rxData });

    const scanData = {
      prescriptionId: rx.id,
      status: "draft",
      imageUrl: null,
      provider: "cloudflare",
      model: env.cloudflare.visionModel,
      rawAiOutput: reading.rawAiOutput ?? null,
      patientNameMatch: reading.patient_name ? !mismatch : null,
      confidenceScore: null,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    };
    if (req.user.activeOrganizationId) scanData.organizationId = req.user.activeOrganizationId;
    if (req.user.activeBranchId) scanData.branchId = req.user.activeBranchId;

    const scan = await tx.prescriptionScan.create({ data: scanData });

    await tx.prescriptionScanItem.createMany({
      data: reading.medicines.map((m, position) => ({
        scanId: scan.id,
        name: m.name,
        dosage: m.dosage,
        frequency: m.frequency,
        duration: m.duration,
        notes: m.notes,
        ocrConfidence: m.confidence ?? null,
        position,
        needsReview: (m.confidence ?? 0) < REVIEW_BELOW,
        userConfirmed: false,
        editedByUser: false,
      })),
    });

    return { rx, scan };
  });

  audit(req, "doctor.prescription.scan", "prescription_scan", scan.id, {
    prescriptionId: rx.id,
    medicineCount: reading.medicines.length,
    lowConfidenceCount: reading.medicines.filter((m) => (m.confidence ?? 0) < REVIEW_BELOW).length,
    nameMismatch: mismatch,
  });

  const items = await prisma.prescriptionScanItem.findMany({ where: { scanId: scan.id }, orderBy: { position: "asc" } });

  res.status(201).json({
    scan: {
      id: scan.id,
      status: scan.status,
      patientName: patient.user.name,
      patientNameMatch: scan.patientNameMatch,
      patientNameMismatch: mismatch,
      warnings,
      confidenceScore: scan.confidenceScore,
      aiReading: { patient_name: reading.patient_name, diagnosis: reading.diagnosis, medicines: reading.medicines },
      items: items.map((i) => ({
        id: i.id,
        name: i.name,
        dosage: i.dosage,
        frequency: i.frequency,
        duration: i.duration,
        notes: i.notes,
        ocrConfidence: i.ocrConfidence,
        needsReview: i.needsReview,
        userConfirmed: i.userConfirmed,
        editedByUser: i.editedByUser,
        originalName: i.originalName,
      })),
    },
    prescriptionId: rx.id,
  });
};

/* =========================================================
   POST review: the doctor's signed-off version.
   Everything that matters is decided HERE from the database, never from client flags.
   ========================================================= */
const reviewItem = z.object({
  id: z.string().max(64).optional(), // an existing scan line; omit it (or send any id) for lines the doctor added
  name: z.string().trim().min(1, "Every medicine needs a name").max(120),
  dosage: z.string().trim().max(60).default(""),
  frequency: z.string().trim().max(60).default(""),
  duration: z.string().trim().max(60).default(""),
  notes: z.string().trim().max(200).default(""),
  userConfirmed: z.boolean().default(false),
});

const reviewSchema = z.object({
  scanId: z.string().uuid(),
  patientNameConfirmed: z.boolean(),
  medicines: z.array(reviewItem).min(1, "Add at least one medicine").max(30),
  diagnosis: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1000).default(""),
});

const FIELDS = ["name", "dosage", "frequency", "duration", "notes"];
const changed = (existing, m) => FIELDS.some((k) => (existing[k] || "") !== (m[k] || ""));

export const reviewScan = async (req, res) => {
  const p = reviewSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });
  const { scanId, patientNameConfirmed, medicines, diagnosis, notes } = p.data;

  const doctor = await doctorOf(req);

  // the doctor's id is part of the lookup: someone else's scan simply "doesn't exist"
  const scanWhere = { id: scanId, prescription: { doctorId: doctor.id } };
  if (req.user.activeOrganizationId) scanWhere.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) scanWhere.branchId = req.user.activeBranchId;

  const scan = await prisma.prescriptionScan.findFirst({
    where: scanWhere,
    include: { prescription: true, items: { orderBy: { position: "asc" } } },
  });
  if (!scan) throw new HttpError(404, "Scan not found");
  if (scan.status !== "draft") throw new HttpError(409, "Scan already reviewed");

  if (!patientNameConfirmed) throw new HttpError(400, "Please confirm the patient name before verifying");

  const finalDx = (diagnosis || scan.prescription.diagnosis || "").trim();
  if (finalDx.length < 2 || finalDx === PLACEHOLDER_DX) throw new HttpError(400, "Enter the diagnosis before verifying");

  // match submitted lines to THIS scan's lines only; any other id is treated as a brand-new line
  const byId = new Map(scan.items.map((i) => [i.id, i]));
  const kept = medicines.map((m) => ({ m, existing: m.id ? byId.get(m.id) ?? null : null }));

  const keptIds = kept.filter((k) => k.existing).map((k) => k.existing.id);
  if (new Set(keptIds).size !== keptIds.length) throw new HttpError(400, "Duplicate line in request");

  // uncertain lines that are still in the prescription must be confirmed (flags come from the DB, not the client)
  const unconfirmed = kept.filter((k) => k.existing?.needsReview && !k.m.userConfirmed);
  if (unconfirmed.length)
    throw new HttpError(400, `Please confirm the ${unconfirmed.length} uncertain line(s) before verifying`);

  // accuracy tracking against the original AI reading
  const editedCount = kept.filter((k) => k.existing && changed(k.existing, k.m)).length;
  const addedCount = kept.filter((k) => !k.existing).length;
  const removedCount = scan.items.length - keptIds.length;
  const denominator = scan.items.length + addedCount;
  const matchRate = denominator ? Math.round(((keptIds.length - editedCount) / denominator) * 1000) / 10 : null;
  const confidenceScore =
    scan.items.reduce((sum, i) => sum + (i.ocrConfidence ?? 0), 0) / Math.max(1, scan.items.length);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // claim the draft atomically: a double click or two tabs can only verify once
    const claimed = await tx.prescriptionScan.updateMany({
      where: { id: scan.id, status: "draft" },
      data: { status: "verified", confidenceScore },
    });
    if (claimed.count === 0) throw new HttpError(409, "Scan already reviewed");

    // keep the audit trail of what the AI read vs what the doctor decided
    let nextPosition = scan.items.length;
    for (const { m, existing } of kept) {
      const fields = { name: m.name, dosage: m.dosage, frequency: m.frequency, duration: m.duration, notes: m.notes };
      if (existing) {
        const edited = changed(existing, m);
        await tx.prescriptionScanItem.update({
          where: { id: existing.id },
          data: {
            ...fields,
            needsReview: false,
            userConfirmed: true,
            editedByUser: edited,
            originalName: edited ? existing.name : existing.originalName,
          },
        });
      } else {
        await tx.prescriptionScanItem.create({
          data: {
            scanId: scan.id,
            ...fields,
            ocrConfidence: null,
            position: nextPosition++,
            needsReview: false,
            userConfirmed: true,
            editedByUser: true,
            originalName: null,
          },
        });
      }
    }

    // THE PRESCRIPTION ITSELF: this is what the patient and the doctor's list actually display
    await tx.prescriptionItem.deleteMany({ where: { prescriptionId: scan.prescriptionId } });
    await tx.prescriptionItem.createMany({
      data: kept.map(({ m, existing }, position) => ({
        prescriptionId: scan.prescriptionId,
        name: m.name,
        dosage: m.dosage,
        frequency: m.frequency,
        duration: m.duration,
        notes: m.notes,
        ocrConfidence: existing?.ocrConfidence ?? null,
        position,
      })),
    });

    await tx.prescription.update({
      where: { id: scan.prescriptionId },
      data: {
        status: "verified",
        source: "ocr",
        verifiedByUserId: req.user.id, // a USER id, not the doctor profile id
        verifiedAt: now,
        diagnosis: finalDx,
        notes, // exactly what the doctor wrote, never a placeholder
      },
    });

    await tx.rxAccuracy.upsert({
      where: { scanId: scan.id },
      create: { scanId: scan.id, editedCount, addedCount, removedCount, matchRate },
      update: { editedCount, addedCount, removedCount, matchRate },
    });
  });

  audit(req, "doctor.prescription.scan.review", "prescription_scan", scan.id, {
    prescriptionId: scan.prescriptionId,
    editedCount,
    addedCount,
    removedCount,
    matchRate,
    medicineCount: medicines.length,
  });

  res.json({
    ok: true,
    prescriptionId: scan.prescriptionId,
    accuracy: { editedCount, addedCount, removedCount, matchRate },
  });
};