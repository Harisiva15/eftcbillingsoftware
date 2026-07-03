import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import { Modal } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState(null); // null | {} (new) | customer
  const [error, setError] = useState("");
  function load() { api.get(`/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`).then(setCustomers).catch((e) => setError(e.message)); }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  async function remove(id) {
    if (!confirm("Delete this customer?")) return;
    try { await api.del(`/customers/${id}`); load(); } catch (e) { alert(e.message); }
  }

  return (
    <>
      <div className="section-head">
        <div className="row">
          <input className="inp" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} style={{ maxWidth: 260 }} />
          <button className="btn btn-ghost btn-sm" onClick={load}>Search</button>
        </div>
        <button className="btn btn-primary" onClick={() => setEdit({})}>{Icon.plus({ size: 16 })} Add Customer</button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <table>
          <thead><tr><th>Name</th><th>GSTIN</th><th>Place of supply</th><th>Contact</th><th></th></tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td><b>{c.companyName || c.name}</b>{c.companyName && <div className="muted">{c.name}</div>}</td>
                <td className="muted">{c.gstin || "—"}</td>
                <td>{c.placeOfSupply || "—"}{c.stateCode ? ` (${c.stateCode})` : ""}</td>
                <td className="muted">{c.email || c.phone || "—"}</td>
                <td className="right"><button className="btn btn-ghost btn-sm" onClick={() => setEdit(c)}>Edit</button> <button className="btn btn-ghost btn-sm" onClick={() => remove(c.id)}>✕</button></td>
              </tr>
            ))}
            {customers.length === 0 && <tr><td colSpan={5} className="empty">No customers.</td></tr>}
          </tbody>
        </table>
      </div>
      {edit && <CustomerModal customer={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </>
  );
}

function CustomerModal({ customer, onClose, onSaved }) {
  const isNew = !customer.id;
  const [form, setForm] = useState({
    name: customer.name || "", companyName: customer.companyName || "", email: customer.email || "", phone: customer.phone || "",
    gstin: customer.gstin || "", placeOfSupply: customer.placeOfSupply || "", stateCode: customer.stateCode || "",
    billingAddress: customer.billingAddress || "", notes: customer.notes || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function save() {
    setBusy(true); setError("");
    try { isNew ? await api.post("/customers", form) : await api.patch(`/customers/${customer.id}`, form); onSaved(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={isNew ? "Add Customer" : "Edit Customer"} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy || !form.name}>{busy ? "Saving…" : "Save"}</button></>}>
      <div className="two">
        <div className="field"><label>Contact name</label><input value={form.name} onChange={set("name")} /></div>
        <div className="field"><label>Company name</label><input value={form.companyName} onChange={set("companyName")} /></div>
      </div>
      <div className="two">
        <div className="field"><label>Email</label><input value={form.email} onChange={set("email")} /></div>
        <div className="field"><label>Phone</label><input value={form.phone} onChange={set("phone")} /></div>
      </div>
      <div className="two">
        <div className="field"><label>GSTIN</label><input value={form.gstin} onChange={set("gstin")} /></div>
        <div className="field"><label>Place of supply (state)</label><input value={form.placeOfSupply} onChange={set("placeOfSupply")} /></div>
      </div>
      <div className="field"><label>State GST code <span className="muted">(e.g. 33 = Tamil Nadu, 29 = Karnataka)</span></label><input value={form.stateCode} onChange={set("stateCode")} placeholder="33" /></div>
      <div className="field"><label>Billing address</label><textarea rows={2} value={form.billingAddress} onChange={set("billingAddress")} /></div>
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
