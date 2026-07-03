import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding EFTC Billing...");
  const passwordHash = await bcrypt.hash("password123", 10);

  await prisma.user.upsert({
    where: { email: "admin@eftcmep.com" },
    update: {},
    create: { email: "admin@eftcmep.com", passwordHash, name: "EFTC Admin", role: "ADMIN" },
  });

  // Company settings — EFTC Pvt. Ltd. (Eco Friendly Technical Contracting), Chennai, Tamil Nadu (GST 33)
  const existing = await prisma.companySettings.findFirst();
  const settings = {
    name: "EFTC",
    legalName: "Eco Friendly Technical Contracting Pvt. Ltd.",
    email: "info@eftcmep.com",
    phone: "+91 99525 37911",
    addressLine1: "#44 Block C, Valluvar Nagar",
    addressLine2: "Sithalapakkam",
    city: "Chennai",
    state: "Tamil Nadu",
    stateCode: "33",
    pincode: "600126",
    invoicePrefix: "EFTC/INV",
    quotePrefix: "EFTC/QT",
    defaultNotes: "MEP — Mechanical | Electrical | Plumbing | Fire Fighting | ELV System",
    defaultTerms: "Payment due within 15 days. Goods/services once rendered are non-refundable. Subject to Chennai jurisdiction.",
  };
  if (existing) await prisma.companySettings.update({ where: { id: existing.id }, data: settings });
  else await prisma.companySettings.create({ data: settings });

  // Service catalogue (MEP works — SAC 9954, 18% GST)
  const products = [
    { name: "Electrical Works", type: "SERVICE", hsnSac: "995461", unit: "Job", rate: 250000, taxRate: 18, description: "Electrical installation & wiring" },
    { name: "Plumbing Works", type: "SERVICE", hsnSac: "995463", unit: "Job", rate: 180000, taxRate: 18, description: "Plumbing & sanitary installation" },
    { name: "HVAC / Mechanical Works", type: "SERVICE", hsnSac: "995468", unit: "Job", rate: 320000, taxRate: 18, description: "HVAC and mechanical systems" },
    { name: "Fire Fighting System", type: "SERVICE", hsnSac: "995469", unit: "Job", rate: 275000, taxRate: 18, description: "Fire detection & suppression" },
    { name: "ELV System", type: "SERVICE", hsnSac: "995461", unit: "Job", rate: 150000, taxRate: 18, description: "Extra-low-voltage systems (CCTV, access, BMS)" },
    { name: "AMC - Monthly Maintenance", type: "SERVICE", hsnSac: "998719", unit: "Month", rate: 40000, taxRate: 18, description: "Annual maintenance contract" },
  ];
  for (const p of products) {
    const found = await prisma.product.findFirst({ where: { name: p.name } });
    if (!found) await prisma.product.create({ data: p });
  }

  // Demo customers — one intra-state (TN) and one inter-state (KA) to show GST split
  const c1 = await prisma.customer.findFirst({ where: { name: "Prestige Estates" } });
  if (!c1) {
    await prisma.customer.create({
      data: {
        name: "Prestige Estates", companyName: "Prestige Group", email: "projects@prestige.example",
        phone: "+91 98400 11223", gstin: "33AAECP1234F1Z5", placeOfSupply: "Tamil Nadu", stateCode: "33",
        billingAddress: "Anna Salai, Chennai, Tamil Nadu 600002",
      },
    });
  }
  const c2 = await prisma.customer.findFirst({ where: { name: "Brigade Enterprises" } });
  if (!c2) {
    await prisma.customer.create({
      data: {
        name: "Brigade Enterprises", companyName: "Brigade Group", email: "mep@brigade.example",
        phone: "+91 80500 33445", gstin: "29AAACB5678K1Z2", placeOfSupply: "Karnataka", stateCode: "29",
        billingAddress: "Whitefield, Bengaluru, Karnataka 560066",
      },
    });
  }

  console.log("\nSeed complete. Login: admin@eftcmep.com / password123\n");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
