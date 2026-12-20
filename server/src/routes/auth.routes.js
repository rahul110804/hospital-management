import { Router } from "express";
import { register, login, refresh, logout, me } from "../controllers/auth.controller.js";
import { forgotPassword, verifyResetToken, resetPassword } from "../controllers/passwordReset.controller.js";
import { protect } from "../middleware/auth.js";
import { authLimiter, forgotLimiter, resetLimiter } from "../middleware/rateLimit.js";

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

export default router;