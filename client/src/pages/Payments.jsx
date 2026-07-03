import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import { money, fmtDate } from "../components/ui.jsx";

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api.get("/payments").then(setPayments).catch((e) => setError(e.message)); }, []);
  const total = payments.reduce((s, p) => s + Number(p.amount), 0);
  return (
    <>
      <div className="section-head">
        <div className="muted">{payments.length} payments</div>
        <span className="pill brand np">Total received: {money(total)}</span>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <table>
          <thead><tr><th>Date</th><th>Invoice</th><th>Customer</th><th>Method</th><th>Reference</th><th className="right">Amount</th></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>{fmtDate(p.date)}</td>
                <td><Link to={`/invoices/${p.invoiceId}`}>{p.invoice?.number}</Link></td>
                <td>{p.invoice?.customer?.name}</td>
                <td className="muted">{p.method.replace("_", " ")}</td>
                <td className="muted">{p.reference || "—"}</td>
                <td className="right tnum"><b>{money(p.amount)}</b></td>
              </tr>
            ))}
            {payments.length === 0 && <tr><td colSpan={6} className="empty">No payments recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
