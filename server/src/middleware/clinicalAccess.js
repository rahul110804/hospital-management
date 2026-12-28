import { prisma } from "../config/prisma.js";
import { audit } from "../utils/audit.js";

/**
 * Central clinical access authorization.
 * Evaluates all approved scopes:
 *   1. Direct care — assigned/booked/encountered patient
 *   2. Same department / same branch active coverage
 *   3. Time-bounded delegation / handoff via ClinicalAccessGrant
 *   4. Break-glass / emergency access (requires structured justification, high-severity audit)
 *
 * Returns { granted: boolean, reason?, grant? } where grant is the ClinicalAccessGrant if applicable.
 */
export const evaluateClinicalAccess = async (doctorId, patientId, organizationId, branchId, reason, opts = {}) => {
  const { requireBreakGlass = false, allowDelegation = true } = opts;

  // ---- 1. Direct care: assigned/booked/encountered ----
  const directCare = await prisma.appointment.findFirst({
    where: {
      doctorId,
      patientId,
      status: { in: ["booked", "completed"] },
      ...(organizationId && { organizationId }),
      ...(branchId && { branchId }),
    },
    select: { id: true },
  });

  if (directCare) {
    return { granted: true, reason: "direct_care", grant: null };
  }

  // ---- 2. Same department / same branch active coverage ----
  // A doctor can see patients currently active at the same branch/org via encounters
  const sameCoverage = await prisma.encounter.findFirst({
    where: {
      patientId,
      doctorId,
      ...(organizationId && { organizationId }),
      ...(branchId && { branchId }),
    },
    select: { id: true },
  });

  if (sameCoverage) {
    return { granted: true, reason: "same_coverage", grant: null };
  }

  // ---- 3. Time-bounded delegation / handoff via ClinicalAccessGrant ----
  if (allowDelegation) {
    const grant = await prisma.clinicalAccessGrant.findFirst({
      where: {
        doctorId,
        patientId,
        ...(organizationId && { organizationId }),
        ...(branchId && { branchId }),
        expiresAt: { gt: new Date() }, // not expired
        ...(reason && { reason: { ne: null } }),
      },
      include: { patient: true, doctor: true },
      orderBy: { expiresAt: "desc" },
    });

    if (grant) {
      // Record the access grant review
      await audit(
        { id: grant.id, role: "doctor", activeOrganizationId: organizationId, activeBranchId: branchId },
        "doctor.accessGrant.view",
        "clinicalAccessGrant",
        grant.id,
        { grantedBy: grant.grantedByUserId, reason: grant.reason, expiresAt: grant.expiresAt }
      );

      return { granted: true, reason: "delegated_grant", grant };
    }
  }

  // ---- 4. Break-glass / emergency access ----
  if (requireBreakGlass || reason) {
    // Break-glass requires an explicit structured justification
    if (!reason || reason.trim().length < 10) {
      return { granted: false, reason: "break_glass_requires_justification_min_10_chars" };
    }

    // Record high-severity audit log for break-glass access
    await audit(
      { id: doctorId, role: "doctor", activeOrganizationId: organizationId, activeBranchId: branchId },
      "doctor.breakGlass",
      "patient",
      patientId,
      { justification: reason, accessScope: "break_glass", emergency: true, severity: "high" }
    );

    // Create a temporary break-glass grant (expires in 4 hours by default)
    const bgGrant = await prisma.clinicalAccessGrant.create({
      data: {
        doctorId,
        patientId,
        grantedByUserId: doctorId, // self-granted in emergency; admin should re-audit
        reason,
        expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000), // 4 hours
      },
    });

    await audit(
      { id: doctorId, role: "doctor", activeOrganizationId: organizationId, activeBranchId: branchId },
      "doctor.breakGlass.granted",
      "clinicalAccessGrant",
      bgGrant.id,
      { justification: reason, expiresAt: bgGrant.expiresAt }
    );

    return { granted: true, reason: "break_glass_granted", grant: bgGrant };
  }

  return { granted: false, reason: "no_access_scope_matched" };
};

/**
 * Middleware wrapper: authorize a doctor to act on a patient.
 * Sets req.clinicalAccess = { granted, reason, grant } for downstream controllers.
 */
export const clinicalAccess = async (req, res, next) => {
  try {
    const doctor = await prisma.doctor.findFirst({
      where: { userId: req.user.id, deletedAt: null },
      ...(req.user.activeOrganizationId && { organizationId: req.user.activeOrganizationId }),
      ...(req.user.activeBranchId && { branchId: req.user.activeBranchId }),
    });

    if (!doctor) return res.status(403).json({ message: "No doctor profile for this account" });

    const { patientId } = req.params || req.body || {};
    if (!patientId) return res.status(400).json({ message: "patientId required" });

    const { granted, reason, grant } = await evaluateClinicalAccess(
      doctor.id,
      patientId,
      req.user.activeOrganizationId,
      req.user.activeBranchId,
      req.body?.justification || req.headers["x-justification"],
      { requireBreakGlass: !!req.headers["x-break-glass"], allowDelegation: true }
    );

    req.clinicalAccess = { granted, reason, grant };

    if (!granted) {
      return res.status(403).json({ message: reason || "Access denied" });
    }

    next();
  } catch (e) {
    console.error("clinicalAccess middleware error:", e);
    res.status(500).json({ message: "Access check failed" });
  }
};

export default { evaluateClinicalAccess, clinicalAccess };