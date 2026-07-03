import { prisma } from "./prisma.js";

// Returns the single company-settings row, creating a default if none exists.
export async function getSettings() {
  let s = await prisma.companySettings.findFirst();
  if (!s) s = await prisma.companySettings.create({ data: {} });
  return s;
}

// Generates the next document number and increments the sequence atomically.
export async function nextNumber(kind) {
  const s = await getSettings();
  const seqField = kind === "invoice" ? "invoiceSeq" : "quoteSeq";
  const prefix = kind === "invoice" ? s.invoicePrefix : s.quotePrefix;
  const next = (s[seqField] || 0) + 1;
  await prisma.companySettings.update({ where: { id: s.id }, data: { [seqField]: next } });
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(next).padStart(4, "0")}`;
}

// Decide intra vs inter-state GST from seller state code vs customer place-of-supply code.
export function isInterState(sellerStateCode, customerStateCode) {
  if (!sellerStateCode || !customerStateCode) return false;
  return String(sellerStateCode).trim() !== String(customerStateCode).trim();
}
