import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import { money, fmtDate } from "../components/ui.jsx";

const TABS = [["gst", "GST summary"], ["sales", "Sales by customer"], ["aging", "Receivables aging"]];
function fyStart() {
  const d = new Date();
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; // FY starts Apr
  return `${y}-04-01`;
}
const todayIso = () => new Date().toISOString().slice(0, 10);

function downloadCsv(name, headers, rows) {
  const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

export default function Reports() {
  const [tab, setTab] = useState("gst");
  const [from, setFrom] = useState(fyStart());
  const [to, setTo] = useState(todayIso());
  const qs = `?from=${from}&to=${to}`;

  return (
    <>
      <div className="section-head">
        <div className="row wrap" style={{ gap: 6 }}>
          {TABS.map(([k, l]) => <button key={k} className={`btn btn-sm ${tab === k ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        {tab !== "aging" && (
          <div className="row">
            <input type="date" className="inp" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: 150 }} />
            <span className="muted">to</span>
            <input type="date" className="inp" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: 150 }} />
          </div>
        )}
      </div>
      {tab === "gst" && <GstSummary qs={qs} from={from} to={to} />}
      {tab === "sales" && <Sales qs={qs} />}
      {tab === "aging" && <Aging />}
    </>
  );
}

function GstSummary({ qs, from, to }) {
  const [d, setD] = useState(null);
  useEffect(() => { api.get(`/reports/gst-summary${qs}`).then(setD).catch(() => {}); }, [qs]);
  if (!d) return <div className="spinner">Loading…</div>;
  const cards = [["Taxable value", d.taxable], ["CGST", d.cgst], ["SGST", d.sgst], ["IGST", d.igst], ["Total tax", d.totalTax], ["Invoice value", d.total]];
  return (
    <>
      <div className="stats" style={{ marginBottom: 16, gridTemplateColumns: "repeat(3,1fr)" }}>
        {cards.map(([l, v]) => <div className="card stat" key={l}><div className="v" style={{ fontSize: "1.3rem" }}>{money(v)}</div><div className="l">{l}</div></div>)}
      </div>
      <div className="card pad">
        <div className="between">
          <div className="muted">{d.invoiceCount} invoices · {d.intraCount} intra-state · {d.interCount} inter-state · {fmtDate(from)}–{fmtDate(to)}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => downloadCsv(`gst-summary-${from}_${to}.csv`, ["Metric", "Amount"], [["Taxable", d.taxable], ["CGST", d.cgst], ["SGST", d.sgst], ["IGST", d.igst], ["Total tax", d.totalTax], ["Invoice value", d.total]])}>Export CSV</button>
        </div>
      </div>
    </>
  );
}

function Sales({ qs }) {
  const [d, setD] = useState(null);
  useEffect(() => { api.get(`/reports/sales${qs}`).then(setD).catch(() => {}); }, [qs]);
  if (!d) return <div className="spinner">Loading…</div>;
  return (
    <div className="card">
      <div className="section-head pad" style={{ marginBottom: 0 }}>
        <div className="h2">Sales by customer</div>
        <button className="btn btn-ghost btn-sm" onClick={() => downloadCsv("sales.csv", ["Customer", "Invoices", "Total", "Paid", "Balance"], d.rows.map((r) => [r.customer, r.count, r.total, r.paid, r.balance]))}>Export CSV</button>
      </div>
      <table>
        <thead><tr><th>Customer</th><th className="right">Invoices</th><th className="right">Total</th><th className="right">Paid</th><th className="right">Balance</th></tr></thead>
        <tbody>
          {d.rows.map((r, i) => <tr key={i}><td><b>{r.customer}</b></td><td className="right tnum">{r.count}</td><td className="right tnum">{money(r.total)}</td><td className="right tnum">{money(r.paid)}</td><td className="right tnum">{money(r.balance)}</td></tr>)}
          {d.rows.length === 0 && <tr><td colSpan={5} className="empty">No sales in range.</td></tr>}
          {d.rows.length > 0 && <tr style={{ fontWeight: 700 }}><td>Total</td><td></td><td className="right tnum">{money(d.grandTotal)}</td><td className="right tnum">{money(d.grandPaid)}</td><td className="right tnum">{money(d.grandBalance)}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Aging() {
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/reports/aging").then(setD).catch(() => {}); }, []);
  if (!d) return <div className="spinner">Loading…</div>;
  const b = d.buckets;
  const cards = [["Not due", b.current], ["1–30 days", b.d30], ["31–60 days", b.d60], ["61–90 days", b.d90], ["90+ days", b.older]];
  return (
    <>
      <div className="stats" style={{ marginBottom: 16, gridTemplateColumns: "repeat(5,1fr)" }}>
        {cards.map(([l, v]) => <div className="card stat" key={l}><div className="v" style={{ fontSize: "1.15rem" }}>{money(v)}</div><div className="l">{l}</div></div>)}
      </div>
      <div className="card">
        <div className="section-head pad" style={{ marginBottom: 0 }}>
          <div className="h2">Outstanding invoices · {money(d.total)}</div>
          <button className="btn btn-ghost btn-sm" onClick={() => downloadCsv("aging.csv", ["Invoice", "Customer", "Due", "Days overdue", "Balance"], d.rows.map((r) => [r.number, r.customer, r.dueDate ? fmtDate(r.dueDate) : "", r.daysOverdue, r.balance]))}>Export CSV</button>
        </div>
        <table>
          <thead><tr><th>Invoice</th><th>Customer</th><th>Due</th><th className="right">Days overdue</th><th className="right">Balance</th></tr></thead>
          <tbody>
            {d.rows.map((r, i) => <tr key={i}><td>{r.number}</td><td>{r.customer}</td><td>{fmtDate(r.dueDate)}</td><td className="right tnum">{r.daysOverdue || "—"}</td><td className="right tnum">{money(r.balance)}</td></tr>)}
            {d.rows.length === 0 && <tr><td colSpan={5} className="empty">Nothing outstanding. 🎉</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
