import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import DocForm from "../components/DocForm.jsx";

export default function QuoteForm() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  async function save(payload) {
    setSaving(true);
    try { const q = await api.post("/quotes", payload); navigate(`/quotes/${q.id}`); }
    catch (e) { alert(e.message); setSaving(false); }
  }
  return <DocForm kind="quote" onSave={save} saving={saving} />;
}
