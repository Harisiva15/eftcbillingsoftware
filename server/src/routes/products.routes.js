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
    const products = await prisma.product.findMany({ orderBy: { createdAt: "desc" } });
    res.json(products);
  })
);

const schema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  type: z.enum(["GOODS", "SERVICE"]).default("SERVICE"),
  hsnSac: z.string().optional(),
  unit: z.string().default("Nos"),
  rate: z.number().nonnegative(),
  taxRate: z.number().min(0).max(100).default(18),
  isActive: z.boolean().optional(),
});

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const d = schema.parse(req.body);
    const product = await prisma.product.create({ data: d });
    res.status(201).json(product);
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const d = schema.partial().parse(req.body);
    const product = await prisma.product.update({ where: { id: req.params.id }, data: d });
    res.json(product);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);

export default router;
