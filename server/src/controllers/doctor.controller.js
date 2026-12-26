import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http.js";
import { audit } from "../utils/audit.js";
import { doctorOf } from "../utils/profiles.js";
import { firstError } from "../utils/validators.js";
import { parseDay, todayStr } from "../utils/dates.js";
import { USER_SEL, RX_INC, presentAppointment, presentRx, presentPatient } from "../utils/present.js";

const PATIENT_INC = { patient: { include: { user: USER_SEL } } };

export const stats = async (req, res) => {
  const doctor = await doctorOf(req);
  const today = parseDay(todayStr());
  const mine = { doctorId: doctor.id };

  const [todayList, upcoming, completed, patientRows, rxCount] = await Promise.all([
    prisma.appointment.findMany({
      where: { ...mine, date: today, status: { not: "cancelled" } },
      include: PATIENT_INC,
      orderBy: { startMinute: "asc" },
    }),
    prisma.appointment.count({ where: { ...mine, status: "booked", date: { gte: today } } }),
    prisma.appointment.count({ where: { ...mine, status: "completed" } }),
    prisma.appointment.findMany({
      where: { ...mine, status: { not: "cancelled" } },
      distinct: ["patientId"],
      select: { patientId: true },
    }),
    prisma.prescription.count({ where: mine }),
  ]);

  res.json({
    stats: { today: todayList.length, upcoming, completed, patients: patientRows.length, prescriptions: rxCount },
    today: todayList.map(presentAppointment),
  });
};

export const listAppointments = async (req, res) => {
  const doctor = await doctorOf(req);
  const range = ["today", "upcoming", "all"].includes(req.query.range) ? req.query.range : "today";
  const today = parseDay(todayStr());

  const where = { doctorId: doctor.id };
  if (range === "today") where.date = today;
  if (range === "upcoming") where.date = { gte: today };

  const rows = await prisma.appointment.findMany({
    where,
    include: PATIENT_INC,
    orderBy: range === "all" ? [{ date: "desc" }, { startMinute: "asc" }] : [{ date: "asc" }, { startMinute: "asc" }],
    take: 500,
  });
  res.json({ appointments: rows.map(presentAppointment) });
};

export const setAppointmentStatus = async (req, res) => {
  const p = z.object({ status: z.enum(["completed", "cancelled"]) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: "Status must be completed or cancelled" });

  const doctor = await doctorOf(req);
  const r = await prisma.appointment.updateMany({
    where: { id: req.params.id, doctorId: doctor.id, status: "booked" },
    data: { status: p.data.status },
  });
  if (r.count === 0) throw new HttpError(404, "Booked appointment not found");

  audit(req, "doctor.appointment.status", "appointment", req.params.id, { status: p.data.status });
  res.json({ ok: true });
};

export const myPatients = async (req, res) => {
  const doctor = await doctorOf(req);
  const rows = await prisma.appointment.findMany({
    where: { doctorId: doctor.id, status: { not: "cancelled" } },
    include: PATIENT_INC,
  });

  const map = new Map();
  for (const a of rows) {
    if (!a.patient) continue;
    const e = map.get(a.patientId) || { ...presentPatient(a.patient), name: a.patient.user.name, email: a.patient.user.email, visits: 0, lastVisit: null };
    e.visits++;
    if (!e.lastVisit || a.date > e.lastVisit) e.lastVisit = a.date;
    map.set(a.patientId, e);
  }
  res.json({ patients: [...map.values()] });
};

const med = z.object({
  name: z.string().trim().min(1, "Every medicine needs a name").max(120),
  dosage: z.string().trim().max(60).default(""),
  frequency: z.string().trim().max(60).default(""),
  duration: z.string().trim().max(60).default(""),
  notes: z.string().trim().max(200).default(""),
});

const rxSchema = z.object({
  patientId: z.string().uuid("Select a patient"),
  appointmentId: z.union([z.string().uuid(), z.literal("")]).optional(),
  diagnosis: z.string().trim().min(2, "Diagnosis is required").max(300),
  notes: z.string().trim().max(1000).default(""),
  medicines: z.array(med).min(1, "Add at least one medicine").max(30),
});

export const createPrescription = async (req, res) => {
  const p = rxSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const doctor = await doctorOf(req);
  const { patientId, appointmentId, medicines, ...data } = p.data;

  // Care-relationship check: a doctor may only prescribe for patients they actually have an appointment with.
  const related = await prisma.appointment.findFirst({
    where: { doctorId: doctor.id, patientId, status: { in: ["booked", "completed"] } },
    select: { id: true },
  });
  if (!related)
    throw new HttpError(403, "You can only prescribe for patients you have an appointment with");

  if (appointmentId) {
    const own = await prisma.appointment.findFirst({
      where: { id: appointmentId, doctorId: doctor.id, patientId },
      select: { id: true },
    });
    if (!own) throw new HttpError(404, "Appointment not found for this patient");
  }

  const rx = await prisma.prescription.create({
    data: {
      ...data,
      patientId,
      doctorId: doctor.id,
      appointmentId: appointmentId || null,
      status: "verified",
      source: "manual",
      verifiedByUserId: req.user.id,
      verifiedAt: new Date(),
      items: { create: medicines.map((m, position) => ({ ...m, position })) },
    },
    include: RX_INC,
  });

  audit(req, "doctor.prescription.create", "prescription", rx.id);
  res.status(201).json({ prescription: presentRx(rx) });
};

export const listPrescriptions = async (req, res) => {
  const doctor = await doctorOf(req);
  const rows = await prisma.prescription.findMany({
    where: { doctorId: doctor.id, status: "verified" },
    include: RX_INC,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  res.json({ prescriptions: rows.map(presentRx) });
};