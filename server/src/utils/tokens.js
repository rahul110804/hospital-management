import jwt from "jsonwebtoken";
import crypto from "crypto";
import { env } from "../config/env.js";

export const signAccess = (user) =>
  jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: "15m", algorithm: "HS256" });

export const verifyAccess = (token) => jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });

export const newRefreshToken = () => crypto.randomBytes(48).toString("base64url");
export const hashToken = (t) => crypto.createHash("sha256").update(t).digest("hex");

const base = { httpOnly: true, secure: env.isProd, sameSite: env.isProd ? "none" : "lax" };

export const setAuthCookies = (res, access, refresh) => {
  res.cookie("access_token", access, { ...base, path: "/", maxAge: 15 * 60 * 1000 });
  res.cookie("refresh_token", refresh, { ...base, path: "/api/auth", maxAge: 7 * 24 * 60 * 60 * 1000 });
};

export const clearAuthCookies = (res) => {
  res.clearCookie("access_token", { ...base, path: "/" });
  res.clearCookie("refresh_token", { ...base, path: "/api/auth" });
};