import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired } from "../middleware/auth.js";
import { computeDocument } from "../lib/gst.js";
import { getSettings, nextNumber, isInterState } from "../lib/settings.js";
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
const quoteSchema = z.object({
  customerId: z.string(),
  issueDate: z.string(),
  validUntil: z.string().optional().nullable(),
  discount: z.number().nonnegative().default(0),
  notes: z.string().optional(),
  terms: z.string().optional(),
  lines: z.array(lineSchema).min(1),
});

async function buildData(input) {
  const settings = await getSettings();
  const customer = await prisma.customer.findUnique({ where: { id: input.customerId } });
  if (!customer) throw Object.assign(new Error("Customer not found"), { status: 404 });
  const inter = isInterState(settings.stateCode, customer.stateCode);
  const { lines, totals } = computeDocument({ lines: input.lines, isInterState: inter, discount: input.discount || 0 });
  return { customer, inter, lines, totals };
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.customerId) where.customerId = req.query.customerId;
    const quotes = await prisma.quote.findMany({ where, include: { customer: { select: { name: true, companyName: true } } }, orderBy: { issueDate: "desc" } });
    res.json(quotes);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const q = await prisma.quote.findUnique({ where: { id: req.params.id }, include: { customer: true, lines: true } });
    if (!q) return res.status(404).json({ error: "Quote not found" });
    res.json(q);
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = quoteSchema.parse(req.body);
    const { customer, inter, lines, totals } = await buildData(input);
    const number = await nextNumber("quote");
    const quote = await prisma.quote.create({
      data: {
        number, customerId: customer.id,
        issueDate: new Date(input.issueDate),
        validUntil: input.validUntil ? new Date(input.validUntil) : null,
        isInterState: inter, placeOfSupply: customer.placeOfSupply || null,
        ...totals, notes: input.notes, terms: input.terms,
        lines: { create: lines },
      },
      include: { lines: true, customer: true },
    });
    res.status(201).json(quote);
  })
);

router.post(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(["DRAFT", "SENT", "ACCEPTED", "DECLINED"]) }).parse(req.body);
    const q = await prisma.quote.update({ where: { id: req.params.id }, data: { status } });
    res.json(q);
  })
);

// Convert an accepted quote into an invoice
router.post(
  "/:id/convert",
  asyncHandler(async (req, res) => {
    const q = await prisma.quote.findUnique({ where: { id: req.params.id }, include: { lines: true } });
    if (!q) return res.status(404).json({ error: "Quote not found" });
    if (q.convertedInvoiceId) return res.status(409).json({ error: "Quote already converted" });
    const number = await nextNumber("invoice");
    const invoice = await prisma.invoice.create({
      data: {
        number, customerId: q.customerId,
        issueDate: new Date(), status: "DRAFT",
        isInterState: q.isInterState, placeOfSupply: q.placeOfSupply,
        subtotal: q.subtotal, discount: q.discount, cgst: q.cgst, sgst: q.sgst, igst: q.igst, total: q.total,
        notes: q.notes, terms: q.terms,
        lines: {
          create: q.lines.map((l) => ({
            description: l.description, hsnSac: l.hsnSac, quantity: l.quantity, rate: l.rate,
            taxRate: l.taxRate, taxable: l.taxable, cgst: l.cgst, sgst: l.sgst, igst: l.igst, amount: l.amount,
          })),
        },
      },
    });
    await prisma.quote.update({ where: { id: q.id }, data: { status: "CONVERTED", convertedInvoiceId: invoice.id } });
    res.status(201).json({ invoiceId: invoice.id, number: invoice.number });
  })
);

router.delete("/:id", asyncHandler(async (req, res) => { await prisma.quote.delete({ where: { id: req.params.id } }); res.json({ ok: true }); }));

router.get(
  "/:id/pdf",
  asyncHandler(async (req, res) => {
    const q = await prisma.quote.findUnique({ where: { id: req.params.id }, include: { customer: true, lines: true } });
    if (!q) return res.status(404).json({ error: "Quote not found" });
    const settings = await getSettings();
    streamDocumentPdf(res, { doc: q, settings, customer: q.customer, kind: "quote" });
  })
);

export default router;
