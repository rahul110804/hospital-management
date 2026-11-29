import { prisma } from "../src/config/prisma.js";
import { hashPassword } from "../src/utils/passwords.js";
import { parseDay, todayStr, defaultBlocks } from "../src/utils/dates.js";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
  console.error("Refusing to seed demo accounts in production.");
  process.exit(1);
}
if (await prisma.user.count()) {
  console.log("Database already has users, skipping seed.");
  await prisma.$disconnect();
  process.exit(0);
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

await prisma.user.create({
  data: { email: "admin@medisync.com", name: "Clinic Admin", passwordHash: hash.admin, role: "admin", emailVerifiedAt: new Date() },
});

const doctors = [];
for (const [name, email, specialization, feePaise, experienceYears, regNo] of [
  ["Dr. Ananya Rao", "doctor@medisync.com", "Cardiologist", 80000, 10, "DEMO-1001"],
  ["Dr. Vikram Sen", "vikram@medisync.com", "Neurologist", 100000, 14, "DEMO-1002"],
  ["Dr. Meera Iyer", "meera@medisync.com", "Pediatrician", 60000, 7, "DEMO-1003"],
]) {
  const u = await prisma.user.create({
    data: {
      email, name, passwordHash: hash.doctor, role: "doctor", emailVerifiedAt: new Date(),
      doctor: {
        create: { specialization, feePaise, experienceYears, registrationNo: regNo, phone: "9800000000", schedules: { create: defaultBlocks() } },
      },
    },
    include: { doctor: true },
  });
  doctors.push(u.doctor);
}

const patients = [];
for (const [name, email, birth, gender, bloodGroup] of [
  ["Rahul Mishra", "patient@medisync.com", "2004-03-15", "male", "B+"],
  ["Sneha Das", "sneha@medisync.com", "1998-07-21", "female", "O+"],
  ["Arjun Verma", "arjun@medisync.com", "1985-11-02", "male", "A+"],
  ["Priya Nair", "priya@medisync.com", "1991-09-09", "female", "AB+"],
  ["Imran Khan", "imran@medisync.com", "1974-12-30", "male", "O-"],
]) {
  const u = await prisma.user.create({
    data: {
      email, name, passwordHash: hash.patient, role: "patient",
      patient: {
        create: {
          dateOfBirth: dob(birth), gender, bloodGroup, phone: "9811111111", address: "Odisha, India",
          consents: { create: { purpose: "care_and_records", source: "seed" } },
        },
      },
    },
    include: { patient: true },
  });
  patients.push(u.patient);
}

await prisma.staff.createMany({
  data: [
    { name: "Sunita Das", role: "Nurse", phone: "9822222221", shift: "morning" },
    { name: "Rakesh Nayak", role: "Receptionist", phone: "9822222222", shift: "morning" },
    { name: "Pooja Sahu", role: "Pharmacist", phone: "9822222223", shift: "evening" },
    { name: "Amit Behera", role: "Lab Technician", phone: "9822222224", shift: "night" },
  ],
});

const slots = [540, 630, 720, 900, 990];
const reasons = ["Fever and cough", "Routine check-up", "Chest discomfort", "Headache", "Vaccination"];
const appts = [];

for (let i = 0; i < 16; i++) {
  const offset = (i % 7) - 3;
  appts.push(
    await prisma.appointment.create({
      data: {
        patientId: patients[i % patients.length].id,
        doctorId: doctors[(i + 1) % doctors.length].id,
        date: dayOffset(offset),
        startMinute: slots[i % slots.length],
        reason: reasons[i % reasons.length],
        status: offset < 0 ? (i % 5 === 0 ? "cancelled" : "completed") : "booked",
      },
    })
  );
}

// guaranteed history for the demo doctor and demo patient
const demoDone = await prisma.appointment.create({
  data: { patientId: patients[0].id, doctorId: doctors[0].id, date: dayOffset(-5), startMinute: 630, reason: "Chest discomfort follow-up", status: "completed" },
});
await prisma.appointment.create({
  data: { patientId: patients[1].id, doctorId: doctors[0].id, date: dayOffset(0), startMinute: 990, reason: "Routine check-up", status: "booked" },
});

const items = [
  { name: "Paracetamol 500mg", dosage: "1 tablet", frequency: "1-1-1", duration: "5 days", notes: "After food", position: 0 },
  { name: "Cetirizine 10mg", dosage: "1 tablet", frequency: "0-0-1", duration: "3 days", notes: "", position: 1 },
];
const verified = { status: "verified", source: "manual", verifiedAt: new Date() };

await prisma.prescription.create({
  data: {
    patientId: patients[0].id, doctorId: doctors[0].id, appointmentId: demoDone.id,
    diagnosis: "Viral fever", notes: "Drink plenty of fluids and rest.", ...verified,
    items: { create: items },
  },
});

const completed = appts.filter((a) => a.status === "completed");
const dx = ["Seasonal allergy", "Migraine", "Gastritis", "Mild hypertension"];
for (const [i, a] of completed.slice(0, 4).entries()) {
  await prisma.prescription.create({
    data: {
      patientId: a.patientId, doctorId: a.doctorId, appointmentId: a.id,
      diagnosis: dx[i % dx.length], notes: "Review after one week if symptoms persist.", ...verified,
      items: { create: items },
    },
  });
}

for (const [n, a] of completed.entries()) {
  const fee = doctors.find((d) => d.id === a.doctorId).feePaise;
  const total = fee + 25000;
  const paid = (n + 1) % 3 !== 0;
  const paidAt = new Date(Date.now() - (n + 1) * 12 * 24 * 3600 * 1000);
  const inv = await prisma.invoice.create({
    data: {
      patientId: a.patientId, appointmentId: a.id, totalPaise: total,
      status: paid ? "paid" : "pending", paidAt: paid ? paidAt : null,
      items: { create: [
        { description: "Consultation", amountPaise: fee, position: 0 },
        { description: "Lab and medicines", amountPaise: 25000, position: 1 },
      ] },
    },
  });
  if (paid)
    await prisma.payment.create({ data: { invoiceId: inv.id, amountPaise: total, method: "upi", paidAt } });
}

console.log("Seeded. Logins: admin@medisync.com / Admin@12345, doctor@medisync.com / Doctor@12345, patient@medisync.com / Patient@12345");
await prisma.$disconnect();