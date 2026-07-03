import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client.js";
import DocForm from "../components/DocForm.jsx";

export default function InvoiceForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initial, setInitial] = useState(id ? null : {});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) api.get(`/invoices/${id}`).then(setInitial).catch(() => setInitial({}));
  }, [id]);

  async function save(payload, status) {
    setSaving(true);
    try {
      if (id) {
        await api.patch(`/invoices/${id}`, payload);
        navigate(`/invoices/${id}`);
      } else {
        const inv = await api.post("/invoices", { ...payload, status });
        navigate(`/invoices/${inv.id}`);
      }
    } catch (e) {
      alert(e.message);
      setSaving(false);
    }
  }

  if (id && !initial) return <div className="spinner">Loading…</div>;
  return <DocForm kind="invoice" initial={initial?.id ? initial : null} onSave={save} saving={saving} />;
}
