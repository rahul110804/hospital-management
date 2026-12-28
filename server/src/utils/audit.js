import { prisma } from "../config/prisma.js";

/**
 * Fire and forget audit logging.
 * Captures tenant/branch context from the request if available.
 * Never put passwords or medical content in `meta`.
 */
export const audit = (req, action, entity, entityId, meta, actor) => {
  const who = actor || req.user;

  // Extract tenant context from request or user
  const organizationId = who?.activeOrganizationId || req?.headers?.["x-organization-id"] || null;
  const branchId = who?.activeBranchId || req?.headers?.["x-branch-id"] || null;

  return prisma.auditLog
    .create({
      data: {
        organizationId,
        branchId,
        actorId: who?.id ?? null,
        actorRole: who?.role ?? null,
        action,
        entity: entity ?? null,
        entityId: entityId ?? null,
        ip: req?.ip ?? null,
        userAgent: (req?.get?.("user-agent") || "").slice(0, 255),
        meta: meta ?? undefined,
      },
    })
    .catch((e) => console.error("audit log failed:", e.message));
};
