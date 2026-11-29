import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { hashPassword } from "../utils/passwords.js";
import { audit } from "../utils/audit.js";
import { HttpError } from "../utils/http.js";
import {
  nameSchema, emailSchema, passwordSchema, phoneSchema, dayString, STAFF_ROLES, firstError,
} from "../utils/validators.js";
import { parseDay, todayStr, addDays, dayKey, defaultBlocks, dobFromAge, dobToAge } from "../utils/dates.js";
import {
  USER_SEL, USER_NAME, toPaise,
  presentDoctor, presentPatient, presentStaff, presentAppointment, presentInvoice,
} from "../utils/present.js";

const live = { deletedAt: null };
const bad = (res, parsed) => res.status(400).json({ message: firstError(parsed) });
const activeEnum = z.enum(["active", "inactive"]);
const shiftEnum = z.enum(["morning", "evening", "night"]);
const money = z.coerce.number().min(0).max(1_000_000);

/* ---------------- doctors ---------------- */
const doctorCreate = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema.default(""),
  specialization: z.string().trim().min(2, "Specialization is required").max(80),
  registrationNo: z.string().trim().max(40).default(""),
  fees: money.default(500),
  experience: z.coerce.number().int().min(0).max(70).default(0),
});

const doctorUpdate = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
  specialization: z.string().trim().min(2).max(80).optional(),
  registrationNo: z.string().trim().max(40).optional(),
  fees: money.optional(),
  experience: z.coerce.number().int().min(0).max(70).optional(),
  status: activeEnum.optional(),
});

export const listDoctors = async (_, res) => {
  const doctors = await prisma.doctor.findMany({
    where: live,
    include: { user: USER_SEL },
    orderBy: { createdAt: "desc" },
  });
  res.json({ doctors: doctors.map(presentDoctor) });
};

export const createDoctor = async (req, res) => {
  const p = doctorCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const d = p.data;

  if (await prisma.user.findUnique({ where: { email: d.email } }))
    throw new HttpError(409, "Email already registered");

  const user = await prisma.user.create({
    data: {
      email: d.email,
      name: d.name,
      role: "doctor",
      passwordHash: await hashPassword(d.password),
      emailVerifiedAt: new Date(), // the admin vouches for this account
      doctor: {
        create: {
          specialization: d.specialization,
          registrationNo: d.registrationNo || null,
          feePaise: toPaise(d.fees),
          experienceYears: d.experience,
          phone: d.phone,
          schedules: { create: defaultBlocks() },
        },
      },
    },
    include: { doctor: { include: { user: USER_SEL } } },
  });

  audit(req, "admin.doctor.create", "doctor", user.doctor.id);
  res.status(201).json({ doctor: presentDoctor(user.doctor) });
};

export const updateDoctor = async (req, res) => {
  const p = doctorUpdate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const doctor = await prisma.doctor.findFirst({ where: { id: req.params.id, ...live } });
  if (!doctor) throw new HttpError(404, "Doctor not found");

  const { name, fees, experience, registrationNo, ...rest } = p.data;
  const updated = await prisma.doctor.update({
    where: { id: doctor.id },
    data: {
      ...rest,
      ...(fees !== undefined && { feePaise: toPaise(fees) }),
      ...(experience !== undefined && { experienceYears: experience }),
      ...(registrationNo !== undefined && { registrationNo: registrationNo || null }),
      ...(name && { user: { update: { name } } }),
    },
    include: { user: USER_SEL },
  });

  audit(req, "admin.doctor.update", "doctor", doctor.id, { fields: Object.keys(p.data) });
  res.json({ doctor: presentDoctor(updated) });
};

// Soft delete: the medical history stays, the login stops working.
export const deleteDoctor = async (req, res) => {
  const doctor = await prisma.doctor.findFirst({ where: { id: req.params.id, ...live } });
  if (!doctor) throw new HttpError(404, "Doctor not found");
  const now = new Date();

  await prisma.$transaction([
    prisma.doctor.update({ where: { id: doctor.id }, data: { deletedAt: now, status: "inactive" } }),
    prisma.user.update({ where: { id: doctor.userId }, data: { deletedAt: now, status: "suspended" } }),
    prisma.session.updateMany({ where: { userId: doctor.userId, revokedAt: null }, data: { revokedAt: now } }),
    prisma.appointment.updateMany({
      where: { doctorId: doctor.id, status: "booked", date: { gte: parseDay(todayStr()) } },
      data: { status: "cancelled" },
    }),
  ]);

  audit(req, "admin.doctor.delete", "doctor", doctor.id);
  res.json({ ok: true });
};

