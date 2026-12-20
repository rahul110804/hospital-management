import { prisma } from "../config/prisma.js";
import { verifyAccess } from "../utils/tokens.js";

export const protect = async (req, res, next) => {
  const token = req.cookies?.access_token;
  if (!token) return res.status(401).json({ message: "Not authenticated" });

  try {
    const { sub, iat } = verifyAccess(token);
    const user = await prisma.user.findFirst({
      where: { id: sub, deletedAt: null, status: "active" },
      select: { id: true, name: true, email: true, role: true, passwordChangedAt: true },
    });
    if (!user) return res.status(401).json({ message: "Not authenticated" });

    // A token issued before the last password change is dead, even if it hasn't expired yet.
    if (user.passwordChangedAt && iat < Math.floor(user.passwordChangedAt.getTime() / 1000))
      return res.status(401).json({ message: "Session expired" });

    const { passwordChangedAt, ...safe } = user;
    req.user = safe;
    next();
  } catch {
    res.status(401).json({ message: "Session expired" });
  }
};

// Deny by default: a role must be listed explicitly.
export const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: "Forbidden" });