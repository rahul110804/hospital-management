import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http.js";
import { parseDay, todayStr, nowMinutes, fmtSlot } from "../utils/dates.js";

export async function slotsFor(doctorId, dateStr) {
  const date = parseDay(dateStr);
  if (!date) throw new HttpError(400, "Pick a valid date");

  const doctor = await prisma.doctor.findFirst({
    where: { id: doctorId, deletedAt: null, status: "active" },
    include: { schedules: true },
  });
  if (!doctor) throw new HttpError(404, "Doctor not available");

  const onLeave = await prisma.doctorLeave.findUnique({ where: { doctorId_date: { doctorId, date } } });
  const weekday = date.getUTCDay();

  const minutes = [];
  if (!onLeave) {
    for (const b of doctor.schedules) {
      if (b.weekday !== weekday) continue;
      for (let t = b.startMinute; t + doctor.slotMinutes <= b.endMinute; t += doctor.slotMinutes) minutes.push(t);
    }
  }
  minutes.sort((a, b) => a - b);

  const booked = await prisma.appointment.findMany({
    where: { doctorId, date, status: { not: "cancelled" } },
    select: { startMinute: true },
  });
  const taken = new Set(booked.map((a) => a.startMinute));

  const today = todayStr();
  const past = dateStr < today;
  const now = dateStr === today ? nowMinutes() : -1;

  return {
    doctor,
    date,
    slots: minutes.map((t) => ({
      minute: t,
      time: fmtSlot(t),
      available: !past && !taken.has(t) && t > now,
    })),
  };
}