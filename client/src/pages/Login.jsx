import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@eftcmep.com");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(""); setBusy(true);
    try { await login(email, password); navigate("/"); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="login">
      <div className="brandside">
        <div className="lg"><span className="mk">EF</span> EFTC</div>
        <h2>Billing &amp; invoicing, GST-ready.</h2>
        <p>Create GST tax invoices, track payments, send quotes and automate recurring billing — for Eco Friendly Technical Contracting.</p>
        <div className="tagline"><span>✓ CGST / SGST / IGST</span><span>✓ PDF invoices</span><span>✓ Payments</span></div>
      </div>
      <div className="formside">
        <form className="formcard" onSubmit={submit}>
          <h3>Sign in</h3>
          <p className="mut">EFTC Billing workspace</p>
          <div className="field"><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div className="field"><label>Password</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          {error && <p className="error" style={{ marginBottom: 10 }}>{error}</p>}
          <button className="btn btn-primary" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="muted" style={{ fontSize: 12, marginTop: 16, textAlign: "center" }}>Demo: admin@eftcmep.com · password123</p>
        </form>
      </div>
    </div>
  );
}
