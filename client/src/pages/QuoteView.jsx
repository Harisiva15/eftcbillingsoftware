import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import { money, fmtDate, StatusBadge } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

export default function QuoteView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [q, setQ] = useState(null);
  const [error, setError] = useState("");
  function load() { api.get(`/quotes/${id}`).then(setQ).catch((e) => setError(e.message)); }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);
  if (error) return <p className="error">{error}</p>;
  if (!q) return <div className="spinner">Loading…</div>;

  const c = q.customer;
  async function act(fn) { try { await fn(); load(); } catch (e) { alert(e.message); } }
  const setStatus = (status) => act(() => api.post(`/quotes/${id}/status`, { status }));
  async function convert() {
    try { const r = await api.post(`/quotes/${id}/convert`); navigate(`/invoices/${r.invoiceId}`); }
    catch (e) { alert(e.message); }
  }

  return (
    <>
      <div className="section-head">
        <div className="row"><Link to="/quotes" className="btn btn-ghost btn-sm">← Quotes</Link><h1>{q.number}</h1><StatusBadge status={q.status} /></div>
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => api.download(`/quotes/${id}/pdf`, `${q.number}.pdf`)}>{Icon.download({ size: 15 })} PDF</button>
          {q.status === "DRAFT" && <button className="btn btn-ghost btn-sm" onClick={() => setStatus("SENT")}>Mark sent</button>}
          {["DRAFT", "SENT"].includes(q.status) && <button className="btn btn-ok btn-sm" onClick={() => setStatus("ACCEPTED")}>Mark accepted</button>}
          {["DRAFT", "SENT"].includes(q.status) && <button className="btn btn-danger btn-sm" onClick={() => setStatus("DECLINED")}>Decline</button>}
          {q.status !== "CONVERTED" && <button className="btn btn-primary btn-sm" onClick={convert}>Convert to invoice →</button>}
        </div>
      </div>

      <div className="card">
        <div className="pad" style={{ borderBottom: "1px solid var(--line)" }}>
          <div className="between">
            <div>
              <div className="eyebrow">Quote for</div>
              <b>{c.companyName || c.name}</b>
              <div className="muted" style={{ fontSize: 13 }}>{c.billingAddress}</div>
              {c.gstin && <div className="muted" style={{ fontSize: 13 }}>GSTIN: {c.gstin}</div>}
            </div>
            <div className="right">
              <div className="muted" style={{ fontSize: 13 }}>Date {fmtDate(q.issueDate)}</div>
              <div className="muted" style={{ fontSize: 13 }}>Valid until {fmtDate(q.validUntil)}</div>
              <div style={{ marginTop: 6 }}><span className="pill brand np">{q.isInterState ? "IGST" : "CGST + SGST"}</span></div>
            </div>
          </div>
        </div>
        <table>
          <thead><tr><th>Description</th><th>HSN/SAC</th><th className="right">Qty</th><th className="right">Rate</th><th className="right">Taxable</th><th className="right">Amount</th></tr></thead>
          <tbody>
            {q.lines.map((l) => (
              <tr key={l.id}><td>{l.description}</td><td className="muted">{l.hsnSac || "—"}</td><td className="right tnum">{Number(l.quantity)}</td><td className="right tnum">{money(l.rate)}</td><td className="right tnum">{money(l.taxable)}</td><td className="right tnum">{money(l.amount)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="pad">
          <div className="totbox">
            <div className="row"><span className="muted">Subtotal</span><span className="tnum">{money(q.subtotal)}</span></div>
            {q.isInterState ? <div className="row"><span className="muted">IGST</span><span className="tnum">{money(q.igst)}</span></div>
              : <><div className="row"><span className="muted">CGST</span><span className="tnum">{money(q.cgst)}</span></div><div className="row"><span className="muted">SGST</span><span className="tnum">{money(q.sgst)}</span></div></>}
            <div className="row grand"><span>Total</span><span className="tnum">{money(q.total)}</span></div>
          </div>
        </div>
      </div>
    </>
  );
}
