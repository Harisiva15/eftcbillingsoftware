import { prisma } from "./prisma.js";
import { round2 } from "./gst.js";

// Recompute amountPaid + status from recorded payments.
export async function recalcInvoice(invoiceId) {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { payments: true } });
  if (!inv) return;
  const paid = round2(inv.payments.reduce((s, p) => s + Number(p.amount), 0));
  let status = inv.status;
  if (status !== "CANCELLED" && status !== "DRAFT") {
    const total = Number(inv.total);
    if (total > 0 && paid >= total) status = "PAID";
    else if (paid > 0) status = "PARTIAL";
    else status = "SENT";
  }
  return prisma.invoice.update({ where: { id: invoiceId }, data: { amountPaid: paid, status } });
}

// Tag SENT/PARTIAL invoices past their due date as OVERDUE (read-time only).
export function withOverdue(inv) {
  if (!inv) return inv;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (["SENT", "PARTIAL"].includes(inv.status) && inv.dueDate && new Date(inv.dueDate) < today) {
    return { ...inv, status: "OVERDUE" };
  }
  return inv;
}

export const balanceOf = (inv) => round2(Number(inv.total) - Number(inv.amountPaid));
