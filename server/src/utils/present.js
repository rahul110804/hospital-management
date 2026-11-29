import { fmtSlot, dobToAge } from "./dates.js";

export const USER_SEL = { select: { id: true, name: true, email: true } };
export const USER_NAME = { select: { id: true, name: true } };
export const RX_INC = {
  items: { orderBy: { position: "asc" } },
  doctor: { include: { user: USER_NAME } },
  patient: { include: { user: USER_NAME } },
};

// Money is stored as integer paise; the API still speaks rupees for now.
export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const rupees = (paise) => (paise ?? 0) / 100;
export const uhidOf = (n) => `MS-${String(n).padStart(6, "0")}`;
export const invoiceNoOf = (n) => `INV-${String(n).padStart(4, "0")}`;

export const presentDoctor = (d) =>
  d && {
    id: d.id,
    user: d.user,
    specialization: d.specialization,
    registrationNo: d.registrationNo,
    fees: rupees(d.feePaise),
    experience: d.experienceYears,
    phone: d.phone,
    status: d.status,
  };

export const presentPatient = (p) =>
  p && {
    id: p.id,
    uhid: uhidOf(p.uhidNo),
    user: p.user,
    age: dobToAge(p.dateOfBirth),
    dateOfBirth: p.dateOfBirth,
    gender: p.gender,
    bloodGroup: p.bloodGroup,
    phone: p.phone,
    address: p.address,
    abhaNumber: p.abhaNumber,
  };

export const presentAppointment = (a) =>
  a && {
    id: a.id,
    date: a.date,
    slot: fmtSlot(a.startMinute),
    type: a.type,
    reason: a.reason,
    status: a.status,
    doctor: presentDoctor(a.doctor),
    patient: presentPatient(a.patient),
  };

export const presentStaff = (s) =>
  s && { id: s.id, name: s.name, role: s.role, phone: s.phone, shift: s.shift, status: s.status };

export const presentInvoice = (v) =>
  v && {
    id: v.id,
    invoiceNo: invoiceNoOf(v.invoiceNo),
    patient: v.patient && { id: v.patient.id, user: v.patient.user },
    items: (v.items || []).map((i) => ({ description: i.description, amount: rupees(i.amountPaise) })),
    total: rupees(v.totalPaise),
    status: v.status,
    createdAt: v.createdAt,
    paidAt: v.paidAt,
  };

export const presentRx = (r) =>
  r && {
    id: r.id,
    diagnosis: r.diagnosis,
    notes: r.notes,
    status: r.status,
    source: r.source,
    createdAt: r.createdAt,
    doctor: presentDoctor(r.doctor),
    patient: presentPatient(r.patient),
    medicines: r.items.map((i) => ({
      name: i.name,
      dosage: i.dosage,
      frequency: i.frequency,
      duration: i.duration,
      notes: i.notes,
    })),
  };

// TEMPORARY shim: the current frontend reads `_id`. Phase B switches it to `id` and deletes this.
export const addLegacyIds = (key, value) =>
  value && typeof value === "object" && !Array.isArray(value) && typeof value.id === "string"
    ? { ...value, _id: value.id }
    : value;