/* ---------------- patients ---------------- */
const patientShape = {
  gender: z.enum(["male", "female", "other"]).optional(),
  bloodGroup: z.string().trim().max(5).optional(),
  phone: phoneSchema.optional(),
  address: z.string().trim().max(300).optional(),
  age: z.coerce.number().int().min(0).max(120).optional(),
  dateOfBirth: dayString.optional(),
};
const patientCreate = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema, ...patientShape });
const patientUpdate = z.object({ name: nameSchema.optional(), ...patientShape });

const dobFrom = ({ dateOfBirth, age }) =>
  dateOfBirth ? parseDay(dateOfBirth) : age !== undefined ? dobFromAge(age) : undefined;

export const listPatients = async (_, res) => {
  const patients = await prisma.patient.findMany({
    where: live,
    include: { user: USER_SEL },
    orderBy: { createdAt: "desc" },
  });
  res.json({ patients: patients.map(presentPatient) });
};

export const createPatient = async (req, res) => {
  const p = patientCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const d = p.data;

  if (await prisma.user.findUnique({ where: { email: d.email } }))
    throw new HttpError(409, "Email already registered");

  const user = await prisma.user.create({
    data: {
      email: d.email,
      name: d.name,
      role: "patient",
      passwordHash: await hashPassword(d.password),
      patient: {
        create: {
          dateOfBirth: dobFrom(d) ?? null,
          gender: d.gender ?? "male",
          bloodGroup: d.bloodGroup ?? "",
          phone: d.phone ?? "",
          address: d.address ?? "",
          consents: { create: { purpose: "care_and_records", source: "admin_on_behalf", ip: req.ip } },
        },
      },
    },
    include: { patient: { include: { user: USER_SEL } } },
  });

  audit(req, "admin.patient.create", "patient", user.patient.id);
  res.status(201).json({ patient: presentPatient(user.patient) });
};

export const updatePatient = async (req, res) => {
  const p = patientUpdate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const patient = await prisma.patient.findFirst({ where: { id: req.params.id, ...live } });
  if (!patient) throw new HttpError(404, "Patient not found");

  const { name, age, dateOfBirth, ...rest } = p.data;
  // Don't overwrite a precise date of birth just because the form re-sent the same age.
  const sameAge = !dateOfBirth && patient.dateOfBirth && age === dobToAge(patient.dateOfBirth);
  const dob = sameAge ? undefined : dobFrom({ dateOfBirth, age });

  const updated = await prisma.patient.update({
    where: { id: patient.id },
    data: {
      ...rest,
      ...(dob !== undefined && { dateOfBirth: dob }),
      ...(name && { user: { update: { name } } }),
    },
    include: { user: USER_SEL },
  });

  audit(req, "admin.patient.update", "patient", patient.id, { fields: Object.keys(p.data) });
  res.json({ patient: presentPatient(updated) });
};

// Soft delete: medical records and invoices are kept.
export const deletePatient = async (req, res) => {
  const patient = await prisma.patient.findFirst({ where: { id: req.params.id, ...live } });
  if (!patient) throw new HttpError(404, "Patient not found");
  const now = new Date();

  await prisma.$transaction([
    prisma.patient.update({ where: { id: patient.id }, data: { deletedAt: now } }),
    prisma.user.update({ where: { id: patient.userId }, data: { deletedAt: now, status: "suspended" } }),
    prisma.session.updateMany({ where: { userId: patient.userId, revokedAt: null }, data: { revokedAt: now } }),
    prisma.appointment.updateMany({
      where: { patientId: patient.id, status: "booked", date: { gte: parseDay(todayStr()) } },
      data: { status: "cancelled" },
    }),
  ]);

  audit(req, "admin.patient.delete", "patient", patient.id);
  res.json({ ok: true });
};

