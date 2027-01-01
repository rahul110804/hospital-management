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
  presentOrganization, presentBranch,
} from "../utils/present.js";

const live = { deletedAt: null };
const bad = (res, parsed) => res.status(400).json({ message: firstError(parsed) });
const activeEnum = z.enum(["active", "inactive"]);
const shiftEnum = z.enum(["morning", "evening", "night"]);
const money = z.coerce.number().min(0).max(1_000_000);

/* ---------------- organizations ---------------- */
const orgCreate = z.object({
  name: nameSchema,
  slug: z.string().trim().min(2).max(50).regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric and dashes only"),
});

export const listOrganizations = async (req, res) => {
  const orgs = await prisma.organization.findMany({
    where: live,
    orderBy: { createdAt: "desc" },
  });
  res.json({ organizations: orgs.map(presentOrganization) });
};

export const createOrganization = async (req, res) => {
  const p = orgCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const { name, slug } = p.data;

  if (await prisma.organization.findUnique({ where: { slug } }))
    throw new HttpError(409, "Organization slug already exists");

  const org = await prisma.organization.create({ data: { name, slug } });

  // Link creator (admin) to organization
  await prisma.organizationUser.create({
    data: { userId: req.user.id, organizationId: org.id, role: "admin", isDefault: true }
  });

  audit(req, "admin.organization.create", "organization", org.id);
  res.status(201).json({ organization: presentOrganization(org) });
};

/* ---------------- branches ---------------- */
const branchCreate = z.object({
  organizationId: z.string().uuid("Select an organization"),
  name: nameSchema,
  code: z.string().trim().min(2).max(20).toUpperCase(),
  address: z.string().trim().max(300).optional(),
  phone: phoneSchema.optional(),
});

export const listBranches = async (req, res) => {
  const { organizationId } = req.query;
  const branches = await prisma.branch.findMany({
    where: { ...live, ...(organizationId && { organizationId }) },
    orderBy: { createdAt: "desc" },
  });
  res.json({ branches: branches.map(presentBranch) });
};

export const createBranch = async (req, res) => {
  const p = branchCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const { organizationId, name, code, ...rest } = p.data;

  if (await prisma.branch.findUnique({ where: { organizationId_code: { organizationId, code } } }))
    throw new HttpError(409, "Branch code already exists in this organization");

  const branch = await prisma.branch.create({
    data: { organizationId, name, code, ...rest }
  });

  audit(req, "admin.branch.create", "branch", branch.id);
  res.status(201).json({ branch: presentBranch(branch) });
};

/* ---------------- context ---------------- */
export const switchContext = async (req, res) => {
  const p = z.object({
    organizationId: z.string().uuid().optional(),
    branchId: z.string().uuid().optional(),
  }).safeParse(req.body);
  if (!p.success) return bad(res, p);
  const { organizationId, branchId } = p.data;

  const data = {};
  if (organizationId) {
    const access = await prisma.organizationUser.findUnique({
      where: { userId_organizationId: { userId: req.user.id, organizationId } }
    });
    if (!access) throw new HttpError(403, "Access denied to organization");
    data.activeOrganizationId = organizationId;
  }

  if (branchId) {
    const access = await prisma.userBranch.findUnique({
      where: { userId_branchId: { userId: req.user.id, branchId } }
    });
    if (!access) throw new HttpError(403, "Access denied to branch");
    data.activeBranchId = branchId;
  }

  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data,
    select: { id: true, activeOrganizationId: true, activeBranchId: true }
  });

  res.json({ context: updated });
};

/* ---------------- doctors ---------------- */
const doctorCreate = z.object({
  organizationId: z.string().uuid("Organization is required"),
  branchId: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().optional()),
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
  organizationId: z.string().uuid().optional(),
  branchId: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional()),
});

