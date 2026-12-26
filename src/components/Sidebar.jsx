import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import {
  LayoutDashboard,
  Building2,
  DatabaseBackup,
  FileText,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Settings,
  Users,
  Menu, // Hamburger
  X, // Close
} from "lucide-react";
import "./Sidebar.css";

export default function Sidebar({ isOpen, toggle }) {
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
      {/* 📱 MOBILE TOGGLE BUTTON */}
      <button onClick={toggleMobile} className="mobile-toggle-btn"
        aria-label={isMobileOpen ? "Close menu" : "Open menu"}
      >
        {isMobileOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* 🌑 MOBILE OVERLAY */}
      {isMobileOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* 🧊 SIDEBAR */}
      <aside
        className={`sidebar-container ${isOpen ? "" : "collapsed"} ${isMobileOpen ? "mobile-open" : ""}`}
      >
        {/* HEADER */}
        <div className={`sidebar-header ${!isOpen ? "collapsed" : ""}`}>
          {isOpen && (
            <div className="brand-zone">
              {/* ✅ LOGO WITH "APP ICON" STYLING */}
              <img
                src="/company-logo-small.webp"
                alt="Cosmotech Logo"
                className="brand-logo"
                onError={(e) => (e.target.style.display = "none")}
              />
              <h2 className="brand-text">COSMOTECH</h2>
            </div>
          )}

          {/* Desktop Toggle Button */}
          <button
            onClick={toggle}
            className="desktop-toggle"
            aria-label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </button>
        </div>

        {/* NAV */}
        <nav className="sidebar-nav">
          <SidebarLink
            to="/admin/dashboard"
            icon={<LayoutDashboard size={20} />}
            label="Dashboard"
            active={isActive("/admin/dashboard")}
            onClick={() => setIsMobileOpen(false)}
          />
          <SidebarLink
            to="/admin/companies"
            icon={<Building2 size={20} />}
            label="Company Master"
            active={isActive("/admin/companies")}
            onClick={() => setIsMobileOpen(false)}
          />
          <SidebarLink
            to="/admin/users"
            icon={<Users size={20} />}
            label="User Management"
            active={isActive("/admin/users")}
            onClick={() => setIsMobileOpen(false)}
          />
          <SidebarLink
            to="/admin/quotations"
            icon={<FileText size={20} />}
            label="All Quotations"
            active={isActive("/admin/quotations")}
            onClick={() => setIsMobileOpen(false)}
          />
          <SidebarLink
            to="/admin/backup"
            icon={<DatabaseBackup size={20} />}
            label="Backup"
            active={isActive("/admin/backup")}
            onClick={() => setIsMobileOpen(false)}
          />
        </nav>

        {/* LOGOUT */}
        <div className="sidebar-footer">
          <button onClick={logout} className="logout-btn" title="Logout">
            <LogOut size={20} />
            <span className="sidebar-label">Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}

// Reusable Link Component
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
