import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import { money, fmtDate, StatusBadge, Modal, todayIso } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

export default function InvoiceView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [inv, setInv] = useState(null);
  const [error, setError] = useState("");
  const [showPay, setShowPay] = useState(false);

  function load() { api.get(`/invoices/${id}`).then(setInv).catch((e) => setError(e.message)); }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);
  if (error) return <p className="error">{error}</p>;
  if (!inv) return <div className="spinner">Loading…</div>;

  const c = inv.customer;
  async function act(fn) { try { await fn(); load(); } catch (e) { alert(e.message); } }
  const send = () => act(() => api.post(`/invoices/${id}/send`));
  const cancel = () => confirm("Cancel this invoice?") && act(() => api.post(`/invoices/${id}/cancel`));
  const delPayment = (pid) => act(() => api.del(`/payments/${pid}`));

  return (
    <>
      <div className="section-head">
        <div className="row">
          <Link to="/invoices" className="btn btn-ghost btn-sm">← Invoices</Link>
          <h1>{inv.number}</h1>
          <StatusBadge status={inv.status} />
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {inv.status === "DRAFT" && <Link className="btn btn-ghost btn-sm" to={`/invoices/${id}/edit`}>Edit</Link>}
          {inv.status === "DRAFT" && <button className="btn btn-ghost btn-sm" onClick={send}>Mark sent</button>}
          <button className="btn btn-ghost btn-sm" onClick={() => api.download(`/invoices/${id}/pdf`, `${inv.number}.pdf`)}>{Icon.download({ size: 15 })} PDF</button>
          {!["PAID", "CANCELLED"].includes(inv.status) && <button className="btn btn-primary btn-sm" onClick={() => setShowPay(true)}>{Icon.cash({ size: 15 })} Record payment</button>}
          {inv.status !== "CANCELLED" && <button className="btn btn-danger btn-sm" onClick={cancel}>Cancel</button>}
        </div>
      </div>

      <div className="cols-3">
        <div className="card">
          <div className="pad" style={{ borderBottom: "1px solid var(--line)" }}>
            <div className="between">
              <div>
                <div className="eyebrow">Bill to</div>
                <b>{c.companyName || c.name}</b>
                {c.companyName && <div className="muted">{c.name}</div>}
                <div className="muted" style={{ fontSize: 13 }}>{c.billingAddress}</div>
                {c.gstin && <div className="muted" style={{ fontSize: 13 }}>GSTIN: {c.gstin}</div>}
              </div>
              <div className="right">
                <div className="muted" style={{ fontSize: 13 }}>Issued {fmtDate(inv.issueDate)}</div>
                <div className="muted" style={{ fontSize: 13 }}>Due {fmtDate(inv.dueDate)}</div>
                <div style={{ marginTop: 6 }}><span className="pill brand np">{inv.isInterState ? "IGST" : "CGST + SGST"}</span></div>
              </div>
            </div>
          </div>
          <table>
            <thead><tr><th>Description</th><th>HSN/SAC</th><th className="right">Qty</th><th className="right">Rate</th><th className="right">Taxable</th><th className="right">Amount</th></tr></thead>
            <tbody>
              {inv.lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.description}</td>
                  <td className="muted">{l.hsnSac || "—"}</td>
                  <td className="right tnum">{Number(l.quantity)}</td>
                  <td className="right tnum">{money(l.rate)}</td>
                  <td className="right tnum">{money(l.taxable)}</td>
                  <td className="right tnum">{money(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pad">
            <div className="totbox">
              <div className="row"><span className="muted">Subtotal</span><span className="tnum">{money(inv.subtotal)}</span></div>
              {Number(inv.discount) > 0 && <div className="row"><span className="muted">Discount</span><span className="tnum">-{money(inv.discount)}</span></div>}
              {inv.isInterState ? <div className="row"><span className="muted">IGST</span><span className="tnum">{money(inv.igst)}</span></div>
                : <><div className="row"><span className="muted">CGST</span><span className="tnum">{money(inv.cgst)}</span></div><div className="row"><span className="muted">SGST</span><span className="tnum">{money(inv.sgst)}</span></div></>}
              <div className="row grand"><span>Total</span><span className="tnum">{money(inv.total)}</span></div>
              <div className="row"><span className="muted">Paid</span><span className="tnum">{money(inv.amountPaid)}</span></div>
              <div className="row" style={{ fontWeight: 700 }}><span>Balance</span><span className="tnum">{money(inv.balance)}</span></div>
            </div>
          </div>
        </div>

        <div className="card pad" style={{ alignSelf: "start" }}>
          <div className="h2" style={{ marginBottom: 10 }}>Payments</div>
          {inv.payments.length === 0 && <p className="muted">No payments recorded.</p>}
          {inv.payments.map((p) => (
            <div className="between" key={p.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <div>
                <b>{money(p.amount)}</b>
                <div className="muted" style={{ fontSize: 12 }}>{fmtDate(p.date)} · {p.method.replace("_", " ")}{p.reference ? ` · ${p.reference}` : ""}</div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => delPayment(p.id)}>✕</button>
            </div>
          ))}
          {inv.notes && <><div className="eyebrow" style={{ marginTop: 14 }}>Notes</div><p className="muted" style={{ fontSize: 13 }}>{inv.notes}</p></>}
        </div>
      </div>

      {showPay && <RecordPayment invoice={inv} onClose={() => setShowPay(false)} onSaved={() => { setShowPay(false); load(); }} />}
    </>
  );
}

function RecordPayment({ invoice, onClose, onSaved }) {
  const [form, setForm] = useState({ amount: invoice.balance, date: todayIso(), method: "BANK_TRANSFER", reference: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function save() {
    setBusy(true); setError("");
    try { await api.post("/payments", { invoiceId: invoice.id, amount: Number(form.amount), date: form.date, method: form.method, reference: form.reference }); onSaved(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={`Record payment · ${invoice.number}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy || !form.amount}>{busy ? "Saving…" : "Record"}</button></>}>
      <div className="two">
        <div className="field"><label>Amount (₹)</label><input type="number" value={form.amount} onChange={set("amount")} /></div>
        <div className="field"><label>Date</label><input type="date" value={form.date} onChange={set("date")} /></div>
      </div>
      <div className="two">
        <div className="field"><label>Method</label>
          <select value={form.method} onChange={set("method")}>{["BANK_TRANSFER", "UPI", "CASH", "CARD", "CHEQUE", "OTHER"].map((m) => <option key={m} value={m}>{m.replace("_", " ")}</option>)}</select>
        </div>
        <div className="field"><label>Reference</label><input value={form.reference} onChange={set("reference")} placeholder="UTR / txn id" /></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>Balance due: {money(invoice.balance)}</p>
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
