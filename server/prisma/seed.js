import { prisma } from "../src/config/prisma.js";
import { hashPassword } from "../src/utils/passwords.js";
import { parseDay, todayStr, defaultBlocks } from "../src/utils/dates.js";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
  console.error("Refusing to seed demo accounts in production.");
  process.exit(1);
}

const dayOffset = (n) => {
  const d = parseDay(todayStr());
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};
const dob = (s) => parseDay(s);

const hash = {
  admin: await hashPassword("Admin@12345"),
  doctor: await hashPassword("Doctor@12345"),
  patient: await hashPassword("Patient@12345"),
};

// ── 1. Organizations (idempotent upsert) ──────────────────────────────
const orgA = await prisma.organization.upsert({
  where: { slug: "medisync-primary" },
  update: {},
  create: { name: "MediSync Hospital Group", slug: "medisync-primary", status: "active" },
});
const orgB = await prisma.organization.upsert({
  where: { slug: "citycare-clinic" },
  update: {},
  create: { name: "CityCare Clinic", slug: "citycare-clinic", status: "active" },
});

// ── 2. Branches (idempotent upsert) ──────────────────────────────────
const branchA1 = await prisma.branch.upsert({
  where: { organizationId_code: { organizationId: orgA.id, code: "MAIN" } },
  update: {},
  create: { organizationId: orgA.id, name: "Main Campus", code: "MAIN", address: "123 Health St, Bhubaneswar", phone: "0674-1234567" },
});
const branchA2 = await prisma.branch.upsert({
  where: { organizationId_code: { organizationId: orgA.id, code: "NORTH" } },
  update: {},
  create: { organizationId: orgA.id, name: "North Wing", code: "NORTH", address: "45 Wellness Ave, Bhubaneswar", phone: "0674-2345678" },
});
const branchB1 = await prisma.branch.upsert({
  where: { organizationId_code: { organizationId: orgB.id, code: "CC1" } },
  update: {},
  create: { organizationId: orgB.id, name: "CityCare Main", code: "CC1", address: "78 Clinic Rd, Cuttack", phone: "0671-3456789" },
});

// ── 3. Admin user (across both orgs) ─────────────────────────────────
const adminUser = await prisma.user.upsert({
  where: { email: "admin@medisync.com" },
  update: { name: "Clinic Admin", role: "admin", status: "active", activeOrganizationId: orgA.id, activeBranchId: branchA1.id, emailVerifiedAt: new Date() },
  create: { email: "admin@medisync.com", name: "Clinic Admin", passwordHash: hash.admin, role: "admin", status: "active", activeOrganizationId: orgA.id, activeBranchId: branchA1.id, emailVerifiedAt: new Date() },
});
// Org memberships for admin (both orgs)
for (const org of [orgA, orgB]) {
  await prisma.organizationUser.upsert({
    where: { userId_organizationId: { userId: adminUser.id, organizationId: org.id } },
    update: { isDefault: org.id === orgA.id },
    create: { userId: adminUser.id, organizationId: org.id, role: "admin", isDefault: org.id === orgA.id },
  });
}
// Branch memberships for admin (all branches)
for (const branch of [branchA1, branchA2, branchB1]) {
  await prisma.userBranch.upsert({
    where: { userId_branchId: { userId: adminUser.id, branchId: branch.id } },
    update: { isDefault: branch.id === branchA1.id },
    create: { userId: adminUser.id, branchId: branch.id, isDefault: branch.id === branchA1.id },
  });
}

// ── 4. Doctors ────────────────────────────────────────────────────────
// Dr. Ananya Rao → orgA / branchA1 (primary)
const ananyaUser = await prisma.user.upsert({
  where: { email: "doctor@medisync.com" },
  update: { name: "Dr. Ananya Rao", role: "doctor", status: "active", activeOrganizationId: orgA.id, activeBranchId: branchA1.id, emailVerifiedAt: new Date() },
  create: { email: "doctor@medisync.com", name: "Dr. Ananya Rao", passwordHash: hash.doctor, role: "doctor", status: "active", activeOrganizationId: orgA.id, activeBranchId: branchA1.id, emailVerifiedAt: new Date() },
});
const ananyaDoctor = await prisma.doctor.upsert({
  where: { userId: ananyaUser.id },
  update: { organizationId: orgA.id, branchId: branchA1.id, specialization: "Cardiologist", feePaise: 80000, experienceYears: 10, registrationNo: "DEMO-1001", phone: "9800000000", status: "active" },
  create: { userId: ananyaUser.id, organizationId: orgA.id, branchId: branchA1.id, specialization: "Cardiologist", feePaise: 80000, experienceYears: 10, registrationNo: "DEMO-1001", phone: "9800000000", status: "active" },
});
// Ensure schedules exist
const ananyaScheduleCount = await prisma.doctorSchedule.count({ where: { doctorId: ananyaDoctor.id } });
if (ananyaScheduleCount === 0) {
  await prisma.doctorSchedule.createMany({ data: defaultBlocks().map((b) => ({ ...b, doctorId: ananyaDoctor.id })) });
}

