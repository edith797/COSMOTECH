import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import "./Sidebar.css";

export default function UserSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  async function logout() {
    await supabase.auth.signOut();
    navigate("/admin/login");
  }

  const isActive = (path) => location.pathname === path;
  const toggleMobile = () => setIsMobileOpen(!isMobileOpen);

  return (
    <>
      {/* 📱 Mobile Toggle Button */}
      <button onClick={toggleMobile} className="mobile-toggle-btn"
        aria-label={isMobileOpen ? "Close menu" : "Open menu"}
      >
        {isMobileOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* 🌑 Overlay (Click to close) */}
      {isMobileOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* 🧊 Sidebar */}
      <aside className={`sidebar-container ${isMobileOpen ? "mobile-open" : ""}`}>
        {/* Header */}
        <div className="sidebar-header">
          <div className="brand-zone">
            <img
              src="/company-logo-small.webp"
              alt="Cosmotech Logo"
              className="brand-logo"
              onError={(e) => (e.target.style.display = "none")}
            />
            <h2 className="brand-text">COSMOTECH</h2>
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          <SidebarLink
            to="/user/dashboard"
            icon={<LayoutDashboard size={20} />}
            label="Dashboard"
            active={isActive("/user/dashboard")}
            onClick={() => setIsMobileOpen(false)}
          />

          <SidebarLink
            to="/user/quotations"
            icon={<FileText size={20} />}
            label="My Quotations"
            active={isActive("/user/quotations")}
            onClick={() => setIsMobileOpen(false)}
          />

          <SidebarLink
            to="/user/quotations/new"
            icon={<PlusCircle size={20} />}
            label="Create Quotation"
            active={isActive("/user/quotations/new")}
            onClick={() => setIsMobileOpen(false)}
          />
        </nav>

        {/* Logout */}
        <div className="sidebar-footer">
          <button onClick={logout} className="logout-btn">
            <LogOut size={20} />
            <span className="sidebar-label">Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}

/* Reusable Link Component */
function SidebarLink({ to, icon, label, active, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      title={label}
      aria-current={active ? "page" : undefined}
      className={`sidebar-link ${active ? "active" : ""}`}
    >
      {icon}
      <span className="sidebar-label">{label}</span>
    </Link>
  );
}
