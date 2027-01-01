import { prisma } from "../config/prisma.js";

// Ensure a user has an active organization/branch context when they belong to
// exactly one (or have an explicit isDefault membership). Persists the choice
// to User.activeOrganizationId/activeBranchId so subsequent requests (and
// /auth/me) return it. Returns the (possibly updated) user fields.
export async function ensureTenantContext(user) {
  if (!user) return user;
  let orgId = user.activeOrganizationId ?? null;
  let branchId = user.activeBranchId ?? null;

  if (!orgId) {
    const memberships = await prisma.organizationUser.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
    if (memberships.length === 1) {
      orgId = memberships[0].organizationId;
    } else if (memberships.length > 1) {
      const def = memberships.find((m) => m.isDefault);
      if (def) orgId = def.organizationId;
    }
  }

  if (orgId && !branchId) {
    const branches = await prisma.userBranch.findMany({
      where: { userId: user.id },
      include: { branch: true },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
    const candidates = branches.filter((b) => !b.branch?.organizationId || b.branch.organizationId === orgId);
    if (candidates.length === 1) {
      branchId = candidates[0].branchId;
    } else if (candidates.length > 1) {
      const def = candidates.find((b) => b.isDefault);
      if (def) branchId = def.branchId;
    }
  }

  if (orgId !== (user.activeOrganizationId ?? null) || branchId !== (user.activeBranchId ?? null)) {
    await prisma.user.update({
      where: { id: user.id },
      data: { activeOrganizationId: orgId, activeBranchId: branchId },
    });
    user.activeOrganizationId = orgId;
    user.activeBranchId = branchId;
  }
  return user;
}