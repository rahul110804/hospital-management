import { prisma } from "../config/prisma.js";
import { HttpError } from "./http.js";

export const patientOf = async (req) => {
  const p = await prisma.patient.findFirst({ where: { userId: req.user.id, deletedAt: null } });
  if (!p) throw new HttpError(403, "No patient profile for this account");
  return p;
};

export const doctorOf = async (req) => {
  const d = await prisma.doctor.findFirst({ where: { userId: req.user.id, deletedAt: null } });
  if (!d) throw new HttpError(403, "No doctor profile for this account");
  return d;
};