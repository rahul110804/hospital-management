import { Router } from "express";
import { register, login, refresh, logout, me } from "../controllers/auth.controller.js";
import { forgotPassword, verifyResetToken, resetPassword } from "../controllers/passwordReset.controller.js";
import { sendVerificationEmail, verifyEmail, resendVerification } from "../controllers/emailVerification.controller.js";
import { changePassword } from "../controllers/changePassword.controller.js";
import { setupMfa, verifyMfa, disableMfa, getMfaStatus, generateBackupCodes, verifyMfaLogin } from "../controllers/mfa.controller.js";
import { protect } from "../middleware/auth.js";
import { authLimiter, forgotLimiter, resetLimiter, verificationLimiter, changePasswordLimiter, mfaLimiter } from "../middleware/rateLimit.js";

const router = Router();
router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", protect, me);

// password reset: public by design, but rate limited, CSRF guarded (app.js), and token based
router.post("/forgot-password", forgotLimiter, forgotPassword);
router.post("/reset-password/verify", resetLimiter, verifyResetToken);
router.post("/reset-password", resetLimiter, resetPassword);

// email verification
router.post("/send-verification", verificationLimiter, sendVerificationEmail);
router.post("/verify-email", verificationLimiter, verifyEmail);
router.post("/verify-email/resend", verificationLimiter, resendVerification);

// change password (authenticated)
router.post("/change-password", protect, changePasswordLimiter, changePassword);

// MFA (authenticated, admin/doctor only)
router.post("/mfa/setup", protect, mfaLimiter, setupMfa);
router.post("/mfa/verify", protect, mfaLimiter, verifyMfa);
router.post("/mfa/disable", protect, mfaLimiter, disableMfa);
router.get("/mfa/status", protect, getMfaStatus);
router.post("/mfa/backup-codes", protect, mfaLimiter, generateBackupCodes);

// MFA login verification (public, but rate limited)
router.post("/mfa/verify-login", mfaLimiter, verifyMfaLogin);

export default router;