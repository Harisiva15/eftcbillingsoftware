import { ZodError } from "zod";

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) return res.status(400).json({ error: "Validation failed", details: err.flatten() });
  if (err?.code === "P2002") return res.status(409).json({ error: `Duplicate value for ${err.meta?.target}` });
  if (err?.code === "P2025") return res.status(404).json({ error: "Record not found" });
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
}