/* ---------------- staff ---------------- */
const staffCreate = z.object({
  name: nameSchema,
  role: z.enum(STAFF_ROLES),
  phone: phoneSchema.default(""),
  shift: shiftEnum.default("morning"),
});
const staffUpdate = z.object({
  name: nameSchema.optional(),
  role: z.enum(STAFF_ROLES).optional(),
  phone: phoneSchema.optional(),
  shift: shiftEnum.optional(),
  status: activeEnum.optional(),
});

export const listStaff = async (_, res) => {
  const staff = await prisma.staff.findMany({ where: live, orderBy: { createdAt: "desc" } });
  res.json({ staff: staff.map(presentStaff) });
};

export const createStaff = async (req, res) => {
  const p = staffCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const member = await prisma.staff.create({ data: p.data });
  audit(req, "admin.staff.create", "staff", member.id);
  res.status(201).json({ member: presentStaff(member) });
};

export const updateStaff = async (req, res) => {
  const p = staffUpdate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const exists = await prisma.staff.findFirst({ where: { id: req.params.id, ...live } });
  if (!exists) throw new HttpError(404, "Staff member not found");
  const member = await prisma.staff.update({ where: { id: exists.id }, data: p.data });
  audit(req, "admin.staff.update", "staff", member.id, { fields: Object.keys(p.data) });
  res.json({ member: presentStaff(member) });
};

export const deleteStaff = async (req, res) => {
  const exists = await prisma.staff.findFirst({ where: { id: req.params.id, ...live } });
  if (!exists) throw new HttpError(404, "Staff member not found");
  await prisma.staff.update({ where: { id: exists.id }, data: { deletedAt: new Date(), status: "inactive" } });
  audit(req, "admin.staff.delete", "staff", exists.id);
  res.json({ ok: true });
};

/* ---------------- appointments (oversight) ---------------- */
const apptStatus = z.enum(["booked", "completed", "cancelled"]);

export const listAppointments = async (req, res) => {
  const q = z.object({ status: apptStatus.optional() }).safeParse(req.query);
  if (!q.success) return bad(res, q);
  const rows = await prisma.appointment.findMany({
    where: q.data.status ? { status: q.data.status } : {},
    include: {
      doctor: { include: { user: USER_NAME } },
      patient: { include: { user: USER_NAME } },
    },
    orderBy: [{ date: "desc" }, { startMinute: "asc" }],
    take: 500,
  });
  res.json({ appointments: rows.map(presentAppointment) });
};

export const setAppointmentStatus = async (req, res) => {
  const p = z.object({ status: apptStatus }).safeParse(req.body);
  if (!p.success) return bad(res, p);
  await prisma.appointment.update({ where: { id: req.params.id }, data: { status: p.data.status } });
  audit(req, "admin.appointment.status", "appointment", req.params.id, { status: p.data.status });
  res.json({ ok: true });
};

/* ---------------- billing ---------------- */
const invoiceCreate = z.object({
  patientId: z.string().uuid("Select a patient"),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1, "Every item needs a description").max(120),
        amount: z.coerce.number().min(0, "Amount cannot be negative").max(10_000_000),
      })
    )
    .min(1, "Add at least one item")
    .max(50),
});

const INVOICE_INC = {
  items: { orderBy: { position: "asc" } },
  patient: { include: { user: USER_NAME } },
};

