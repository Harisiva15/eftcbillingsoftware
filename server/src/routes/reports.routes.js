import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/error.js";
import { authRequired } from "../middleware/auth.js";
import { round2 } from "../lib/gst.js";
import { withOverdue, balanceOf } from "../lib/invoice.js";

const router = Router();
router.use(authRequired);

function range(req) {
  const where = { status: { notIn: ["DRAFT", "CANCELLED"] } };
  const { from, to } = req.query;
  if (from || to) {
    where.issueDate = {};
    if (from) where.issueDate.gte = new Date(from);
    if (to) where.issueDate.lte = new Date(to);
  }
  return where;
}

// GST summary — output tax for the period (for filing)
router.get(
  "/gst-summary",
  asyncHandler(async (req, res) => {
    const invoices = await prisma.invoice.findMany({ where: range(req) });
    let taxable = 0, cgst = 0, sgst = 0, igst = 0, total = 0;
    let intraCount = 0, interCount = 0;
    for (const i of invoices) {
      taxable += Number(i.subtotal); cgst += Number(i.cgst); sgst += Number(i.sgst);
      igst += Number(i.igst); total += Number(i.total);
      i.isInterState ? interCount++ : intraCount++;
    }
    res.json({
      invoiceCount: invoices.length, intraCount, interCount,
      taxable: round2(taxable), cgst: round2(cgst), sgst: round2(sgst), igst: round2(igst),
      totalTax: round2(cgst + sgst + igst), total: round2(total),
    });
  })
);

// Sales by customer
router.get(
  "/sales",
  asyncHandler(async (req, res) => {
    const invoices = await prisma.invoice.findMany({ where: range(req), include: { customer: { select: { id: true, name: true, companyName: true } } } });
    const byCust = {};
    let grandTotal = 0, grandPaid = 0;
    for (const i of invoices) {
      const key = i.customerId;
      if (!byCust[key]) byCust[key] = { customer: i.customer.companyName || i.customer.name, count: 0, total: 0, paid: 0, balance: 0 };
      byCust[key].count += 1;
      byCust[key].total += Number(i.total);
      byCust[key].paid += Number(i.amountPaid);
      byCust[key].balance += balanceOf(i);
      grandTotal += Number(i.total); grandPaid += Number(i.amountPaid);
    }
    const rows = Object.values(byCust).map((r) => ({ ...r, total: round2(r.total), paid: round2(r.paid), balance: round2(r.balance) })).sort((a, b) => b.total - a.total);
    res.json({ rows, grandTotal: round2(grandTotal), grandPaid: round2(grandPaid), grandBalance: round2(grandTotal - grandPaid) });
  })
);

// Receivables aging — unpaid balances bucketed by days past due
router.get(
  "/aging",
  asyncHandler(async (req, res) => {
    const invoices = await prisma.invoice.findMany({
      where: { status: { in: ["SENT", "PARTIAL"] } },
      include: { customer: { select: { name: true, companyName: true } } },
    });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const buckets = { current: 0, d30: 0, d60: 0, d90: 0, older: 0 };
    const rows = [];
    for (const raw of invoices) {
      const bal = balanceOf(raw);
      if (bal <= 0) continue;
      const due = raw.dueDate ? new Date(raw.dueDate) : new Date(raw.issueDate);
      const days = Math.floor((today - due) / 86400000);
      let bucket = "current";
      if (days > 90) bucket = "older";
      else if (days > 60) bucket = "d90";
      else if (days > 30) bucket = "d60";
      else if (days > 0) bucket = "d30";
      buckets[bucket] += bal;
      rows.push({ number: raw.number, customer: raw.customer.companyName || raw.customer.name, dueDate: raw.dueDate, daysOverdue: Math.max(0, days), balance: round2(bal) });
    }
    for (const k in buckets) buckets[k] = round2(buckets[k]);
    rows.sort((a, b) => b.daysOverdue - a.daysOverdue);
    res.json({ buckets, total: round2(Object.values(buckets).reduce((s, n) => s + n, 0)), rows });
  })
);

export default router;
