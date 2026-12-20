export const notFound = (req, res) => res.status(404).json({ message: "Not found" });

export const errorHandler = (err, req, res, next) => {
  if (err?.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  if (err?.code === "P2002") return res.status(409).json({ message: "That record already exists" });
  if (err?.code === "P2025") return res.status(404).json({ message: "Not found" });
  console.error(err);
  res.status(500).json({ message: "Server error" });
};