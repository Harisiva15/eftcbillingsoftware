import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import { fmtDate, Modal, todayIso, money } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

export default function Recurring() {
  const [profiles, setProfiles] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  function load() { api.get("/recurring").then(setProfiles).catch((e) => setError(e.message)); }
  useEffect(() => { load(); }, []);

  async function generate(id) { try { const r = await api.post(`/recurring/${id}/generate`); navigate(`/invoices/${r.invoiceId}`); } catch (e) { alert(e.message); } }
  async function toggle(p) { await api.patch(`/recurring/${p.id}`, { isActive: !p.isActive }); load(); }
  async function runDue() { const r = await api.post("/recurring/run-due"); alert(`${r.generated} invoice(s) generated.`); load(); }

  return (
    <>
      <div className="section-head">
        <div className="muted">{profiles.length} recurring profiles</div>
        <div className="row">
          <button className="btn btn-ghost" onClick={runDue}>Run due now</button>
          <button className="btn btn-primary" onClick={() => setShowNew(true)}>{Icon.plus({ size: 16 })} New Recurring</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <table>
          <thead><tr><th>Title</th><th>Customer</th><th>Frequency</th><th>Next run</th><th>Generated</th><th>Active</th><th></th></tr></thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td><b>{p.title}</b></td>
                <td>{p.customer?.companyName || p.customer?.name}</td>
                <td>{p.frequency.charAt(0) + p.frequency.slice(1).toLowerCase()}</td>
                <td>{fmtDate(p.nextRunDate)}</td>
                <td>{p._count?.invoices ?? 0}</td>
                <td><span className={`pill np ${p.isActive ? "green" : "grey"}`}>{p.isActive ? "Active" : "Paused"}</span></td>
                <td className="right">
                  <button className="btn btn-ghost btn-sm" onClick={() => generate(p.id)}>Generate now</button>{" "}
                  <button className="btn btn-ghost btn-sm" onClick={() => toggle(p)}>{p.isActive ? "Pause" : "Resume"}</button>
                </td>
              </tr>
            ))}
            {profiles.length === 0 && <tr><td colSpan={7} className="empty">No recurring profiles.</td></tr>}
          </tbody>
        </table>
      </div>
      {showNew && <NewRecurring onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load(); }} />}
    </>
  );
}

const emptyLine = () => ({ description: "", hsnSac: "", quantity: 1, rate: 0, taxRate: 18 });

function NewRecurring({ onClose, onSaved }) {
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ title: "", customerId: "", frequency: "MONTHLY", startDate: todayIso() });
  const [lines, setLines] = useState([emptyLine()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setLine = (i, k, v) => setLines(lines.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)));

  useEffect(() => {
    api.get("/customers").then(setCustomers).catch(() => {});
    api.get("/products").then((p) => setProducts(p.filter((x) => x.isActive))).catch(() => {});
  }, []);

  async function save() {
    setBusy(true); setError("");
    try {
      await api.post("/recurring", {
        ...form,
        lines: lines.filter((l) => l.description).map((l) => ({ description: l.description, hsnSac: l.hsnSac || null, quantity: Number(l.quantity), rate: Number(l.rate), taxRate: Number(l.taxRate) })),
      });
      onSaved();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal title="New Recurring Profile" wide onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy || !form.title || !form.customerId}>{busy ? "Saving…" : "Create"}</button></>}>
      <div className="two">
        <div className="field"><label>Title</label><input value={form.title} onChange={set("title")} placeholder="e.g. Monthly AMC – Prestige" /></div>
        <div className="field"><label>Customer</label><select value={form.customerId} onChange={set("customerId")}><option value="">Select…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.companyName || c.name}</option>)}</select></div>
      </div>
      <div className="two">
        <div className="field"><label>Frequency</label><select value={form.frequency} onChange={set("frequency")}>{["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"].map((f) => <option key={f} value={f}>{f}</option>)}</select></div>
        <div className="field"><label>Start / next date</label><input type="date" value={form.startDate} onChange={set("startDate")} /></div>
      </div>
      <label style={{ fontSize: 13, fontWeight: 600 }}>Line items</label>
      <table className="lines" style={{ marginTop: 6 }}>
        <thead><tr><th>Description</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Tax%</th><th></th></tr></thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <input value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} />
                {products.length > 0 && <select onChange={(e) => { const p = products.find((x) => x.id === e.target.value); if (p) setLines(lines.map((ln, idx) => idx === i ? { ...ln, description: p.name, hsnSac: p.hsnSac || "", rate: Number(p.rate), taxRate: Number(p.taxRate) } : ln)); e.target.value = ""; }} defaultValue="" style={{ marginTop: 4, fontSize: 12 }}><option value="">+ catalogue…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
              </td>
              <td><input className="num" type="number" value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} /></td>
              <td><input className="num" type="number" value={l.rate} onChange={(e) => setLine(i, "rate", e.target.value)} /></td>
              <td><input className="num" type="number" value={l.taxRate} onChange={(e) => setLine(i, "taxRate", e.target.value)} /></td>
              <td><button className="btn btn-ghost btn-sm" onClick={() => setLines(lines.length > 1 ? lines.filter((_, idx) => idx !== i) : [emptyLine()])}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="btn btn-ghost btn-sm" onClick={() => setLines([...lines, emptyLine()])} style={{ marginTop: 8 }}>+ Add line</button>
      {error && <p className="error" style={{ marginTop: 10 }}>{error}</p>}
    </Modal>
  );
}
