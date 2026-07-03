// GST computation helpers.
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const sum = (arr) => round2(arr.reduce((s, n) => s + Number(n || 0), 0));

// Compute a single line's taxable value and GST split.
export function computeLine(line, isInterState) {
  const quantity = Number(line.quantity || 1);
  const rate = Number(line.rate || 0);
  const taxRate = Number(line.taxRate || 0);
  const taxable = round2(quantity * rate);
  const tax = round2((taxable * taxRate) / 100);
  let cgst = 0, sgst = 0, igst = 0;
  if (isInterState) {
    igst = tax;
  } else {
    cgst = round2(tax / 2);
    sgst = round2(tax - cgst);
  }
  const amount = round2(taxable + cgst + sgst + igst);
  return {
    description: line.description || "",
    hsnSac: line.hsnSac || null,
    quantity, rate, taxRate, taxable, cgst, sgst, igst, amount,
  };
}

// Compute document totals from computed lines + optional invoice-level discount.
export function computeTotals(lines, discount = 0) {
  const subtotal = sum(lines.map((l) => l.taxable));
  const cgst = sum(lines.map((l) => l.cgst));
  const sgst = sum(lines.map((l) => l.sgst));
  const igst = sum(lines.map((l) => l.igst));
  const total = round2(subtotal + cgst + sgst + igst - Number(discount || 0));
  return { subtotal, discount: round2(discount), cgst, sgst, igst, total };
}

// Compute lines + totals together for a document.
export function computeDocument({ lines = [], isInterState = false, discount = 0 }) {
  const computed = lines.filter((l) => l.description || l.rate).map((l) => computeLine(l, isInterState));
  const totals = computeTotals(computed, discount);
  return { lines: computed, totals };
}
