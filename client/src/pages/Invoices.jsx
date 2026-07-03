import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import { money, fmtDate, StatusBadge } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

const FILTERS = ["", "DRAFT", "SENT", "PARTIAL", "PAID", "OVERDUE"];

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function load() {
    api.get(`/invoices${status ? `?status=${status}` : ""}`).then(setInvoices).catch((e) => setError(e.message));
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [status]);

  return (
    <>
      <div className="section-head">
        <div className="row wrap" style={{ gap: 6 }}>
          {FILTERS.map((f) => (
            <button key={f} className={`btn btn-sm ${status === f ? "btn-primary" : "btn-ghost"}`} onClick={() => setStatus(f)}>{f || "All"}</button>
          ))}
        </div>
        <Link className="btn btn-primary" to="/invoices/new">{Icon.plus({ size: 16 })} New Invoice</Link>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <table>
          <thead><tr><th>Number</th><th>Customer</th><th>Date</th><th>Due</th><th className="right">Total</th><th className="right">Balance</th><th>Status</th></tr></thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td><Link to={`/invoices/${i.id}`}><b>{i.number}</b></Link></td>
                <td>{i.customer?.companyName || i.customer?.name}</td>
                <td>{fmtDate(i.issueDate)}</td>
                <td>{fmtDate(i.dueDate)}</td>
                <td className="right tnum">{money(i.total)}</td>
                <td className="right tnum">{money(i.balance)}</td>
                <td><StatusBadge status={i.status} /></td>
              </tr>
            ))}
            {invoices.length === 0 && <tr><td colSpan={7} className="empty">No invoices.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
