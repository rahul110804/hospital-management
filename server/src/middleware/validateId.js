import { z } from "zod";

const uuid = z.string().uuid();

// router.param("id", idParam): rejects malformed ids before they reach the database
export const idParam = (req, res, next, value) =>
  uuid.safeParse(value).success ? next() : res.status(400).json({ message: "Invalid id" });