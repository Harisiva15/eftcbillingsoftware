import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired } from "../middleware/auth.js";
import { recalcInvoice } from "../lib/invoice.js";

const router = Router();
router.use(authRequired);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const where = req.query.invoiceId ? { invoiceId: req.query.invoiceId } : {};
    const payments = await prisma.payment.findMany({
      where,
      include: { invoice: { select: { number: true, customer: { select: { name: true } } } } },
      orderBy: { date: "desc" },
    });
    res.json(payments);
  })
);

const schema = z.object({
  invoiceId: z.string(),
  date: z.string(),
  amount: z.number().positive(),
  method: z.enum(["CASH", "BANK_TRANSFER", "UPI", "CARD", "CHEQUE", "OTHER"]).default("BANK_TRANSFER"),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const d = schema.parse(req.body);
    const payment = await prisma.payment.create({ data: { ...d, date: new Date(d.date) } });
    await recalcInvoice(d.invoiceId);
    res.status(201).json(payment);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const p = await prisma.payment.delete({ where: { id: req.params.id } });
    await recalcInvoice(p.invoiceId);
    res.json({ ok: true });
  })
);

export default router;