// Dr. Vikram Sen → orgA / branchA2 (second branch of primary org)
const vikramUser = await prisma.user.upsert({
  where: { email: "vikram@medisync.com" },
  update: { name: "Dr. Vikram Sen", role: "doctor", status: "active", activeOrganizationId: orgA.id, activeBranchId: branchA2.id, emailVerifiedAt: new Date() },
  create: { email: "vikram@medisync.com", name: "Dr. Vikram Sen", passwordHash: hash.doctor, role: "doctor", status: "active", activeOrganizationId: orgA.id, activeBranchId: branchA2.id, emailVerifiedAt: new Date() },
});
const vikramDoctor = await prisma.doctor.upsert({
  where: { userId: vikramUser.id },
  update: { organizationId: orgA.id, branchId: branchA2.id, specialization: "Neurologist", feePaise: 100000, experienceYears: 14, registrationNo: "DEMO-1002", phone: "9800000001", status: "active" },
  create: { userId: vikramUser.id, organizationId: orgA.id, branchId: branchA2.id, specialization: "Neurologist", feePaise: 100000, experienceYears: 14, registrationNo: "DEMO-1002", phone: "9800000001", status: "active" },
});
const vikramScheduleCount = await prisma.doctorSchedule.count({ where: { doctorId: vikramDoctor.id } });
if (vikramScheduleCount === 0) {
  await prisma.doctorSchedule.createMany({ data: defaultBlocks().map((b) => ({ ...b, doctorId: vikramDoctor.id })) });
}

// Dr. Meera Iyer → orgB / branchB1 (second org)
const meeraUser = await prisma.user.upsert({
  where: { email: "meera@medisync.com" },
  update: { name: "Dr. Meera Iyer", role: "doctor", status: "active", activeOrganizationId: orgB.id, activeBranchId: branchB1.id, emailVerifiedAt: new Date() },
  create: { email: "meera@medisync.com", name: "Dr. Meera Iyer", passwordHash: hash.doctor, role: "doctor", status: "active", activeOrganizationId: orgB.id, activeBranchId: branchB1.id, emailVerifiedAt: new Date() },
});
const meeraDoctor = await prisma.doctor.upsert({
  where: { userId: meeraUser.id },
  update: { organizationId: orgB.id, branchId: branchB1.id, specialization: "Pediatrician", feePaise: 60000, experienceYears: 7, registrationNo: "DEMO-1003", phone: "9800000002", status: "active" },
  create: { userId: meeraUser.id, organizationId: orgB.id, branchId: branchB1.id, specialization: "Pediatrician", feePaise: 60000, experienceYears: 7, registrationNo: "DEMO-1003", phone: "9800000002", status: "active" },
});
const meeraScheduleCount = await prisma.doctorSchedule.count({ where: { doctorId: meeraDoctor.id } });
if (meeraScheduleCount === 0) {
  await prisma.doctorSchedule.createMany({ data: defaultBlocks().map((b) => ({ ...b, doctorId: meeraDoctor.id })) });
}

const doctors = [ananyaDoctor, vikramDoctor, meeraDoctor];

// Org/branch memberships for doctors
const doctorMemberships = [
  { user: ananyaUser, org: orgA, branch: branchA1 },
  { user: vikramUser, org: orgA, branch: branchA2 },
  { user: meeraUser, org: orgB, branch: branchB1 },
];
for (const m of doctorMemberships) {
  await prisma.organizationUser.upsert({
    where: { userId_organizationId: { userId: m.user.id, organizationId: m.org.id } },
    update: { isDefault: true, role: "doctor" },
    create: { userId: m.user.id, organizationId: m.org.id, role: "doctor", isDefault: true },
  });
  await prisma.userBranch.upsert({
    where: { userId_branchId: { userId: m.user.id, branchId: m.branch.id } },
    update: { isDefault: true },
    create: { userId: m.user.id, branchId: m.branch.id, isDefault: true },
  });
}

