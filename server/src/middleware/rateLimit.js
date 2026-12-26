import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

const make = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: "draft-7", legacyHeaders: false, message: { message } });

export const apiLimiter = make(15 * 60 * 1000, 600, "Too many requests, please slow down");
export const authLimiter = make(15 * 60 * 1000, env.isProd ? 20 : 200, "Too many attempts, try again in 15 minutes");
export const forgotLimiter = make(60 * 60 * 1000, env.isProd ? 5 : 50, "Too many reset requests. Try again later.");
export const resetLimiter = make(15 * 60 * 1000, env.isProd ? 20 : 100, "Too many attempts. Try again later.");
export const verificationLimiter = make(60 * 60 * 1000, env.isProd ? 5 : 50, "Too many verification requests. Try again later.");
export const changePasswordLimiter = make(15 * 60 * 1000, env.isProd ? 10 : 50, "Too many password change attempts. Try again later.");
export const mfaLimiter = make(15 * 60 * 1000, env.isProd ? 20 : 100, "Too many MFA attempts. Try again later.");