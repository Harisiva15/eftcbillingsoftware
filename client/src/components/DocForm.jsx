import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import { money, todayIso } from "./ui.jsx";
import { Icon } from "./Icons.jsx";

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const emptyLine = () => ({ description: "", hsnSac: "", quantity: 1, rate: 0, taxRate: 18 });

function calcLine(l, inter) {
  const taxable = round2((+l.quantity || 0) * (+l.rate || 0));
  const tax = round2((taxable * (+l.taxRate || 0)) / 100);
  const cgst = inter ? 0 : round2(tax / 2);
  const sgst = inter ? 0 : round2(tax - cgst);
  const igst = inter ? tax : 0;
  return { taxable, cgst, sgst, igst, amount: round2(taxable + cgst + sgst + igst) };
}

export default function DocForm({ kind, initial, onSave, saving }) {
  const isInvoice = kind === "invoice";
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");

  const [customerId, setCustomerId] = useState(initial?.customerId || "");
  const [issueDate, setIssueDate] = useState(initial?.issueDate?.slice(0, 10) || todayIso());
  const [secondDate, setSecondDate] = useState((initial?.dueDate || initial?.validUntil)?.slice(0, 10) || "");
  const [discount, setDiscount] = useState(initial?.discount || 0);
  const [notes, setNotes] = useState(initial?.notes || "");
  const [terms, setTerms] = useState(initial?.terms || "");
  const [lines, setLines] = useState(initial?.lines?.length ? initial.lines.map((l) => ({ description: l.description, hsnSac: l.hsnSac || "", quantity: Number(l.quantity), rate: Number(l.rate), taxRate: Number(l.taxRate) })) : [emptyLine()]);

  useEffect(() => {
    api.get("/customers").then(setCustomers).catch(() => {});
    api.get("/products").then((p) => setProducts(p.filter((x) => x.isActive))).catch(() => {});
    api.get("/settings").then(setSettings).catch(() => {});
  }, []);

  const customer = customers.find((c) => c.id === customerId);
  const inter = useMemo(() => {
    if (!settings || !customer) return false;
    return settings.stateCode && customer.stateCode && String(settings.stateCode) !== String(customer.stateCode);
  }, [settings, customer]);

  const computed = lines.map((l) => ({ ...l, ...calcLine(l, inter) }));
  const subtotal = round2(computed.reduce((s, l) => s + l.taxable, 0));
  const cgst = round2(computed.reduce((s, l) => s + l.cgst, 0));
  const sgst = round2(computed.reduce((s, l) => s + l.sgst, 0));
  const igst = round2(computed.reduce((s, l) => s + l.igst, 0));
  const total = round2(subtotal + cgst + sgst + igst - (+discount || 0));

  const setLine = (i, k, v) => setLines(lines.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)));
  const pickProduct = (i, pid) => {
    const p = products.find((x) => x.id === pid);
    if (!p) return;
    setLines(lines.map((l, idx) => (idx === i ? { ...l, description: p.name, hsnSac: p.hsnSac || "", rate: Number(p.rate), taxRate: Number(p.taxRate) } : l)));
  };
  const addRow = () => setLines([...lines, emptyLine()]);
  const removeRow = (i) => setLines(lines.length > 1 ? lines.filter((_, idx) => idx !== i) : [emptyLine()]);

  function payload() {
    return {
      customerId, issueDate,
      [isInvoice ? "dueDate" : "validUntil"]: secondDate || null,
      discount: Number(discount) || 0, notes, terms,
      lines: lines.filter((l) => l.description).map((l) => ({ description: l.description, hsnSac: l.hsnSac || null, quantity: Number(l.quantity) || 0, rate: Number(l.rate) || 0, taxRate: Number(l.taxRate) || 0 })),
    };
  }
  function save(status) {
    setError("");
    if (!customerId) return setError("Select a customer");
    if (!payload().lines.length) return setError("Add at least one line item");
    onSave(payload(), status);
  }

  return (
    <>
      <div className="section-head">
        <div className="row">
          <Link to={isInvoice ? "/invoices" : "/quotes"} className="btn btn-ghost btn-sm">← Back</Link>
          <h1>{initial ? "Edit" : "New"} {isInvoice ? "Invoice" : "Quote"}</h1>
        </div>
        <div className="row">
          {isInvoice ? (
            <>
              <button className="btn btn-ghost" onClick={() => save("DRAFT")} disabled={saving}>Save draft</button>
              <button className="btn btn-primary" onClick={() => save("SENT")} disabled={saving}>{saving ? "Saving…" : "Save & mark sent"}</button>
            </>
          ) : (
            <button className="btn btn-primary" onClick={() => save()} disabled={saving}>{saving ? "Saving…" : "Save quote"}</button>
          )}
        </div>
      </div>

      <div className="card pad" style={{ marginBottom: 16 }}>
        <div className="three">
          <div className="field">
            <label>Customer</label>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.companyName || c.name}</option>)}
            </select>
          </div>
          <div className="field"><label>{isInvoice ? "Invoice date" : "Quote date"}</label><input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></div>
          <div className="field"><label>{isInvoice ? "Due date" : "Valid until"}</label><input type="date" value={secondDate} onChange={(e) => setSecondDate(e.target.value)} /></div>
        </div>
        {customer && (
          <div className="note" style={{ marginTop: 4 }}>
            {customer.gstin ? `GSTIN ${customer.gstin} · ` : ""}Place of supply: {customer.placeOfSupply || "—"} · Tax: <b>{inter ? "IGST (inter-state)" : "CGST + SGST (intra-state)"}</b>
          </div>
        )}
      </div>

      <div className="card pad" style={{ marginBottom: 16 }}>
        <div className="h2" style={{ marginBottom: 10 }}>Line items</div>
        <table className="lines">
          <thead><tr><th style={{ width: "34%" }}>Description</th><th>HSN/SAC</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Tax%</th><th className="num">Amount</th><th></th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td>
                  <input value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} placeholder="Item / service" />
                  {products.length > 0 && (
                    <select onChange={(e) => { pickProduct(i, e.target.value); e.target.value = ""; }} defaultValue="" style={{ marginTop: 4, fontSize: 12 }}>
                      <option value="">+ from catalogue…</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name} — ₹{Number(p.rate)}</option>)}
                    </select>
                  )}
                </td>
                <td><input value={l.hsnSac} onChange={(e) => setLine(i, "hsnSac", e.target.value)} /></td>
                <td><input className="num" type="number" min="0" step="0.01" value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} /></td>
                <td><input className="num" type="number" min="0" step="0.01" value={l.rate} onChange={(e) => setLine(i, "rate", e.target.value)} /></td>
                <td><input className="num" type="number" min="0" max="100" step="0.5" value={l.taxRate} onChange={(e) => setLine(i, "taxRate", e.target.value)} /></td>
                <td className="num tnum">{money(computed[i].amount)}</td>
                <td><button className="btn btn-ghost btn-sm" onClick={() => removeRow(i)}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn btn-ghost btn-sm" onClick={addRow} style={{ marginTop: 10 }}>{Icon.plus({ size: 14 })} Add line</button>
      </div>

      <div className="cols-2">
        <div className="card pad">
          <div className="field"><label>Notes</label><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Visible on the document" /></div>
          <div className="field" style={{ margin: 0 }}><label>Terms</label><textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} /></div>
        </div>
        <div className="card pad">
          <div className="totbox">
            <div className="row"><span className="muted">Subtotal (taxable)</span><span className="tnum">{money(subtotal)}</span></div>
            <div className="row"><span className="muted">Discount</span><input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} style={{ width: 110, textAlign: "right" }} /></div>
            {inter ? <div className="row"><span className="muted">IGST</span><span className="tnum">{money(igst)}</span></div>
              : <><div className="row"><span className="muted">CGST</span><span className="tnum">{money(cgst)}</span></div><div className="row"><span className="muted">SGST</span><span className="tnum">{money(sgst)}</span></div></>}
            <div className="row grand"><span>Total</span><span className="tnum">{money(total)}</span></div>
          </div>
        </div>
      </div>
      {error && <p className="error" style={{ marginTop: 12 }}>{error}</p>}
    </>
  );
}
