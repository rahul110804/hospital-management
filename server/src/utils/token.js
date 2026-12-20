import jwt from "jsonwebtoken";

export const JWT_SECRET = process.env.JWT_SECRET || "dev_only_secret_change_me";

export const signToken = (user) =>
  jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });