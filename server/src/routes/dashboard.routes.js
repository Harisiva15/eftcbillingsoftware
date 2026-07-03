import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired } from "../middleware/auth.js";
import { round2 } from "../lib/gst.js";
import { withOverdue, balanceOf } from "../lib/invoice.js";

const router = Router();
router.use(authRequired);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const invoices = await prisma.invoice.findMany({
      where: { status: { not: "CANCELLED" } },
      include: { customer: { select: { name: true, companyName: true } } },
    });

    let outstanding = 0, overdueAmt = 0, overdueCount = 0, draftCount = 0;
    let billedThisMonth = 0;
    for (const raw of invoices) {
      const i = withOverdue(raw);
      const bal = balanceOf(raw);
      if (raw.status === "DRAFT") draftCount += 1;
      if (["SENT", "PARTIAL", "OVERDUE"].includes(i.status)) outstanding += bal;
      if (i.status === "OVERDUE") { overdueAmt += bal; overdueCount += 1; }
      if (new Date(raw.issueDate) >= monthStart) billedThisMonth += Number(raw.total);
    }

    const paidAgg = await prisma.payment.aggregate({ _sum: { amount: true }, where: { date: { gte: monthStart } } });
    const collectedThisMonth = Number(paidAgg._sum.amount || 0);

    const [customerCount, invoiceCount] = await Promise.all([prisma.customer.count(), prisma.invoice.count()]);

    const recent = await prisma.invoice.findMany({
      include: { customer: { select: { name: true, companyName: true } } },
      orderBy: { createdAt: "desc" }, take: 6,
    });

    res.json({
      stats: {
        outstanding: round2(outstanding),
        overdueAmt: round2(overdueAmt),
        overdueCount,
        draftCount,
        billedThisMonth: round2(billedThisMonth),
        collectedThisMonth: round2(collectedThisMonth),
        customerCount,
        invoiceCount,
      },
      recent: recent.map((i) => ({ ...withOverdue(i), balance: balanceOf(i) })),
    });
  })
);

export default router;
