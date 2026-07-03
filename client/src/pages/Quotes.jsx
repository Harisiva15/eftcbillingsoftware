import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import { money, fmtDate, StatusBadge } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

export default function Quotes() {
  const [quotes, setQuotes] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api.get("/quotes").then(setQuotes).catch((e) => setError(e.message)); }, []);
  return (
    <>
      <div className="section-head">
        <div className="muted">{quotes.length} quotes</div>
        <Link className="btn btn-primary" to="/quotes/new">{Icon.plus({ size: 16 })} New Quote</Link>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <table>
          <thead><tr><th>Number</th><th>Customer</th><th>Date</th><th>Valid until</th><th className="right">Total</th><th>Status</th></tr></thead>
          <tbody>
            {quotes.map((q) => (
              <tr key={q.id}>
                <td><Link to={`/quotes/${q.id}`}><b>{q.number}</b></Link></td>
                <td>{q.customer?.companyName || q.customer?.name}</td>
                <td>{fmtDate(q.issueDate)}</td>
                <td>{fmtDate(q.validUntil)}</td>
                <td className="right tnum">{money(q.total)}</td>
                <td><StatusBadge status={q.status} /></td>
              </tr>
            ))}
            {quotes.length === 0 && <tr><td colSpan={6} className="empty">No quotes.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
