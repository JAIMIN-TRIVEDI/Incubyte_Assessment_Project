import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  Calendar,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import EventlyLogo from "../components/EventlyLogo";
import { useAuth } from "../context/useAuth";
import "./AdminLayout.css";

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/events", label: "Events", icon: Calendar, end: false },
  { to: "/admin/activity", label: "Activity Log", icon: Activity, end: false },
];

export default function AdminLayout({
  title,
  subtitle,
  breadcrumb = "Admin",
  actions = null,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const initials = (user?.name || "A").trim().charAt(0).toUpperCase();

  return (
    <div className="al-shell">
      <div
        className={`al-backdrop ${drawerOpen ? "open" : ""}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`al-sidebar ${drawerOpen ? "open" : ""}`}
        aria-label="Admin navigation"
      >
        <div>
          <div className="al-brand">
            <EventlyLogo variant="light" size="sm" />
            <button
              type="button"
              className="al-close-btn"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="al-nav">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `al-nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="al-sidebar-footer">
          <div className="al-user-box">
            <span className="al-avatar" aria-hidden="true">
              {initials}
            </span>
            <div>
              <div className="al-user-name">{user?.name || "Admin"}</div>
              <div className="al-user-role">{user?.role || "ADMIN"}</div>
            </div>
          </div>
          <button
            type="button"
            className="al-logout-btn"
            onClick={handleLogout}
          >
            <LogOut size={15} aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="al-main">
        <header className="al-topbar">
          <div className="al-topbar-left">
            <button
              type="button"
              className="al-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <div className="al-breadcrumb">{breadcrumb}</div>
              <h1 className="al-page-title">{title}</h1>
              {subtitle && <p className="al-page-subtitle">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="al-topbar-actions">{actions}</div>}
        </header>

        <main className="al-content">{children}</main>
      </div>
    </div>
  );
}
