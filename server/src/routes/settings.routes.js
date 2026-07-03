import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired, requireRole } from "../middleware/auth.js";
import { getSettings } from "../lib/settings.js";

const router = Router();
router.use(authRequired);

router.get("/", asyncHandler(async (req, res) => res.json(await getSettings())));

router.put(
  "/",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const s = await getSettings();
    // Whitelist editable fields
    const fields = [
      "name", "legalName", "gstin", "pan", "email", "phone", "addressLine1", "addressLine2",
      "city", "state", "stateCode", "pincode", "logoUrl", "bankName", "bankAccount", "bankIfsc",
      "invoicePrefix", "quotePrefix", "defaultTerms", "defaultNotes",
    ];
    const data = {};
    for (const f of fields) if (f in req.body) data[f] = req.body[f];
    const updated = await prisma.companySettings.update({ where: { id: s.id }, data });
    res.json(updated);
  })
);

export default router;
