import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired } from "../middleware/auth.js";

const router = Router();
router.use(authRequired);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { q } = req.query;
    const where = q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { companyName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { gstin: { contains: q, mode: "insensitive" } }] }
      : {};
    const customers = await prisma.customer.findMany({ where, orderBy: { createdAt: "desc" } });
    res.json(customers);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: { invoices: { orderBy: { issueDate: "desc" }, take: 20 }, quotes: { orderBy: { issueDate: "desc" }, take: 10 } },
    });
    if (!customer) return res.status(404).json({ error: "Customer not found" });
    res.json(customer);
  })
);

const schema = z.object({
  name: z.string().min(1),
  companyName: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  gstin: z.string().optional(),
  placeOfSupply: z.string().optional(),
  stateCode: z.string().optional(),
  billingAddress: z.string().optional(),
  shippingAddress: z.string().optional(),
  notes: z.string().optional(),
});

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const d = schema.parse(req.body);
    const customer = await prisma.customer.create({ data: { ...d, email: d.email || null } });
    res.status(201).json(customer);
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const d = schema.partial().parse(req.body);
    const customer = await prisma.customer.update({ where: { id: req.params.id }, data: d });
    res.json(customer);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const count = await prisma.invoice.count({ where: { customerId: req.params.id } });
    if (count > 0) return res.status(409).json({ error: `Cannot delete — ${count} invoice(s) exist for this customer` });
    await prisma.customer.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);

export default router;
