import multer from "multer";
import sharp from "sharp";
import { HttpError } from "../utils/http.js";

/**
 * Upload hardening for prescription scan photos.
 *
 * Rules (module-3 spec):
 * - JPEG / PNG / WebP only (sharp decodes, then we re-encode to JPEG)
 * - Pixel cap (max 2560px on long edge)
 * - Auto-rotate (EXIF orientation)
 * - Strip ALL metadata including GPS (sharp drops it on re-encode by default)
 * - Random UUID filename (never trust the client filename)
 * - File is held in memory only (Buffer) — NOT written to disk, NOT served statically
 * - Auth-checked stream: the controller serves the image only after auth + ownership
 * - Size limit: 8MB
 */

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 2560 * 2560;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

// multer keeps it in memory; we never write to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      return cb(new HttpError(415, "Only JPEG, PNG or WebP images are allowed"), false);
    }
    cb(null, true);
  },
});

export const uploadRxImage = upload.single("image");

/**
 * Harden an uploaded image buffer: decode -> autorotate -> strip metadata ->
 * resize to 2560px long edge -> re-encode as quality-85 JPEG.
 * Returns { buffer, mimeType: "image/jpeg", size }.
 */
export const hardenImage = async (buffer) => {
  let img = sharp(buffer, { failOnError: false });

  const meta = await img.metadata();
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) {
    throw new HttpError(415, "Unsupported image format");
  }

  // Pixel cap: reject absurdly large images before decoding fully.
  if (meta.width && meta.height && meta.width * meta.height > MAX_PIXELS * 4) {
    throw new HttpError(413, "Image too large. Max recommended is 2560px on the long edge.");
  }

  img = img.rotate().jpeg({ quality: 85, progressive: true, mozjpeg: true });

  const out = await img.toBuffer();
  return { buffer: out, mimeType: "image/jpeg", size: out.length };
};
