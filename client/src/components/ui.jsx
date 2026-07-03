const STATUS = {
  DRAFT: "grey", SENT: "sky", PARTIAL: "amber", PAID: "green", OVERDUE: "red", CANCELLED: "grey",
  ACCEPTED: "green", DECLINED: "red", CONVERTED: "purple",
};
export function StatusBadge({ status }) {
  if (!status) return <span className="pill grey np">—</span>;
  return <span className={`pill ${STATUS[status] || "grey"} np`}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>;
}

export function money(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
export const initials = (n = "") => n.split(" ").filter(Boolean).map((x) => x[0]).slice(0, 2).join("").toUpperCase() || "?";
export const todayIso = () => new Date().toISOString().slice(0, 10);

export function Modal({ title, onClose, children, footer, wide }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" style={wide ? { maxWidth: 900 } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{title}</h3><button className="x" onClick={onClose}>✕</button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