export const listDoctors = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const where = {
    ...live,
    ...(activeOrganizationId && { organizationId: activeOrganizationId }),
    ...(activeBranchId && { branchId: activeBranchId }),
  };

  const doctors = await prisma.doctor.findMany({
    where,
    include: { user: USER_SEL, organization: true, branch: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({ doctors: doctors.map(presentDoctor) });
};

export const createDoctor = async (req, res) => {
  const p = doctorCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const d = p.data;

  const existingUser = await prisma.user.findUnique({ where: { email: d.email } });
  if (existingUser) {
    const existingOrgUser = await prisma.organizationUser.findFirst({
      where: { userId: existingUser.id, organizationId: d.organizationId },
    });
    if (existingOrgUser) throw new HttpError(409, "Email already registered in this organization");
  }

  const user = await prisma.user.create({
    data: {
      email: d.email,
      name: d.name,
      role: "doctor",
      activeOrganizationId: d.organizationId,
      activeBranchId: d.branchId || null,
      passwordHash: await hashPassword(d.password),
      emailVerifiedAt: new Date(), // the admin vouches for this account
      doctor: {
        create: {
          organizationId: d.organizationId,
          branchId: d.branchId || null,
          specialization: d.specialization,
          registrationNo: d.registrationNo || null,
          feePaise: toPaise(d.fees),
          experienceYears: d.experience,
          phone: d.phone,
          schedules: { create: defaultBlocks() },
        },
      },
      organizationUsers: {
        create: { organizationId: d.organizationId, role: "doctor", isDefault: true }
      },
      ...(d.branchId && {
        userBranches: {
          create: { branchId: d.branchId, isDefault: true }
        }
      })
    },
    include: { doctor: { include: { user: USER_SEL, organization: true, branch: true } } },
  });

  audit(req, "admin.doctor.create", "doctor", user.doctor.id);
  res.status(201).json({ doctor: presentDoctor(user.doctor) });
};

export const updateDoctor = async (req, res) => {
  const p = doctorUpdate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const { activeOrganizationId, activeBranchId } = req.user;
  const doctor = await prisma.doctor.findFirst({
    where: {
      id: req.params.id,
      ...live,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
  if (!doctor) throw new HttpError(404, "Doctor not found");

  const { name, fees, experience, registrationNo, organizationId, branchId, ...rest } = p.data;
  const updated = await prisma.doctor.update({
    where: { id: doctor.id },
    data: {
      ...rest,
      ...(fees !== undefined && { feePaise: toPaise(fees) }),
      ...(experience !== undefined && { experienceYears: experience }),
      ...(registrationNo !== undefined && { registrationNo: registrationNo || null }),
      ...(organizationId !== undefined && {
        organization: { connect: { id: organizationId } },
      }),
      ...(branchId !== undefined && {
        branch: branchId ? { connect: { id: branchId } } : { disconnect: true },
      }),
      ...(name && { user: { update: { name } } }),
    },
    include: { user: USER_SEL, organization: true, branch: true },
  });

  // Keep user active tenant in sync when org/branch is reassigned.
  if (organizationId !== undefined || branchId !== undefined) {
    await prisma.user.update({
      where: { id: doctor.userId },
      data: {
        ...(organizationId !== undefined && { activeOrganizationId: organizationId }),
        ...(branchId !== undefined && { activeBranchId: branchId || null }),
      },
    });
  }

  // Persist membership rows when (re)assigning organization/branch.
  if (organizationId !== undefined) {
    await prisma.organizationUser.upsert({
      where: { userId_organizationId: { userId: doctor.userId, organizationId } },
      update: { isDefault: true },
      create: { userId: doctor.userId, organizationId, role: "doctor", isDefault: true },
    });
  }
  if (branchId !== undefined && branchId !== null) {
    await prisma.userBranch.upsert({
      where: { userId_branchId: { userId: doctor.userId, branchId } },
      update: { isDefault: true },
      create: { userId: doctor.userId, branchId, isDefault: true },
    });
  }

  audit(req, "admin.doctor.update", "doctor", doctor.id, {
    fields: Object.keys(p.data),
    organizationId: organizationId !== undefined ? organizationId : undefined,
    branchId: branchId !== undefined ? branchId : undefined,
  });
  res.json({ doctor: presentDoctor(updated) });
};

// Soft delete: the medical history stays, the login stops working.
export const deleteDoctor = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const doctor = await prisma.doctor.findFirst({
    where: {
      id: req.params.id,
      ...live,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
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
  organizationId: z.string().uuid("Organization is required").optional(),
  branchId: z.string().uuid().optional(),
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

export const listPatients = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const where = {
    ...live,
    ...(activeOrganizationId && { organizationId: activeOrganizationId }),
    ...(activeBranchId && { branchId: activeBranchId }),
  };

  const patients = await prisma.patient.findMany({
    where,
    include: { user: USER_SEL },
    orderBy: { createdAt: "desc" },
  });
  res.json({ patients: patients.map(presentPatient) });
};

export const createPatient = async (req, res) => {
  const p = patientCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const d = p.data;

  const orgId = d.organizationId || req.user.activeOrganizationId;
  const existingUser = await prisma.user.findUnique({ where: { email: d.email } });
  if (existingUser) {
    const existingOrgUser = await prisma.organizationUser.findFirst({
      where: { userId: existingUser.id, organizationId: orgId },
    });
    if (existingOrgUser) throw new HttpError(409, "Email already registered in this organization");
  }
  const branchId = d.branchId || req.user.activeBranchId;

  if (!orgId) throw new HttpError(400, "Organization context required");

  const user = await prisma.user.create({
    data: {
      email: d.email,
      name: d.name,
      role: "patient",
      activeOrganizationId: orgId,
      activeBranchId: branchId || null,
      passwordHash: await hashPassword(d.password),
      patient: {
        create: {
          organizationId: orgId,
          branchId: branchId || null,
          dateOfBirth: dobFrom(d) ?? null,
          gender: d.gender ?? "male",
          bloodGroup: d.bloodGroup ?? "",
          phone: d.phone ?? "",
          address: d.address ?? "",
          consents: {
            create: {
              organizationId: orgId,
              branchId: branchId || null,
              purpose: "care_and_records",
              source: "admin_on_behalf",
              ip: req.ip
            }
          },
        },
      },
      organizationUsers: {
        create: { organizationId: orgId, role: "patient", isDefault: true }
      },
      ...(branchId && {
        userBranches: {
          create: { branchId, isDefault: true }
        }
      })
    },
    include: { patient: { include: { user: USER_SEL } } },
  });

  audit(req, "admin.patient.create", "patient", user.patient.id);
  res.status(201).json({ patient: presentPatient(user.patient) });
};

export const updatePatient = async (req, res) => {
  const p = patientUpdate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const { activeOrganizationId, activeBranchId } = req.user;
  const patient = await prisma.patient.findFirst({
    where: {
      id: req.params.id,
      ...live,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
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
  const { activeOrganizationId, activeBranchId } = req.user;
  const patient = await prisma.patient.findFirst({
    where: {
      id: req.params.id,
      ...live,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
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
  organizationId: z.string().uuid("Organization is required").optional(),
  branchId: z.string().uuid().optional(),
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

export const listStaff = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const where = {
    ...live,
    ...(activeOrganizationId && { organizationId: activeOrganizationId }),
    ...(activeBranchId && { branchId: activeBranchId }),
  };

  const staff = await prisma.staff.findMany({ where, orderBy: { createdAt: "desc" } });
  res.json({ staff: staff.map(presentStaff) });
};

export const createStaff = async (req, res) => {
  const p = staffCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);

  const orgId = p.data.organizationId || req.user.activeOrganizationId;
  const branchId = p.data.branchId || req.user.activeBranchId;

  if (!orgId) throw new HttpError(400, "Organization context required");

  const member = await prisma.staff.create({
    data: {
      ...p.data,
      organizationId: orgId,
      branchId: branchId || null,
    }
  });
  audit(req, "admin.staff.create", "staff", member.id);
  res.status(201).json({ member: presentStaff(member) });
};

export const updateStaff = async (req, res) => {
  const p = staffUpdate.safeParse(req.body);
  if (!p.success) return bad(res, p);
  const { activeOrganizationId, activeBranchId } = req.user;
  const exists = await prisma.staff.findFirst({
    where: {
      id: req.params.id,
      ...live,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
  if (!exists) throw new HttpError(404, "Staff member not found");
  const member = await prisma.staff.update({ where: { id: exists.id }, data: p.data });
  audit(req, "admin.staff.update", "staff", member.id, { fields: Object.keys(p.data) });
  res.json({ member: presentStaff(member) });
};

export const deleteStaff = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const exists = await prisma.staff.findFirst({
    where: {
      id: req.params.id,
      ...live,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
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

  const { activeOrganizationId, activeBranchId } = req.user;
  const where = {
    ...(q.data.status && { status: q.data.status }),
    ...(activeOrganizationId && { organizationId: activeOrganizationId }),
    ...(activeBranchId && { branchId: activeBranchId }),
  };

  const rows = await prisma.appointment.findMany({
    where,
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

  const { activeOrganizationId, activeBranchId } = req.user;
  const appointment = await prisma.appointment.findFirst({
    where: {
      id: req.params.id,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
  if (!appointment) throw new HttpError(404, "Appointment not found");

  await prisma.appointment.update({ where: { id: appointment.id }, data: { status: p.data.status } });
  audit(req, "admin.appointment.status", "appointment", appointment.id, { status: p.data.status });
  res.json({ ok: true });
};

/* ---------------- billing ---------------- */
const invoiceCreate = z.object({
  patientId: z.string().uuid("Select a patient"),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1, "Every item needs a description").max(120),
        quantity: z.coerce.number().int().min(1).max(10_000).default(1),
        unitPrice: z.coerce.number().min(0, "Unit price cannot be negative").max(10_000_000),
        tax: z.coerce.number().min(0).max(10_000_000).default(0),
        discount: z.coerce.number().min(0).max(10_000_000).default(0),
      })
    )
    .min(1, "Add at least one item")
    .max(50),
});

const INVOICE_INC = {
  items: { orderBy: { position: "asc" } },
  patient: { include: { user: USER_NAME } },
};

export const listInvoices = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const where = {
    ...(activeOrganizationId && { organizationId: activeOrganizationId }),
    ...(activeBranchId && { branchId: activeBranchId }),
  };

  const invoices = await prisma.invoice.findMany({
    where,
    include: INVOICE_INC,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  res.json({ invoices: invoices.map(presentInvoice) });
};

export const createInvoice = async (req, res) => {
  const p = invoiceCreate.safeParse(req.body);
  if (!p.success) return bad(res, p);

  const { activeOrganizationId, activeBranchId } = req.user;
  const patient = await prisma.patient.findFirst({
    where: {
      id: p.data.patientId,
      ...live,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
  if (!patient) throw new HttpError(404, "Patient not found");

  const items = p.data.items.map((i, n) => {
    const qty = i.quantity;
    const unitPaise = toPaise(i.unitPrice);
    const taxPaise = toPaise(i.tax);
    const discPaise = toPaise(i.discount);
    const lineTotal = qty * unitPaise + taxPaise - discPaise;
    if (lineTotal < 0) throw new HttpError(400, "Line total cannot be negative");
    return {
      description: i.description,
      quantity: qty,
      unitPricePaise: unitPaise,
      taxPaise,
      discountPaise: discPaise,
      amountPaise: lineTotal,
      position: n,
    };
  });
  const totalPaise = items.reduce((s, i) => s + i.amountPaise, 0);

  const invoice = await prisma.$transaction(async (tx) => {
    const created = await tx.invoice.create({
      data: {
        patientId: patient.id,
        organizationId: patient.organizationId,
        branchId: patient.branchId,
        totalPaise,
        items: { create: items },
      },
    });
    // Reconcile: recompute total from persisted items (source of truth)
    const persisted = await tx.invoiceItem.findMany({ where: { invoiceId: created.id } });
    const recomputed = persisted.reduce((s, i) => s + i.amountPaise, 0);
    if (recomputed !== totalPaise) {
      await tx.invoice.update({ where: { id: created.id }, data: { totalPaise: recomputed } });
    }
    return await tx.invoice.findUnique({ where: { id: created.id }, include: INVOICE_INC });
  });

  audit(req, "admin.invoice.create", "invoice", invoice.id);
  res.status(201).json({ invoice: presentInvoice(invoice) });
};

export const payInvoice = async (req, res) => {
  const p = z.object({ method: z.enum(["cash", "card", "upi"]).default("cash") }).safeParse(req.body ?? {});
  if (!p.success) return bad(res, p);

  const { activeOrganizationId, activeBranchId } = req.user;
  const invoice = await prisma.invoice.findFirst({
    where: {
      id: req.params.id,
      ...(activeOrganizationId && { organizationId: activeOrganizationId }),
      ...(activeBranchId && { branchId: activeBranchId }),
    },
  });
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

export const stats = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const filter = {
    ...(activeOrganizationId && { organizationId: activeOrganizationId }),
    ...(activeBranchId && { branchId: activeBranchId }),
  };

  const base = parseDay(todayStr());
  const monthStart = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 5, 1));

  const [doctors, patients, staff, byStatus, paid, pending, windowAppts, paidInvoices] = await Promise.all([
    prisma.doctor.count({ where: { ...live, ...filter } }),
    prisma.patient.count({ where: { ...live, ...filter } }),
    prisma.staff.count({ where: { ...live, ...filter } }),
    prisma.appointment.groupBy({
      by: ["status"],
      where: filter,
      _count: { _all: true }
    }),
    prisma.invoice.aggregate({
      where: { status: "paid", ...filter },
      _sum: { totalPaise: true }
    }),
    prisma.invoice.aggregate({
      where: { status: "pending", ...filter },
      _sum: { totalPaise: true }
    }),
    prisma.appointment.findMany({
      where: {
        date: { gte: addDays(base, -3), lte: addDays(base, 3) },
        ...filter
      },
      select: { date: true },
    }),
    prisma.invoice.findMany({
      where: { status: "paid", paidAt: { gte: monthStart }, ...filter },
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
export const listAudit = async (req, res) => {
  const { activeOrganizationId, activeBranchId } = req.user;
  const where = {
    ...(activeOrganizationId && { organizationId: activeOrganizationId }),
    ...(activeBranchId && { branchId: activeBranchId }),
  };

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200
  });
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

/* ---------------- clinical access grants (delegation/handoff) ---------------- */

const grantCreateSchema = z.object({
  patientId: z.string().uuid("Select a patient"),
  doctorId: z.string().uuid("Select the doctor to grant access to"),
  reason: z.string().trim().min(10, "Justification must be at least 10 characters").max(500),
  expiresAt: z.string().datetime("Use ISO 8601 datetime").optional(),
});

export const listAccessGrants = async (req, res) => {
  const { activeOrganizationId } = req.user;
  const where = activeOrganizationId ? {
    doctor: { organizationId: activeOrganizationId },
  } : {};

  const grants = await prisma.clinicalAccessGrant.findMany({
    where,
    include: {
      patient: { include: { user: { select: { name: true, email: true } } } },
      doctor: { include: { user: { select: { name: true, email: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const grantedByIds = [...new Set(grants.map((g) => g.grantedByUserId))];
  const grantedByUsers = await prisma.user.findMany({ where: { id: { in: grantedByIds } }, select: { id: true, name: true, email: true } });
  const grantedByNames = Object.fromEntries(grantedByUsers.map((u) => [u.id, u]));

  res.json({
    grants: grants.map((g) => ({
      id: g.id,
      patientId: g.patientId,
      patientName: g.patient?.user?.name || "Unknown",
      patientEmail: g.patient?.user?.email || "Unknown",
      doctorId: g.doctorId,
      doctorName: g.doctor?.user?.name || "Unknown",
      doctorEmail: g.doctor?.user?.email || "Unknown",
      grantedBy: grantedByNames[g.grantedByUserId]?.name || "Unknown",
      grantedByEmail: grantedByNames[g.grantedByUserId]?.email || "Unknown",
      reason: g.reason,
      expiresAt: g.expiresAt,
      active: g.expiresAt > new Date(),
      createdAt: g.createdAt,
    }))
  });
};

export const createAccessGrant = async (req, res) => {
  const p = grantCreateSchema.safeParse(req.body);
  if (!p.success) return bad(res, p);

  const { patientId, doctorId, reason, expiresAt } = p.data;

  // Verify both patient and doctor exist in the active org
  const patient = await prisma.patient.findFirst({
    where: { id: patientId, ...(req.user.activeOrganizationId && { organizationId: req.user.activeOrganizationId }), deletedAt: null },
  });
  if (!patient) throw new HttpError(404, "Patient not found in active organization");

  const doctor = await prisma.doctor.findFirst({
    where: { id: doctorId, ...(req.user.activeOrganizationId && { organizationId: req.user.activeOrganizationId }), deletedAt: null },
  });
  if (!doctor) throw new HttpError(404, "Doctor not found in active organization");

  const grant = await prisma.clinicalAccessGrant.create({
    data: {
      doctorId,
      patientId,
      grantedByUserId: req.user.id,
      reason,
      expiresAt: expiresAt ? new Date(expiresAt) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // default 7 days
    },
    include: { patient: { select: { user: { select: { name: true, email: true } } } }, doctor: { select: { user: { select: { name: true, email: true } } } } },
  });

  audit(req, "admin.clinicalAccessGrant.create", "clinicalAccessGrant", grant.id, {
    doctorId, patientId, reason, expiresAt: grant.expiresAt,
  });

  res.status(201).json({
    grant: {
      id: grant.id,
      doctorId: grant.doctorId,
      patientId: grant.patientId,
      patientName: grant.patient?.user?.name || "Unknown",
      patientEmail: grant.patient?.user?.email || "Unknown",
      doctorName: grant.doctor?.user?.name || "Unknown",
      reason: grant.reason,
      expiresAt: grant.expiresAt,
      grantedByUserId: grant.grantedByUserId,
      createdAt: grant.createdAt,
    },
  });
};

export const revokeAccessGrant = async (req, res) => {
  const { id } = req.params;
  const { activeOrganizationId } = req.user;

  const where = { id };
  if (activeOrganizationId) where.organizationId = activeOrganizationId;

  const existing = await prisma.clinicalAccessGrant.findFirst({ where });
  if (!existing) throw new HttpError(404, "Grant not found");

  await prisma.clinicalAccessGrant.delete({ where: { id } });

  audit(req, "admin.clinicalAccessGrant.revoke", "clinicalAccessGrant", id, {
    doctorId: existing.doctorId, patientId: existing.patientId,
  });

  res.json({ ok: true });
};

/* ---------------- break-glass access review ---------------- */

export const listBreakGlassAccess = async (req, res) => {
  const { activeOrganizationId } = req.user;
  const where = activeOrganizationId ? { organizationId: activeOrganizationId } : {};

  const logs = await prisma.auditLog.findMany({
    where: { ...where, action: { in: ["doctor.breakGlass", "doctor.breakGlass.granted"] } },
    include: { actor: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  res.json({
    logs: logs.map((l) => ({
      id: l.id,
      at: l.createdAt,
      actor: l.actor?.name || l.actorId || "Anonymous",
      actorEmail: l.actor?.email || "Unknown",
      action: l.action,
      entity: l.entity,
      entityId: l.entityId,
      meta: l.meta,
      ip: l.ip,
    }))
  });
};