export const listInvoices = async (_, res) => {
  const invoices = await prisma.invoice.findMany({
    include: INVOICE_INC,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  res.json({ invoices: invoices.map(presentInvoice) });
};

export const createInvoice = async (req, res) => {
  const p = invoiceCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);

  const patient = await prisma.patient.findFirst({ where: { id: p.data.patientId, ...live } });
  if (!patient) throw new HttpError(404, "Patient not found");

  const items = p.data.items.map((i, n) => ({
    description: i.description,
    amountPaise: toPaise(i.amount),
    position: n,
  }));
  const invoice = await prisma.invoice.create({
    data: {
      patientId: patient.id,
      totalPaise: items.reduce((s, i) => s + i.amountPaise, 0),
      items: { create: items },
    },
    include: INVOICE_INC,
  });

  audit(req, "admin.invoice.create", "invoice", invoice.id);
  res.status(201).json({ invoice: presentInvoice(invoice) });
};

export const payInvoice = async (req, res) => {
  const p = z.object({ method: z.enum(["cash", "card", "upi"]).default("cash") }).safeParse(req.body ?? {});
  if (!p.success) return bad(res, p);

  const invoice = await prisma.invoice.findUnique({ where: { id: req.params.id } });
  if (!invoice) throw new HttpError(404, "Invoice not found");

  await prisma.$transaction(async (tx) => {
    const r = await tx.invoice.updateMany({
      where: { id: invoice.id, status: "pending" },
      data: { status: "paid", paidAt: new Date() },
    });
    if (r.count === 0) throw new HttpError(409, "Invoice is already paid");
    await tx.payment.create({
      data: {
        invoiceId: invoice.id,
        amountPaise: invoice.totalPaise,
        method: p.data.method,
        recordedByUserId: req.user.id,
      },
    });
  });

  audit(req, "admin.invoice.pay", "invoice", invoice.id, { method: p.data.method });
  res.json({ ok: true });
};

/* ---------------- analytics ---------------- */
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const stats = async (_, res) => {
  const base = parseDay(todayStr());
  const monthStart = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 5, 1));

  const [doctors, patients, staff, byStatus, paid, pending, windowAppts, paidInvoices] = await Promise.all([
    prisma.doctor.count({ where: live }),
    prisma.patient.count({ where: live }),
    prisma.staff.count({ where: live }),
    prisma.appointment.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.invoice.aggregate({ where: { status: "paid" }, _sum: { totalPaise: true } }),
    prisma.invoice.aggregate({ where: { status: "pending" }, _sum: { totalPaise: true } }),
    prisma.appointment.findMany({
      where: { date: { gte: addDays(base, -3), lte: addDays(base, 3) } },
      select: { date: true },
    }),
    prisma.invoice.findMany({
      where: { status: "paid", paidAt: { gte: monthStart } },
      select: { totalPaise: true, paidAt: true },
    }),
  ]);

  const counts = {};
  for (const a of windowAppts) counts[dayKey(a.date)] = (counts[dayKey(a.date)] || 0) + 1;
  const appointmentsByDay = [];
  for (let i = -3; i <= 3; i++) {
    const d = addDays(base, i);
    appointmentsByDay.push({ day: `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`, count: counts[dayKey(d)] || 0 });
  }

  const statusCount = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all]));
  const statusBreakdown = ["booked", "completed", "cancelled"].map((s) => ({
    name: s,
    value: statusCount[s] || 0,
  }));

  const revenue = {};
  for (const v of paidInvoices) {
    const k = `${v.paidAt.getUTCFullYear()}-${v.paidAt.getUTCMonth()}`;
    revenue[k] = (revenue[k] || 0) + v.totalPaise;
  }
  const revenueByMonth = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1));
    revenueByMonth.push({
      month: MONTHS[d.getUTCMonth()],
      revenue: (revenue[`${d.getUTCFullYear()}-${d.getUTCMonth()}`] || 0) / 100,
    });
  }

  res.json({
    totals: {
      doctors,
      patients,
      staff,
      appointments: statusBreakdown.reduce((s, r) => s + r.value, 0),
      revenue: (paid._sum.totalPaise || 0) / 100,
      pending: (pending._sum.totalPaise || 0) / 100,
    },
    appointmentsByDay,
    statusBreakdown,
    revenueByMonth,
  });
};

/* ---------------- audit log ---------------- */
export const listAudit = async (_, res) => {
  const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const ids = [...new Set(logs.map((l) => l.actorId).filter(Boolean))];
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  const names = Object.fromEntries(users.map((u) => [u.id, u.name]));

  res.json({
    logs: logs.map((l) => ({
      id: l.id,
      at: l.createdAt,
      actor: l.actorId ? names[l.actorId] || "Unknown" : "Anonymous",
      role: l.actorRole,
      action: l.action,
      entity: l.entity,
      entityId: l.entityId,
      ip: l.ip,
    })),
  });
};