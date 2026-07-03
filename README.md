# EFTC Billing & Invoicing

GST billing & invoicing for **EFTC Pvt. Ltd.** (Eco Friendly Technical Contracting — MEP contractor, Chennai).

**Stack:** React (Vite) · Node/Express · PostgreSQL · Prisma · JWT

## Features
- **GST invoicing** — line items, automatic CGST+SGST (intra-state) vs IGST (inter-state), HSN/SAC, PDF (with logo + amount-in-words)
- **Payments** — record against invoices; auto status Draft → Sent → Partial → Paid → Overdue
- **Quotes** — create estimates, convert to invoices, PDF
- **Recurring** — auto-generate invoices on a schedule (weekly→yearly), "run due"
- **Customers & Products** — catalogue with GSTIN, place-of-supply, HSN/SAC, per-item GST %
- **Reports** — GST summary (for filing), sales by customer, receivables aging, CSV export
- **Settings** — company/GSTIN/bank details, logo upload, invoice/quote number prefixes

## Structure
```
eftc-billing/
├── server/   # Express + Prisma API (routes per module, GST math in lib/gst.js, PDF in lib/pdf.js)
└── client/   # React (Vite) SPA
```

## Local setup
```bash
npm run install:all
# edit server/.env -> DATABASE_URL, JWT_SECRET
npm run db:setup        # migrate + seed (creates admin + EFTC company profile + catalogue)
npm run dev             # server :4100, client :5174
```

Login: **admin@eftcmep.com / password123** (change after first login).

## Deploy (Render + Neon)
1. Push to GitHub.
2. Render → New + → Blueprint → pick this repo (reads `render.yaml`).
3. Set `DATABASE_URL` to your Neon connection string (direct, `?sslmode=require`).
4. First deploy runs `prisma migrate deploy`; run the seed once from the Render shell:
   `npm --prefix server run db:seed`
5. Open the URL and sign in. HTTPS is automatic.

## Notes
- Invoice/quote numbers: `EFTC/INV-2026-0001`, prefixes editable in Settings.
- GST: seller state code (Settings) vs customer state code decides intra/inter-state.
