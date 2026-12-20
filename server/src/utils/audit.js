import { prisma } from "../config/prisma.js";

// Fire and forget. Never put passwords or medical content in `meta`.
export const audit = (req, action, entity, entityId, meta, actor) => {
  const who = actor || req.user;
  return prisma.auditLog
    .create({
      data: {
        actorId: who?.id ?? null,
        actorRole: who?.role ?? null,
        action,
        entity: entity ?? null,
        entityId: entityId ?? null,
        ip: req.ip,
        userAgent: (req.get("user-agent") || "").slice(0, 255),
        meta: meta ?? undefined,
      },
    })
    .catch((e) => console.error("audit log failed:", e.message));
};