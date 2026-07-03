import PDFDocument from "pdfkit";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.resolve(__dirname, "../../assets/fonts");
const REG = path.join(FONT_DIR, "Body-Regular.ttf");
const BOLD = path.join(FONT_DIR, "Body-Bold.ttf");
const HAS_FONTS = fs.existsSync(REG) && fs.existsSync(BOLD);
const REG_BUF = HAS_FONTS ? fs.readFileSync(REG) : null;
const BOLD_BUF = HAS_FONTS ? fs.readFileSync(BOLD) : null;

const money = (n) => (HAS_FONTS ? "₹" : "Rs. ") + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n) => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-");

// Indian-format amount in words
function amountInWords(amount) {
  const n = Math.round(Number(amount) || 0);
  if (n === 0) return "Zero Rupees Only";
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? " " + a[x % 10] : ""));
  const three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " + two(x % 100) : "") : two(x));
  let words = "";
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  if (crore) words += three(crore) + " Crore ";
  if (lakh) words += three(lakh) + " Lakh ";
  if (thousand) words += three(thousand) + " Thousand ";
  if (rest) words += three(rest);
  return words.trim() + " Rupees Only";
}

export function streamDocumentPdf(res, { doc, settings, customer, kind = "invoice" }) {
  const title = kind === "quote" ? "QUOTATION" : "TAX INVOICE";
  const pdf = new PDFDocument({ size: "A4", margin: 42 });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${String(doc.number).replace(/\//g, "-")}.pdf"`);
  pdf.pipe(res);

  const F = HAS_FONTS ? "N" : "Helvetica";
  const FB = HAS_FONTS ? "NB" : "Helvetica-Bold";
  if (HAS_FONTS) { pdf.registerFont("N", REG_BUF); pdf.registerFont("NB", BOLD_BUF); }

  const left = 42, right = 553, inter = doc.isInterState;

  // Logo (embedded data URL) or name
  let headerLeft = left;
  try {
    if (settings.logoUrl && settings.logoUrl.startsWith("data:image")) {
      const buf = Buffer.from(settings.logoUrl.split(",")[1], "base64");
      pdf.image(buf, left, 40, { height: 46 });
      headerLeft = left + 130;
    }
  } catch { /* ignore bad image */ }

  pdf.fillColor("#0f766e").font(FB).fontSize(20).text(settings.name || "EFTC", headerLeft, 42);
  pdf.fillColor("#111").font(F).fontSize(9);
  const sellerLines = [
    settings.legalName, settings.addressLine1, settings.addressLine2,
    [settings.city, settings.state, settings.pincode].filter(Boolean).join(", "),
    settings.gstin ? `GSTIN: ${settings.gstin}` : null,
    [settings.email, settings.phone].filter(Boolean).join("  |  ") || null,
  ].filter(Boolean);
  let y = 66;
  sellerLines.forEach((l) => { pdf.text(l, headerLeft, y); y += 12; });

  pdf.fillColor("#0f766e").font(FB).fontSize(16).text(title, 340, 42, { width: right - 340, align: "right" });
  pdf.fillColor("#111").font(F).fontSize(9);
  pdf.text(`No: ${doc.number}`, 340, 66, { width: right - 340, align: "right" });
  pdf.text(`Date: ${fmtDate(doc.issueDate)}`, 340, 78, { width: right - 340, align: "right" });
  if (kind === "invoice" && doc.dueDate) pdf.text(`Due: ${fmtDate(doc.dueDate)}`, 340, 90, { width: right - 340, align: "right" });
  if (kind === "quote" && doc.validUntil) pdf.text(`Valid until: ${fmtDate(doc.validUntil)}`, 340, 90, { width: right - 340, align: "right" });

  y = Math.max(y, 110) + 8;
  pdf.font(FB).fontSize(10).fillColor("#0f766e").text("Bill To", left, y);
  pdf.fillColor("#111").font(F).fontSize(9);
  y += 14;
  [customer.companyName || customer.name, customer.companyName ? customer.name : null, customer.billingAddress, customer.gstin ? `GSTIN: ${customer.gstin}` : null, customer.placeOfSupply ? `Place of supply: ${customer.placeOfSupply}` : null]
    .filter(Boolean).forEach((l) => { pdf.text(l, left, y, { width: 320 }); y += 12; });

  // Line-item table
  let ty = y + 12;
  const cols = inter
    ? [{ t: "#", x: left, w: 18, a: "left" }, { t: "Description", x: 60, w: 188, a: "left" }, { t: "HSN", x: 248, w: 42, a: "left" }, { t: "Qty", x: 290, w: 32, a: "right" }, { t: "Rate", x: 322, w: 58, a: "right" }, { t: "Taxable", x: 380, w: 62, a: "right" }, { t: "IGST", x: 442, w: 54, a: "right" }, { t: "Amount", x: 496, w: 57, a: "right" }]
    : [{ t: "#", x: left, w: 18, a: "left" }, { t: "Description", x: 60, w: 168, a: "left" }, { t: "HSN", x: 228, w: 40, a: "left" }, { t: "Qty", x: 268, w: 30, a: "right" }, { t: "Rate", x: 298, w: 52, a: "right" }, { t: "Taxable", x: 350, w: 56, a: "right" }, { t: "CGST", x: 406, w: 46, a: "right" }, { t: "SGST", x: 452, w: 46, a: "right" }, { t: "Amount", x: 498, w: 55, a: "right" }];

  pdf.rect(left, ty, right - left, 18).fill("#e2f4f1");
  pdf.fillColor("#0f766e").font(FB).fontSize(8);
  cols.forEach((c) => pdf.text(c.t, c.x + 2, ty + 5, { width: c.w - 4, align: c.a }));
  ty += 18;
  pdf.font(F).fillColor("#111").fontSize(8);
  (doc.lines || []).forEach((ln, i) => {
    const cells = inter
      ? [String(i + 1), ln.description, ln.hsnSac || "", String(Number(ln.quantity)), num(ln.rate), num(ln.taxable), num(ln.igst), num(ln.amount)]
      : [String(i + 1), ln.description, ln.hsnSac || "", String(Number(ln.quantity)), num(ln.rate), num(ln.taxable), num(ln.cgst), num(ln.sgst), num(ln.amount)];
    const h = Math.max(14, pdf.heightOfString(ln.description, { width: cols[1].w - 4 }) + 6);
    cols.forEach((c, ci) => pdf.text(cells[ci], c.x + 2, ty + 3, { width: c.w - 4, align: c.a }));
    ty += h;
    pdf.moveTo(left, ty).lineTo(right, ty).strokeColor("#eee").stroke();
  });

  // Totals
  const tx = 360;
  ty += 8;
  const row = (label, val, bold) => {
    pdf.font(bold ? FB : F).fillColor(bold ? "#0f766e" : "#111").fontSize(bold ? 11 : 9);
    pdf.text(label, tx, ty, { width: 108, align: "right" });
    pdf.text(money(val), tx + 113, ty, { width: right - tx - 113, align: "right" });
    ty += bold ? 18 : 14;
  };
  row("Subtotal", doc.subtotal);
  if (Number(doc.discount)) row("Discount", -Number(doc.discount));
  if (inter) row("IGST", doc.igst);
  else { row("CGST", doc.cgst); row("SGST", doc.sgst); }
  pdf.moveTo(tx, ty + 2).lineTo(right, ty + 2).strokeColor("#0f766e").stroke();
  ty += 6;
  row("Total", doc.total, true);

  // Amount in words
  pdf.font(F).fillColor("#444").fontSize(8).text(`Amount in words: ${amountInWords(doc.total)}`, left, ty - 34, { width: 300 });

  // Bank + notes + terms
  let by = ty + 16;
  if (settings.bankName || settings.bankAccount) {
    pdf.font(FB).fontSize(9).fillColor("#0f766e").text("Bank details", left, by);
    pdf.font(F).fillColor("#111").fontSize(8);
    by += 12;
    [settings.bankName && `Bank: ${settings.bankName}`, settings.bankAccount && `A/C: ${settings.bankAccount}`, settings.bankIfsc && `IFSC: ${settings.bankIfsc}`]
      .filter(Boolean).forEach((l) => { pdf.text(l, left, by); by += 11; });
  }
  const notes = doc.notes || settings.defaultNotes;
  if (notes) { pdf.font(FB).fontSize(9).fillColor("#0f766e").text("Notes", left, by + 6); pdf.font(F).fillColor("#111").fontSize(8).text(notes, left, by + 18, { width: 320 }); }
  const terms = doc.terms || settings.defaultTerms;
  if (terms) pdf.font(HAS_FONTS ? F : "Helvetica-Oblique").fillColor("#777").fontSize(7).text(terms, left, 792, { width: right - left, align: "center" });

  pdf.end();
}
