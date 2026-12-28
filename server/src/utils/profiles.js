import { prisma } from "../config/prisma.js";
import { HttpError } from "./http.js";

export const patientOf = async (req) => {
  const where = { userId: req.user.id, deletedAt: null };
  if (req.user.activeOrganizationId) where.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) where.branchId = req.user.activeBranchId;
  const p = await prisma.patient.findFirst({ where });
  if (!p) throw new HttpError(403, "No patient profile for this account in the active context");
  return p;
};

export const doctorOf = async (req) => {
  const where = { userId: req.user.id, deletedAt: null };
  if (req.user.activeOrganizationId) where.organizationId = req.user.activeOrganizationId;
  if (req.user.activeBranchId) where.branchId = req.user.activeBranchId;
  const d = await prisma.doctor.findFirst({ where });
  if (!d) throw new HttpError(403, "No doctor profile for this account in the active context");
  return d;
};