// ── 5. Patients ───────────────────────────────────────────────────────
const patientData = [
  ["Rahul Mishra", "patient@medisync.com", "2004-03-15", "male", "B+", orgA.id, branchA1.id],
  ["Sneha Das", "sneha@medisync.com", "1998-07-21", "female", "O+", orgA.id, branchA2.id],
  ["Arjun Verma", "arjun@medisync.com", "1985-11-02", "male", "A+", orgB.id, branchB1.id],
  ["Priya Nair", "priya@medisync.com", "1991-09-09", "female", "AB+", orgA.id, branchA1.id],
  ["Imran Khan", "imran@medisync.com", "1974-12-30", "male", "O-", orgB.id, branchB1.id],
];
const patients = [];
for (const [name, email, birth, gender, bloodGroup, orgId, branchId] of patientData) {
  const u = await prisma.user.upsert({
    where: { email },
    update: { name, role: "patient", status: "active", activeOrganizationId: orgId, activeBranchId: branchId, emailVerifiedAt: new Date() },
    create: { email, name, passwordHash: hash.patient, role: "patient", status: "active", activeOrganizationId: orgId, activeBranchId: branchId, emailVerifiedAt: new Date() },
  });
  const p = await prisma.patient.upsert({
    where: { userId: u.id },
    update: { organizationId: orgId, branchId, dateOfBirth: dob(birth), gender, bloodGroup, phone: "9811111111", address: "Odisha, India" },
    create: { userId: u.id, organizationId: orgId, branchId, dateOfBirth: dob(birth), gender, bloodGroup, phone: "9811111111", address: "Odisha, India" },
  });
  // consent (idempotent: check first)
  const existingConsent = await prisma.consent.findFirst({ where: { patientId: p.id } });
  if (!existingConsent) {
    await prisma.consent.create({ data: { organizationId: orgId, branchId, patientId: p.id, purpose: "care_and_records", source: "seed" } });
  }
  // org/branch memberships
  await prisma.organizationUser.upsert({
    where: { userId_organizationId: { userId: u.id, organizationId: orgId } },
    update: { isDefault: true, role: "patient" },
    create: { userId: u.id, organizationId: orgId, role: "patient", isDefault: true },
  });
  await prisma.userBranch.upsert({
    where: { userId_branchId: { userId: u.id, branchId } },
    update: { isDefault: true },
    create: { userId: u.id, branchId, isDefault: true },
  });
  patients.push(p);
}

// ── 6. Staff ──────────────────────────────────────────────────────────
const staffData = [
  ["Sunita Das", "Nurse", "9822222221", "morning", orgA.id, branchA1.id],
  ["Rakesh Nayak", "Receptionist", "9822222222", "morning", orgA.id, branchA2.id],
  ["Pooja Sahu", "Pharmacist", "9822222223", "evening", orgB.id, branchB1.id],
  ["Amit Behera", "Lab Technician", "9822222224", "night", orgA.id, branchA1.id],
];
for (const [name, role, phone, shift, orgId, branchId] of staffData) {
  const existing = await prisma.staff.findFirst({ where: { name, phone } });
  if (!existing) {
    await prisma.staff.create({ data: { name, role, phone, shift, organizationId: orgId, branchId, status: "active" } });
  } else {
    await prisma.staff.update({ where: { id: existing.id }, data: { organizationId: orgId, branchId, role, shift, status: "active" } });
  }
}

// ── 7. Appointments ───────────────────────────────────────────────────
const slots = [540, 630, 720, 900, 990];
const reasons = ["Fever and cough", "Routine check-up", "Chest discomfort", "Headache", "Vaccination"];

// Helper: find or create appointment by patient+doctor+date+startMinute
async function ensureAppt(patientId, doctorId, date, startMinute, reason, status, orgId, branchId) {
  const existing = await prisma.appointment.findFirst({ where: { patientId, doctorId, date, startMinute } });
  if (existing) return existing;
  // Look up org/branch from doctor if not provided
  const doc = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { organizationId: true, branchId: true } });
  return prisma.appointment.create({
    data: { patientId, doctorId, date, startMinute, reason, status, organizationId: orgId ?? doc?.organizationId ?? null, branchId: branchId ?? doc?.branchId ?? null },
  });
}

const appts = [];
for (let i = 0; i < 16; i++) {
  const offset = (i % 7) - 3;
  const a = await ensureAppt(
    patients[i % patients.length].id,
    doctors[(i + 1) % doctors.length].id,
    dayOffset(offset),
    slots[i % slots.length],
    reasons[i % reasons.length],
    offset < 0 ? (i % 5 === 0 ? "cancelled" : "completed") : "booked",
    null, null
  );
  appts.push(a);
}

