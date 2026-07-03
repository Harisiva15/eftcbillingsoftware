import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { Icon } from "./Icons.jsx";
import { initials } from "./ui.jsx";

const NAV = [
  { grp: "Overview" },
  { to: "/", icon: "home", label: "Dashboard", end: true },
  { grp: "Sales" },
  { to: "/invoices", icon: "doc", label: "Invoices" },
  { to: "/quotes", icon: "file", label: "Quotes" },
  { to: "/recurring", icon: "repeat", label: "Recurring" },
  { to: "/payments", icon: "cash", label: "Payments" },
  { grp: "Records" },
  { to: "/customers", icon: "users", label: "Customers" },
  { to: "/products", icon: "box", label: "Products & Services" },
  { grp: "Admin" },
  { to: "/reports", icon: "chart", label: "Reports" },
  { to: "/settings", icon: "gear", label: "Settings" },
];
const TITLES = {
  "/": ["Dashboard", "Billing overview"],
  "/invoices": ["Invoices", "GST tax invoices"],
  "/quotes": ["Quotes", "Estimates & quotations"],
  "/recurring": ["Recurring", "Auto-generated invoices"],
  "/payments": ["Payments", "Received payments"],
  "/customers": ["Customers", "Clients & billing details"],
  "/products": ["Products & Services", "Your catalogue"],
  "/reports": ["Reports", "GST summary, sales & aging"],
  "/settings": ["Settings", "Company & invoice settings"],
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const base = "/" + (location.pathname.split("/")[1] || "");
  const [title, sub] = TITLES[location.pathname] || TITLES[base] || ["EFTC Billing", ""];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo"><span className="mk">EF</span> EFTC Billing</div>
        <nav className="nav">
          {NAV.map((n, i) => n.grp
            ? <div className="grp" key={`g${i}`}>{n.grp}</div>
            : <NavLink key={n.to} to={n.to} end={n.end}>{Icon[n.icon]()}<span>{n.label}</span></NavLink>)}
        </nav>
      </aside>
      <div className="content">
        <header className="topbar">
          <div><h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
          <div className="usermenu">
            <div className="avatar">{initials(user?.name || user?.email)}</div>
            <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate("/login"); }}>{Icon.logout({ size: 15 })} Logout</button>
          </div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
