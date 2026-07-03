import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired } from "../middleware/auth.js";
import { computeDocument } from "../lib/gst.js";
import { getSettings, nextNumber, isInterState } from "../lib/settings.js";
import { withOverdue, balanceOf } from "../lib/invoice.js";
import { streamDocumentPdf } from "../lib/pdf.js";

const router = Router();
router.use(authRequired);

const lineSchema = z.object({
  description: z.string().min(1),
  hsnSac: z.string().optional().nullable(),
  quantity: z.number().positive().default(1),
  rate: z.number().nonnegative(),
  taxRate: z.number().min(0).max(100).default(18),
});
const invoiceSchema = z.object({
  customerId: z.string(),
  issueDate: z.string(),
  dueDate: z.string().optional().nullable(),
  discount: z.number().nonnegative().default(0),
  notes: z.string().optional(),
  terms: z.string().optional(),
  status: z.enum(["DRAFT", "SENT"]).optional(),
  lines: z.array(lineSchema).min(1),
});

async function buildData(input) {
  const settings = await getSettings();
  const customer = await prisma.customer.findUnique({ where: { id: input.customerId } });
  if (!customer) throw Object.assign(new Error("Customer not found"), { status: 404 });
  const inter = isInterState(settings.stateCode, customer.stateCode);
  const { lines, totals } = computeDocument({ lines: input.lines, isInterState: inter, discount: input.discount || 0 });
  return { settings, customer, inter, lines, totals };
}

// List
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, customerId, q } = req.query;
    const where = {};
    if (status) where.status = status;
    if (customerId) where.customerId = customerId;
    if (q) where.number = { contains: q, mode: "insensitive" };
    const invoices = await prisma.invoice.findMany({
      where,
      include: { customer: { select: { name: true, companyName: true } } },
      orderBy: { issueDate: "desc" },
    });
    res.json(invoices.map((i) => ({ ...withOverdue(i), balance: balanceOf(i) })));
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const inv = await prisma.invoice.findUnique({
      where: { id: req.params.id },
      include: { customer: true, lines: true, payments: { orderBy: { date: "desc" } } },
    });
    if (!inv) return res.status(404).json({ error: "Invoice not found" });
    res.json({ ...withOverdue(inv), balance: balanceOf(inv) });
  })
);

// Create
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = invoiceSchema.parse(req.body);
    const { customer, inter, lines, totals } = await buildData(input);
    const number = await nextNumber("invoice");
    const invoice = await prisma.invoice.create({
      data: {
        number,
        customerId: customer.id,
        issueDate: new Date(input.issueDate),
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        status: input.status || "DRAFT",
        isInterState: inter,
        placeOfSupply: customer.placeOfSupply || null,
        ...totals,
        notes: input.notes,
        terms: input.terms,
        sentAt: input.status === "SENT" ? new Date() : null,
        lines: { create: lines },
      },
      include: { lines: true, customer: true },
    });
    res.status(201).json(invoice);
  })
);

// Update (replaces lines + recomputes). Not allowed once payments exist.
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const existing = await prisma.invoice.findUnique({ where: { id: req.params.id }, include: { payments: true } });
    if (!existing) return res.status(404).json({ error: "Invoice not found" });
    if (existing.payments.length > 0) return res.status(409).json({ error: "Can't edit an invoice that has payments" });
    const input = invoiceSchema.parse(req.body);
    const { customer, inter, lines, totals } = await buildData(input);
    const invoice = await prisma.$transaction(async (tx) => {
      await tx.invoiceLine.deleteMany({ where: { invoiceId: req.params.id } });
      return tx.invoice.update({
        where: { id: req.params.id },
        data: {
          customerId: customer.id,
          issueDate: new Date(input.issueDate),
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          isInterState: inter,
          placeOfSupply: customer.placeOfSupply || null,
          ...totals,
          notes: input.notes,
          terms: input.terms,
          lines: { create: lines },
        },
        include: { lines: true, customer: true },
      });
    });
    res.json(invoice);
  })
);

router.post(
  "/:id/send",
  asyncHandler(async (req, res) => {
    const inv = await prisma.invoice.update({ where: { id: req.params.id }, data: { status: "SENT", sentAt: new Date() } });
    res.json(inv);
  })
);

router.post(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    const inv = await prisma.invoice.update({ where: { id: req.params.id }, data: { status: "CANCELLED" } });
    res.json(inv);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.invoice.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);

// PDF
router.get(
  "/:id/pdf",
  asyncHandler(async (req, res) => {
    const inv = await prisma.invoice.findUnique({ where: { id: req.params.id }, include: { customer: true, lines: true } });
    if (!inv) return res.status(404).json({ error: "Invoice not found" });
    const settings = await getSettings();
    streamDocumentPdf(res, { doc: inv, settings, customer: inv.customer, kind: "invoice" });
  })
);

export default router;
