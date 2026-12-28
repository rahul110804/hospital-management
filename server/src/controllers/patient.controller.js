import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http.js";
import { audit } from "../utils/audit.js";
import { patientOf } from "../utils/profiles.js";
import { slotsFor } from "../services/slots.js";
import { dayString, firstError } from "../utils/validators.js";
import { parseDay, todayStr } from "../utils/dates.js";
import { USER_NAME, RX_INC, presentDoctor, presentAppointment, presentRx, presentInvoice } from "../utils/present.js";

const DOCTOR_INC = { doctor: { include: { user: USER_NAME } } };
const ORDER = [{ date: "asc" }, { startMinute: "asc" }];

// Build tenant-scoped where clause for patient
const patientWhere = (patient, req) => {
  const where = { patientId: patient.id };
  if (req.user.activeOrganizationId) where.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) where.branchId = req.user.activeBranchId;
  return where;
};

export const stats = async (req, res) => {
  const patient = await patientOf(req);
  const today = parseDay(todayStr());
  const where = patientWhere(patient, req);

  const [upcoming, rxCount, pending] = await Promise.all([
    prisma.appointment.findMany({
      where: { ...where, status: "booked", date: { gte: today } },
      include: DOCTOR_INC,
      orderBy: ORDER,
    }),
    prisma.prescription.count({ where: { ...where, status: "verified" } }),
    prisma.invoice.aggregate({ where: { ...where, status: "pending" }, _sum: { totalPaise: true } }),
  ]);

  res.json({
    upcoming: upcoming.length,
    next: upcoming[0] ? presentAppointment(upcoming[0]) : null,
    prescriptions: rxCount,
    pendingAmount: (pending._sum.totalPaise || 0) / 100,
  });
};

export const listDoctors = async (req, res) => {
  const where = { status: "active", deletedAt: null, user: { status: "active", deletedAt: null } };
  if (req.user.activeOrganizationId) where.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) where.branchId = req.user.activeBranchId;

  const doctors = await prisma.doctor.findMany({
    where,
    include: { user: USER_NAME },
    orderBy: { experienceYears: "desc" },
  });
  res.json({ doctors: doctors.map(presentDoctor) });
};

export const doctorSlots = async (req, res) => {
  const { slots } = await slotsFor(req.params.id, String(req.query.date || ""));
  res.json({ slots: slots.map((s) => ({ time: s.time, available: s.available })) });
};

const bookSchema = z.object({
  doctorId: z.string().uuid("Select a doctor"),
  date: dayString,
  slot: z.string().min(1, "Pick a time slot"),
  reason: z.string().trim().max(300).default(""),
});

export const bookAppointment = async (req, res) => {
  const p = bookSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const patient = await patientOf(req);
  const { doctor, date, slots } = await slotsFor(p.data.doctorId, p.data.date);

  const slot = slots.find((s) => s.time === p.data.slot);
  if (!slot) throw new HttpError(400, "Invalid time slot");
  if (!slot.available) throw new HttpError(409, "That slot isn't available, pick another");

  const openWhere = { patientId: patient.id, status: "booked", date: { gte: parseDay(todayStr()) } };
  if (req.user.activeOrganizationId) openWhere.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) openWhere.branchId = req.user.activeBranchId;

  const open = await prisma.appointment.count({ where: openWhere });
  if (open >= 10) throw new HttpError(400, "You have too many upcoming appointments");

  const clashWhere = { patientId: patient.id, date, startMinute: slot.minute, status: { not: "cancelled" } };
  if (req.user.activeOrganizationId) clashWhere.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) clashWhere.branchId = req.user.activeBranchId;

  const clash = await prisma.appointment.findFirst({ where: clashWhere });
  if (clash) throw new HttpError(409, "You already have an appointment at that time");

  const appointmentData = { patientId: patient.id, doctorId: doctor.id, date, startMinute: slot.minute, reason: p.data.reason };
  if (req.user.activeOrganizationId) appointmentData.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) appointmentData.branchId = req.user.activeBranchId;

  let appointment;
  try {
    appointment = await prisma.appointment.create({
      data: appointmentData,
      include: DOCTOR_INC,
    });
  } catch (e) {
    // The database's unique index is the final guard against two people booking at the same instant.
    if (e?.code === "P2002") throw new HttpError(409, "That slot was just taken, pick another");
    throw e;
  }

  audit(req, "patient.appointment.book", "appointment", appointment.id);
  res.status(201).json({ appointment: presentAppointment(appointment) });
};

export const myAppointments = async (req, res) => {
  const patient = await patientOf(req);
  const where = patientWhere(patient, req);
  const rows = await prisma.appointment.findMany({
    where,
    include: DOCTOR_INC,
    orderBy: [{ date: "desc" }, { startMinute: "asc" }],
  });
  res.json({ appointments: rows.map(presentAppointment) });
};

export const cancelAppointment = async (req, res) => {
  const patient = await patientOf(req);
  const where = { id: req.params.id, patientId: patient.id, status: "booked" };
  if (req.user.activeOrganizationId) where.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) where.branchId = req.user.activeBranchId;

  const r = await prisma.appointment.updateMany({
    where,
    data: { status: "cancelled" },
  });
  if (r.count === 0) throw new HttpError(404, "Booked appointment not found");
  audit(req, "patient.appointment.cancel", "appointment", req.params.id);
  res.json({ ok: true });
};

export const myPrescriptions = async (req, res) => {
  const patient = await patientOf(req);
  const where = patientWhere(patient, req);
  where.status = "verified";

  const rows = await prisma.prescription.findMany({
    where,
    include: RX_INC,
    orderBy: { createdAt: "desc" },
  });
  audit(req, "patient.prescriptions.view", "prescription", null);
  res.json({ prescriptions: rows.map(presentRx) });
};

export const myInvoices = async (req, res) => {
  const patient = await patientOf(req);
  const where = patientWhere(patient, req);

  const rows = await prisma.invoice.findMany({
    where,
    include: { items: { orderBy: { position: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
  res.json({ invoices: rows.map(presentInvoice) });
};