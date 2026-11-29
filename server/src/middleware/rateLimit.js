import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

const make = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: "draft-7", legacyHeaders: false, message: { message } });

export const apiLimiter = make(15 * 60 * 1000, 600, "Too many requests, please slow down");
export const authLimiter = make(
  15 * 60 * 1000,
  env.isProd ? 20 : 200,
  "Too many attempts, try again in 15 minutes"
);