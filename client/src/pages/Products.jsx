import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import { money, Modal } from "../components/ui.jsx";
import { Icon } from "../components/Icons.jsx";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");
  function load() { api.get("/products").then(setProducts).catch((e) => setError(e.message)); }
  useEffect(() => { load(); }, []);
  async function remove(id) { if (confirm("Delete this item?")) { try { await api.del(`/products/${id}`); load(); } catch (e) { alert(e.message); } } }

  return (
    <>
      <div className="section-head">
        <div className="muted">{products.length} items</div>
        <button className="btn btn-primary" onClick={() => setEdit({})}>{Icon.plus({ size: 16 })} Add Item</button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <table>
          <thead><tr><th>Name</th><th>Type</th><th>HSN/SAC</th><th className="right">Rate</th><th className="right">GST %</th><th></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b>{p.description && <div className="muted">{p.description}</div>}</td>
                <td><span className="pill grey np">{p.type}</span></td>
                <td className="muted">{p.hsnSac || "—"}</td>
                <td className="right tnum">{money(p.rate)}/{p.unit}</td>
                <td className="right tnum">{Number(p.taxRate)}%</td>
                <td className="right"><button className="btn btn-ghost btn-sm" onClick={() => setEdit(p)}>Edit</button> <button className="btn btn-ghost btn-sm" onClick={() => remove(p.id)}>✕</button></td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={6} className="empty">No items.</td></tr>}
          </tbody>
        </table>
      </div>
      {edit && <ProductModal product={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </>
  );
}

function ProductModal({ product, onClose, onSaved }) {
  const isNew = !product.id;
  const [form, setForm] = useState({
    name: product.name || "", description: product.description || "", type: product.type || "SERVICE",
    hsnSac: product.hsnSac || "", unit: product.unit || "Nos", rate: product.rate ?? "", taxRate: product.taxRate ?? 18,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function save() {
    setBusy(true); setError("");
    const body = { ...form, rate: Number(form.rate), taxRate: Number(form.taxRate) };
    try { isNew ? await api.post("/products", body) : await api.patch(`/products/${product.id}`, body); onSaved(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={isNew ? "Add Item" : "Edit Item"} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy || !form.name}>{busy ? "Saving…" : "Save"}</button></>}>
      <div className="field"><label>Name</label><input value={form.name} onChange={set("name")} /></div>
      <div className="field"><label>Description</label><input value={form.description} onChange={set("description")} /></div>
      <div className="three">
        <div className="field"><label>Type</label><select value={form.type} onChange={set("type")}><option value="SERVICE">Service</option><option value="GOODS">Goods</option></select></div>
        <div className="field"><label>HSN/SAC</label><input value={form.hsnSac} onChange={set("hsnSac")} /></div>
        <div className="field"><label>Unit</label><input value={form.unit} onChange={set("unit")} /></div>
      </div>
      <div className="two">
        <div className="field"><label>Rate (₹)</label><input type="number" value={form.rate} onChange={set("rate")} /></div>
        <div className="field"><label>GST %</label><input type="number" value={form.taxRate} onChange={set("taxRate")} /></div>
      </div>
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
