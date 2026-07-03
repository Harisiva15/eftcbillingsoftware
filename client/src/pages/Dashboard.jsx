import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import { money, fmtDate, StatusBadge } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

const CARDS = [
  ["outstanding", "Outstanding", "cash", "var(--amber-soft)", "var(--amber)"],
  ["overdueAmt", "Overdue", "doc", "var(--red-soft)", "var(--red)"],
  ["billedThisMonth", "Billed this month", "chart", "var(--brand-soft)", "var(--brand)"],
  ["collectedThisMonth", "Collected this month", "cash", "var(--green-soft)", "var(--green)"],
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.get("/dashboard").then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="error">{error}</p>;
  if (!data) return <div className="spinner">Loading…</div>;

  return (
    <>
      <div className="section-head">
        <div className="muted">{data.stats.invoiceCount} invoices · {data.stats.customerCount} customers · {data.stats.draftCount} drafts</div>
        <Link className="btn btn-primary" to="/invoices/new">{Icon.plus({ size: 16 })} New Invoice</Link>
      </div>

      <div className="stats" style={{ marginBottom: 18 }}>
        {CARDS.map(([k, label, ic, bg, col]) => (
          <div className="card stat" key={k}>
            <div className="ic" style={{ background: bg, color: col }}>{Icon[ic]({ size: 20 })}</div>
            <div className="v">{money(data.stats[k])}</div>
            <div className="l">{label}{k === "overdueAmt" && data.stats.overdueCount > 0 ? ` · ${data.stats.overdueCount} inv` : ""}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="section-head pad" style={{ marginBottom: 0, borderBottom: "1px solid var(--line)" }}>
          <div className="h2">Recent invoices</div>
          <Link className="btn btn-ghost btn-sm" to="/invoices">View all</Link>
        </div>
        <table>
          <thead><tr><th>Number</th><th>Customer</th><th>Date</th><th className="right">Total</th><th className="right">Balance</th><th>Status</th></tr></thead>
          <tbody>
            {data.recent.map((i) => (
              <tr key={i.id}>
                <td><Link to={`/invoices/${i.id}`}>{i.number}</Link></td>
                <td>{i.customer?.companyName || i.customer?.name}</td>
                <td>{fmtDate(i.issueDate)}</td>
                <td className="right tnum">{money(i.total)}</td>
                <td className="right tnum">{money(i.balance)}</td>
                <td><StatusBadge status={i.status} /></td>
              </tr>
            ))}
            {data.recent.length === 0 && <tr><td colSpan={6} className="empty">No invoices yet. Create your first one.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
