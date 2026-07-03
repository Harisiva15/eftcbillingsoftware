import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Layout from "./components/Layout.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Customers from "./pages/Customers.jsx";
import Products from "./pages/Products.jsx";
import Invoices from "./pages/Invoices.jsx";
import InvoiceForm from "./pages/InvoiceForm.jsx";
import InvoiceView from "./pages/InvoiceView.jsx";
import Quotes from "./pages/Quotes.jsx";
import QuoteForm from "./pages/QuoteForm.jsx";
import QuoteView from "./pages/QuoteView.jsx";
import Recurring from "./pages/Recurring.jsx";
import Payments from "./pages/Payments.jsx";
import Reports from "./pages/Reports.jsx";
import Settings from "./pages/Settings.jsx";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="spinner">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { user } = useAuth();
  const P = (el) => <Protected>{el}</Protected>;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={P(<Dashboard />)} />
      <Route path="/invoices" element={P(<Invoices />)} />
      <Route path="/invoices/new" element={P(<InvoiceForm />)} />
      <Route path="/invoices/:id" element={P(<InvoiceView />)} />
      <Route path="/invoices/:id/edit" element={P(<InvoiceForm />)} />
      <Route path="/quotes" element={P(<Quotes />)} />
      <Route path="/quotes/new" element={P(<QuoteForm />)} />
      <Route path="/quotes/:id" element={P(<QuoteView />)} />
      <Route path="/recurring" element={P(<Recurring />)} />
      <Route path="/payments" element={P(<Payments />)} />
      <Route path="/reports" element={P(<Reports />)} />
      <Route path="/customers" element={P(<Customers />)} />
      <Route path="/products" element={P(<Products />)} />
      <Route path="/settings" element={P(<Settings />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
