import { z } from "zod";
import { parseDay } from "./dates.js";

export const nameSchema = z.string().trim().min(2, "Name is too short").max(80, "Name is too long");
export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email").max(120);
export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(72, "Password is too long")
  .regex(/[A-Za-z]/, "Password needs at least one letter")
  .regex(/\d/, "Password needs at least one number");
export const phoneSchema = z.string().trim().max(20).regex(/^[0-9+\-\s()]*$/, "Invalid phone number");
export const dayString = z.string().refine((s) => parseDay(s) !== null, "Invalid date");

export const STAFF_ROLES = ["Nurse", "Receptionist", "Pharmacist", "Lab Technician", "Accountant"];

export const firstError = (parsed) => parsed.error.issues[0].message;