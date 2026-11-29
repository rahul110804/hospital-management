// Everything is calculated in the clinic's timezone, so it works the same on any server.
export const CLINIC_TZ = process.env.CLINIC_TZ || "Asia/Kolkata";

export const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: CLINIC_TZ });

export const nowMinutes = () => {
  const [h, m] = new Date()
    .toLocaleTimeString("en-GB", { timeZone: CLINIC_TZ, hourCycle: "h23", hour: "2-digit", minute: "2-digit" })
    .split(":")
    .map(Number);
  return h * 60 + m;
};

// "2026-12-01" -> Date at UTC midnight (matches Postgres DATE columns), or null if invalid
export const parseDay = (s) => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
};

export const dayKey = (d) => d.toISOString().slice(0, 10);

export const addDays = (d, n) => {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
};

export const fmtSlot = (min) => {
  const h24 = Math.floor(min / 60);
  const m = min % 60;
  const h = h24 % 12 || 12;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h24 >= 12 ? "PM" : "AM"}`;
};

// Mon-Sat 09:00-13:00 and 14:00-17:00, Sunday 09:00-13:00 (minutes since midnight)
export const defaultBlocks = () => [
  { weekday: 0, startMinute: 540, endMinute: 780 },
  ...[1, 2, 3, 4, 5, 6].flatMap((weekday) => [
    { weekday, startMinute: 540, endMinute: 780 },
    { weekday, startMinute: 840, endMinute: 1020 },
  ]),
];

export const dobToAge = (dob) => {
  if (!dob) return 0;
  const t = parseDay(todayStr());
  let age = t.getUTCFullYear() - dob.getUTCFullYear();
  const before =
    t.getUTCMonth() < dob.getUTCMonth() ||
    (t.getUTCMonth() === dob.getUTCMonth() && t.getUTCDate() < dob.getUTCDate());
  if (before) age--;
  return Math.max(age, 0);
};

// Temporary: the current forms ask for an age. Phase B switches them to a date of birth.
export const dobFromAge = (age) =>
  new Date(Date.UTC(Number(todayStr().slice(0, 4)) - age, 0, 1));