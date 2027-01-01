import { prisma } from "../config/prisma.js";
import { verifyAccess } from "../utils/tokens.js";
import { ensureTenantContext } from "../utils/tenant.js";

export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  const token = authHeader.slice(7);
  try {
    const { sub, iat } = verifyAccess(token);
    const user = await prisma.user.findFirst({
      where: { id: sub, deletedAt: null, status: "active" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        passwordChangedAt: true,
        activeOrganizationId: true,
        activeBranchId: true,
      },
    });
    if (!user) return res.status(401).json({ message: "Not authenticated" });

    // A token issued before the last password change is dead, even if it hasn't expired yet.
    if (user.passwordChangedAt && iat < Math.floor(user.passwordChangedAt.getTime() / 1000))
      return res.status(401).json({ message: "Session expired" });

    const { passwordChangedAt, ...safe } = user;
    req.user = safe;

    // Auto-select the default org/branch when the account has none yet (or a
    // stale one). Persists to User so /auth/me and the dashboard keep working.
    if (!user.activeOrganizationId || !user.activeBranchId) {
      try {
        req.user = await ensureTenantContext(user);
      } catch {
        // Best effort: still fall through with whatever context exists.
      }
    }

    // Check header override for active tenant/branch context if provided
    const orgHeader = req.headers["x-organization-id"];
    const branchHeader = req.headers["x-branch-id"];

    if (orgHeader) {
      // Fail closed: an explicitly requested organization must be one the user belongs to.
      const orgUser = await prisma.organizationUser.findUnique({
        where: { userId_organizationId: { userId: user.id, organizationId: orgHeader } },
      });
      if (!orgUser) {
        return res.status(403).json({ message: "Access denied to organization" });
      }
      req.user.activeOrganizationId = orgHeader;
    }

    if (branchHeader) {
      // Fail closed: an explicitly requested branch must be one the user belongs to.
      const branchUser = await prisma.userBranch.findUnique({
        where: { userId_branchId: { userId: user.id, branchId: branchHeader } },
      });
      if (!branchUser) {
        return res.status(403).json({ message: "Access denied to branch" });
      }
      req.user.activeBranchId = branchHeader;
    }

    next();
  } catch {
    res.status(401).json({ message: "Session expired" });
  }
};

// Deny by default: a role must be listed explicitly.
export const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: "Forbidden" });

// Tenant context middleware: ensures activeOrganizationId is present
export const requireTenant = (req, res, next) => {
  if (req.user.role === "admin") return next(); // Admins can manage across or select tenant

  if (!req.user.activeOrganizationId) {
    return res.status(403).json({ message: "Active organization context required. Please select a hospital/organization." });
  }
  next();
};
