import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import helmet from "helmet";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { notFound, errorHandler } from "./middleware/error.js";
import authRoutes from "./routes/auth.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import customerRoutes from "./routes/customers.routes.js";
import productRoutes from "./routes/products.routes.js";
import invoiceRoutes from "./routes/invoices.routes.js";
import paymentRoutes from "./routes/payments.routes.js";
import quoteRoutes from "./routes/quotes.routes.js";
import recurringRoutes from "./routes/recurring.routes.js";
import reportsRoutes from "./routes/reports.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4100;
const isProd = process.env.NODE_ENV === "production";

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes("change") || process.env.JWT_SECRET.includes("dev-secret"))) {
  console.error("FATAL: set a strong JWT_SECRET in production.");
  process.exit(1);
}

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5174" }));
app.use(express.json({ limit: "2mb" }));
app.use(morgan(isProd ? "combined" : "dev"));

app.get("/api/health", (req, res) => res.json({ ok: true, service: "eftc-billing", time: new Date() }));

app.use("/api/auth", authRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/products", productRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/quotes", quoteRoutes);
app.use("/api/recurring", recurringRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use("/api", notFound);

// Serve the built client in production (single service)
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => (req.method === "GET" ? res.sendFile(path.join(clientDist, "index.html")) : next()));
}

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`\n  EFTC Billing API on http://localhost:${PORT}`);
  console.log(`  Health: http://localhost:${PORT}/api/health\n`);
});