// guaranteed history for Dr. Ananya Rao and demo patient
const demoDone = await ensureAppt(patients[0].id, doctors[0].id, dayOffset(-5), 630, "Chest discomfort follow-up", "completed", orgA.id, branchA1.id);
const todayAppt = await ensureAppt(patients[1].id, doctors[0].id, dayOffset(0), 990, "Routine check-up", "booked", orgA.id, branchA1.id);

// ── 8. Prescriptions ─────────────────────────────────────────────────
const items = [
  { name: "Paracetamol 500mg", dosage: "1 tablet", frequency: "1-1-1", duration: "5 days", notes: "After food", position: 0 },
  { name: "Cetirizine 10mg", dosage: "1 tablet", frequency: "0-0-1", duration: "3 days", notes: "", position: 1 },
];
const verified = { status: "verified", source: "manual", verifiedAt: new Date() };

async function ensurePrescription(patientId, doctorId, appointmentId, diagnosis, orgId, branchId) {
  const existing = await prisma.prescription.findFirst({ where: { patientId, doctorId, appointmentId } });
  if (existing) return existing;
  const doc = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { organizationId: true, branchId: true } });
  return prisma.prescription.create({
    data: { patientId, doctorId, appointmentId, diagnosis, notes: "Review after one week if symptoms persist.", ...verified, organizationId: orgId ?? doc?.organizationId ?? null, branchId: branchId ?? doc?.branchId ?? null, items: { create: items } },
  });
}

await ensurePrescription(patients[0].id, doctors[0].id, demoDone.id, "Viral fever", orgA.id, branchA1.id);

const completed = appts.filter((a) => a.status === "completed");
const dx = ["Seasonal allergy", "Migraine", "Gastritis", "Mild hypertension"];
for (const [i, a] of completed.slice(0, 4).entries()) {
  await ensurePrescription(a.patientId, a.doctorId, a.id, dx[i % dx.length], null, null);
}

// ── 9. Invoices / Payments ───────────────────────────────────────────
for (const [n, a] of completed.entries()) {
  const existing = await prisma.invoice.findFirst({ where: { appointmentId: a.id } });
  if (existing) continue;
  const doc = doctors.find((d) => d.id === a.doctorId);
  const fee = doc?.feePaise ?? 50000;
  const total = fee + 25000;
  const paid = (n + 1) % 3 !== 0;
  const paidAt = new Date(Date.now() - (n + 1) * 12 * 24 * 3600 * 1000);
  const inv = await prisma.invoice.create({
    data: {
      patientId: a.patientId, appointmentId: a.id, totalPaise: total,
      status: paid ? "paid" : "pending", paidAt: paid ? paidAt : null,
      organizationId: a.organizationId, branchId: a.branchId,
      items: { create: [
        { description: "Consultation", amountPaise: fee, position: 0 },
        { description: "Lab and medicines", amountPaise: 25000, position: 1 },
      ] },
    },
  });
  if (paid) {
    await prisma.payment.create({ data: { invoiceId: inv.id, amountPaise: total, method: "upi", paidAt } });
  }
}

// ── 10. Audit log seed entries ────────────────────────────────────────
const auditEntries = [
  { actorId: adminUser.id, actorRole: "admin", action: "seed.init", entity: "system", entityId: null, organizationId: orgA.id, branchId: branchA1.id, meta: { note: "Demo seed initialized" } },
  { actorId: ananyaUser.id, actorRole: "doctor", action: "seed.doctor_created", entity: "doctor", entityId: ananyaDoctor.id, organizationId: orgA.id, branchId: branchA1.id, meta: { name: "Dr. Ananya Rao" } },
  { actorId: adminUser.id, actorRole: "admin", action: "seed.patient_created", entity: "patient", entityId: patients[0].id, organizationId: orgA.id, branchId: branchA1.id, meta: { name: "Rahul Mishra" } },
];
for (const e of auditEntries) {
  const existing = await prisma.auditLog.findFirst({ where: { action: e.action, entityId: e.entityId } });
  if (!existing) {
    await prisma.auditLog.create({ data: { ...e, ip: "127.0.0.1", userAgent: "seed-script" } });
  }
}

console.log("Seeded. Logins:");
console.log("  admin@medisync.com / Admin@12345");
console.log("  doctor@medisync.com / Doctor@12345  (Dr. Ananya Rao — MediSync Hospital Group / Main Campus)");
console.log("  vikram@medisync.com / Doctor@12345  (Dr. Vikram Sen — MediSync Hospital Group / North Wing)");
console.log("  meera@medisync.com  / Doctor@12345  (Dr. Meera Iyer — CityCare Clinic / CityCare Main)");
console.log("  patient@medisync.com / Patient@12345 (Rahul Mishra — MediSync Hospital Group / Main Campus)");
await prisma.$disconnect();