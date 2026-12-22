import { HttpError } from "../utils/http.js";

export const notFound = (req, res) => res.status(404).json({ message: "Not found" });

export const errorHandler = (err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  if (err?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "Photo is larger than 5 MB" });
  if (err?.name === "MulterError") return res.status(400).json({ message: "Upload failed. Send one image file." });
  if (err?.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  if (err?.code === "P2002") return res.status(409).json({ message: "That record already exists" });
  if (err?.code === "P2025") return res.status(404).json({ message: "Not found" });
  console.error(err);
  res.status(500).json({ message: "Server error" });
};