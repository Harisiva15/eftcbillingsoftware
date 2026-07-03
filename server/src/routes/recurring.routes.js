import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired } from "../middleware/auth.js";
import { computeDocument } from "../lib/gst.js";
import { getSettings, nextNumber, isInterState } from "../lib/settings.js";

const router = Router();
router.use(authRequired);

function advance(date, frequency) {
  const d = new Date(date);
  if (frequency === "WEEKLY") d.setDate(d.getDate() + 7);
  else if (frequency === "MONTHLY") d.setMonth(d.getMonth() + 1);
  else if (frequency === "QUARTERLY") d.setMonth(d.getMonth() + 3);
  else if (frequency === "YEARLY") d.setFullYear(d.getFullYear() + 1);
  return d;
}

// Generate an invoice from a recurring profile and advance its schedule.
async function generateFrom(profile) {
  const settings = await getSettings();
  const customer = await prisma.customer.findUnique({ where: { id: profile.customerId } });
  if (!customer) return null;
  const inter = isInterState(settings.stateCode, customer.stateCode);
  const { lines, totals } = computeDocument({ lines: profile.lines || [], isInterState: inter });
  const number = await nextNumber("invoice");
  const issue = new Date(profile.nextRunDate);
  const due = new Date(issue); due.setDate(due.getDate() + 15);
  const invoice = await prisma.invoice.create({
    data: {
      number, customerId: customer.id, issueDate: issue, dueDate: due, status: "SENT", sentAt: new Date(),
      isInterState: inter, placeOfSupply: customer.placeOfSupply || null,
      ...totals, notes: profile.notes, terms: profile.terms,
      recurringProfileId: profile.id, lines: { create: lines },
    },
  });
  const next = advance(profile.nextRunDate, profile.frequency);
  const active = profile.endDate ? next <= new Date(profile.endDate) : true;
  await prisma.recurringProfile.update({ where: { id: profile.id }, data: { nextRunDate: next, isActive: active } });
  return invoice;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const list = await prisma.recurringProfile.findMany({ include: { customer: { select: { name: true, companyName: true } }, _count: { select: { invoices: true } } }, orderBy: { createdAt: "desc" } });
    res.json(list);
  })
);

const schema = z.object({
  title: z.string().min(1),
  customerId: z.string(),
  frequency: z.enum(["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"]).default("MONTHLY"),
  startDate: z.string(),
  endDate: z.string().optional().nullable(),
  notes: z.string().optional(),
  terms: z.string().optional(),
  lines: z.array(z.object({
    description: z.string().min(1), hsnSac: z.string().optional().nullable(),
    quantity: z.number().positive().default(1), rate: z.number().nonnegative(), taxRate: z.number().min(0).max(100).default(18),
  })).min(1),
});

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const d = schema.parse(req.body);
    const profile = await prisma.recurringProfile.create({
      data: {
        title: d.title, customerId: d.customerId, frequency: d.frequency,
        startDate: new Date(d.startDate), nextRunDate: new Date(d.startDate),
        endDate: d.endDate ? new Date(d.endDate) : null, notes: d.notes, terms: d.terms, lines: d.lines,
      },
    });
    res.status(201).json(profile);
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = {};
    if ("isActive" in req.body) data.isActive = !!req.body.isActive;
    if ("title" in req.body) data.title = req.body.title;
    if ("frequency" in req.body) data.frequency = req.body.frequency;
    const profile = await prisma.recurringProfile.update({ where: { id: req.params.id }, data });
    res.json(profile);
  })
);

// Generate an invoice now from a profile
router.post(
  "/:id/generate",
  asyncHandler(async (req, res) => {
    const profile = await prisma.recurringProfile.findUnique({ where: { id: req.params.id } });
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    const invoice = await generateFrom(profile);
    res.status(201).json({ invoiceId: invoice.id, number: invoice.number });
  })
);

// Generate all due invoices (active profiles with nextRunDate <= today)
router.post(
  "/run-due",
  asyncHandler(async (req, res) => {
    const today = new Date(); today.setHours(23, 59, 59, 999);
    const due = await prisma.recurringProfile.findMany({ where: { isActive: true, nextRunDate: { lte: today } } });
    const generated = [];
    for (const p of due) {
      const inv = await generateFrom(p);
      if (inv) generated.push(inv.number);
    }
    res.json({ generated: generated.length, numbers: generated });
  })
);

router.delete("/:id", asyncHandler(async (req, res) => { await prisma.recurringProfile.delete({ where: { id: req.params.id } }); res.json({ ok: true }); }));

export default router;
