import { useEffect, useState } from "react";
import { api } from "../api/client.js";

const FIELDS = [
  ["name", "Display name"], ["legalName", "Legal name"], ["gstin", "GSTIN"], ["pan", "PAN"],
  ["email", "Email"], ["phone", "Phone"],
  ["addressLine1", "Address line 1"], ["addressLine2", "Address line 2"],
  ["city", "City"], ["state", "State"], ["stateCode", "State GST code"], ["pincode", "Pincode"],
  ["bankName", "Bank name"], ["bankAccount", "Bank account"], ["bankIfsc", "IFSC"],
  ["invoicePrefix", "Invoice prefix"], ["quotePrefix", "Quote prefix"],
];

export default function Settings() {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get("/settings").then(setForm).catch((e) => setError(e.message)); }, []);
  if (!form) return <div className="spinner">Loading…</div>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  function onLogo(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 400 * 1024) { setError("Logo too large (max 400 KB). Use a small PNG/JPG."); return; }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, logoUrl: reader.result }));
    reader.readAsDataURL(file);
  }

  async function save() {
    setBusy(true); setError(""); setSaved("");
    try {
      const body = {};
      [...FIELDS.map((f) => f[0]), "defaultNotes", "defaultTerms", "logoUrl"].forEach((k) => (body[k] = form[k] ?? ""));
      const updated = await api.put("/settings", body);
      setForm(updated); setSaved("Settings saved ✓");
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <>
      <div className="section-head">
        <div className="muted">Company details shown on invoices & quotes</div>
        <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      </div>
      {saved && <div className="note" style={{ marginBottom: 12 }}>{saved}</div>}
      {error && <p className="error">{error}</p>}
      <div className="cols-2">
        <div className="card pad">
          <div className="between" style={{ marginBottom: 12 }}>
            <div className="h2">Company</div>
            <div className="row">
              {form.logoUrl && <img src={form.logoUrl} alt="logo" style={{ height: 40, borderRadius: 6, border: "1px solid var(--line)" }} />}
              <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                {form.logoUrl ? "Change logo" : "Upload logo"}<input type="file" accept="image/png,image/jpeg" onChange={onLogo} style={{ display: "none" }} />
              </label>
              {form.logoUrl && <button className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, logoUrl: "" })}>Remove</button>}
            </div>
          </div>
          <div className="two">
            {FIELDS.slice(0, 12).map(([k, label]) => (
              <div className="field" key={k}><label>{label}</label><input value={form[k] ?? ""} onChange={set(k)} /></div>
            ))}
          </div>
        </div>
        <div>
          <div className="card pad" style={{ marginBottom: 16 }}>
            <div className="h2" style={{ marginBottom: 12 }}>Bank & numbering</div>
            <div className="two">
              {FIELDS.slice(12).map(([k, label]) => (
                <div className="field" key={k}><label>{label}</label><input value={form[k] ?? ""} onChange={set(k)} /></div>
              ))}
            </div>
          </div>
          <div className="card pad">
            <div className="h2" style={{ marginBottom: 12 }}>Defaults</div>
            <div className="field"><label>Default notes</label><textarea rows={2} value={form.defaultNotes ?? ""} onChange={set("defaultNotes")} /></div>
            <div className="field" style={{ margin: 0 }}><label>Default terms</label><textarea rows={3} value={form.defaultTerms ?? ""} onChange={set("defaultTerms")} /></div>
          </div>
        </div>
      </div>
    </>
  );
}
