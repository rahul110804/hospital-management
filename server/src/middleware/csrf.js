import { env } from "../config/env.js";

// Cookies are sent automatically by browsers, so state-changing requests must also carry a custom header
// (which other websites cannot add without our CORS permission) and come from our own frontend origin.
export const csrfGuard = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.get("x-requested-with") !== "medisync")
    return res.status(403).json({ message: "Blocked: missing request header" });
  const origin = req.get("origin");
  if (origin && origin !== env.clientUrl) return res.status(403).json({ message: "Blocked: bad origin" });
  next();
};