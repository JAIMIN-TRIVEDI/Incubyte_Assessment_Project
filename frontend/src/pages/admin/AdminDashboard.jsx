import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileText,
  IndianRupee,
  Ticket,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../layouts/AdminLayout";
import api from "../../services/api";
import { usePageTitle } from "../../hooks/usePageTitle";
import "./AdminDashboard.css";

function AdminDashboard() {
  usePageTitle("Admin Dashboard | Evently");
  const [overview, setOverview] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadOverview() {
      try {
        const [overviewRes, auditRes] = await Promise.all([
          api.get("/admin/overview"),
          api.get("/admin/audit-logs?limit=8").catch(() => null),
        ]);
        if (!active) return;
        setOverview(overviewRes.data?.data || null);
        setAuditLogs(auditRes?.data?.data?.logs || []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message || "Unable to load admin overview."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    loadOverview();
    return () => {
      active = false;
    };
  }, []);

  const kpis = overview?.kpis || {
    totalEvents: 0,
    publishedEvents: 0,
    draftEvents: 0,
    cancelledEvents: 0,
    totalUsers: 0,
    totalBookings: 0,
    totalTicketsSold: 0,
    totalRevenuePaise: "0",
  };

  const totalStatusCount =
    kpis.publishedEvents + kpis.draftEvents + kpis.cancelledEvents;
  const pct = (val) =>
    totalStatusCount > 0 ? Math.round((val / totalStatusCount) * 100) : 0;

  return (
    <AdminLayout
      title="Admin Dashboard"
      subtitle="Manage events, bookings, payments and platform activity."
      breadcrumb="Admin / Dashboard"
      actions={
        <Link to="/admin/events" className="ad-btn-primary" style={{ textDecoration: "none" }}>
          Manage Events <ArrowRight size={15} aria-hidden="true" />
        </Link>
      }
    >
      {loading ? (
        <p style={{ color: "#777487" }}>Loading dashboard overview...</p>
      ) : error ? (
        <p className="ad-alert-error" role="alert">
          {error}
        </p>
      ) : (
        <>
          {/* 6-Column Tinted KPI Row */}
          <section className="ad-kpi-grid" aria-label="Platform statistics">
            <div className="ad-kpi-card" style={{ background: "#ffffff" }}>
              <span className="ad-kpi-icon" style={{ background: "#eee9ff", color: "#6d4aff" }} aria-hidden="true">
                <Calendar size={18} />
              </span>
              <div>
                <div className="ad-kpi-label">Total Events</div>
                <div className="ad-kpi-val">{kpis.totalEvents}</div>
              </div>
            </div>
            <div className="ad-kpi-card" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
              <span className="ad-kpi-icon" style={{ background: "#dcfce7", color: "#168a4a" }} aria-hidden="true">
                <CheckCircle2 size={18} />
              </span>
              <div>
                <div className="ad-kpi-label">Published</div>
                <div className="ad-kpi-val">{kpis.publishedEvents}</div>
              </div>
            </div>
            <div className="ad-kpi-card" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
              <span className="ad-kpi-icon" style={{ background: "#fef3c7", color: "#c77b08" }} aria-hidden="true">
                <FileText size={18} />
              </span>
              <div>
                <div className="ad-kpi-label">Draft</div>
                <div className="ad-kpi-val">{kpis.draftEvents}</div>
              </div>
            </div>
            <div className="ad-kpi-card" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
              <span className="ad-kpi-icon" style={{ background: "#fee2e2", color: "#d93645" }} aria-hidden="true">
                <XCircle size={18} />
              </span>
              <div>
                <div className="ad-kpi-label">Cancelled</div>
                <div className="ad-kpi-val">{kpis.cancelledEvents}</div>
              </div>
            </div>
            <div className="ad-kpi-card" style={{ background: "#f5f3ff", borderColor: "#ddd6fe" }}>
              <span className="ad-kpi-icon" style={{ background: "#ede9fe", color: "#7048f5" }} aria-hidden="true">
                <Ticket size={18} />
              </span>
              <div>
                <div className="ad-kpi-label">Total Bookings</div>
                <div className="ad-kpi-val">{kpis.totalBookings}</div>
              </div>
            </div>
            <div className="ad-kpi-card" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
              <span className="ad-kpi-icon" style={{ background: "#dcfce7", color: "#168a4a" }} aria-hidden="true">
                <IndianRupee size={18} />
              </span>
              <div>
                <div className="ad-kpi-label">Successful Revenue</div>
                <div className="ad-kpi-val">
                  ₹{(Number(kpis.totalRevenuePaise || 0) / 100).toLocaleString("en-IN")}
                </div>
              </div>
            </div>
          </section>

          {/* Event Status Distribution (Donut) + Platform Summary */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "16px",
              marginBottom: "18px",
            }}
          >
            <section className="ad-card" style={{ padding: "18px" }} aria-label="Event status distribution">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h2 style={{ margin: 0, fontSize: "1rem", color: "#211b38" }}>Event Status Distribution</h2>
                <span style={{ fontSize: "0.82rem", color: "#625d75" }}>
                  {totalStatusCount} total
                </span>
              </div>
              {totalStatusCount === 0 ? (
                <p style={{ color: "#625d75", fontSize: "0.88rem", margin: 0 }}>
                  No events available yet.
                </p>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: "22px", flexWrap: "wrap" }}>
                  <svg width="116" height="116" viewBox="0 0 36 36" aria-hidden="true">
                    <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#eae8f0" strokeWidth="3.8" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.915"
                      fill="transparent"
                      stroke="#168a4a"
                      strokeWidth="3.8"
                      strokeDasharray={`${pct(kpis.publishedEvents)} ${100 - pct(kpis.publishedEvents)}`}
                      strokeDashoffset="25"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.915"
                      fill="transparent"
                      stroke="#c77b08"
                      strokeWidth="3.8"
                      strokeDasharray={`${pct(kpis.draftEvents)} ${100 - pct(kpis.draftEvents)}`}
                      strokeDashoffset={25 - pct(kpis.publishedEvents)}
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.915"
                      fill="transparent"
                      stroke="#d93645"
                      strokeWidth="3.8"
                      strokeDasharray={`${pct(kpis.cancelledEvents)} ${100 - pct(kpis.cancelledEvents)}`}
                      strokeDashoffset={25 - pct(kpis.publishedEvents) - pct(kpis.draftEvents)}
                    />
                    <text x="18" y="17.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#211b38">
                      {totalStatusCount}
                    </text>
                    <text x="18" y="22.5" textAnchor="middle" fontSize="3.2" fill="#625d75">
                      Events
                    </text>
                  </svg>
                  <div style={{ display: "grid", gap: "8px", fontSize: "0.85rem", color: "#211b38" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#168a4a" }} />
                      <span>Published: <strong>{kpis.publishedEvents}</strong> ({pct(kpis.publishedEvents)}%)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#c77b08" }} />
                      <span>Draft: <strong>{kpis.draftEvents}</strong> ({pct(kpis.draftEvents)}%)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#d93645" }} />
                      <span>Cancelled: <strong>{kpis.cancelledEvents}</strong> ({pct(kpis.cancelledEvents)}%)</span>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <section className="ad-card" style={{ padding: "18px" }} aria-label="Platform summary">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h2 style={{ margin: 0, fontSize: "1rem", color: "#211b38" }}>Platform Summary</h2>
                <Link to="/admin/events" style={{ fontSize: "0.8rem", color: "#7048f5", fontWeight: 600 }}>
                  Event Analytics &rarr;
                </Link>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px", fontSize: "0.85rem" }}>
                <div style={{ padding: "10px 12px", background: "#f1eff8", borderRadius: "10px" }}>
                  <div style={{ color: "#625d75", fontSize: "0.76rem" }}>Registered Users</div>
                  <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#211b38" }}>{kpis.totalUsers}</div>
                </div>
                <div style={{ padding: "10px 12px", background: "#f1eff8", borderRadius: "10px" }}>
                  <div style={{ color: "#625d75", fontSize: "0.76rem" }}>Total Bookings</div>
                  <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#211b38" }}>{kpis.totalBookings}</div>
                </div>
                <div style={{ padding: "10px 12px", background: "#f1eff8", borderRadius: "10px" }}>
                  <div style={{ color: "#625d75", fontSize: "0.76rem" }}>Tickets Sold</div>
                  <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#211b38" }}>{kpis.totalTicketsSold}</div>
                </div>
                <div style={{ padding: "10px 12px", background: "#f1eff8", borderRadius: "10px" }}>
                  <div style={{ color: "#625d75", fontSize: "0.76rem" }}>Successful Revenue</div>
                  <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#168a4a" }}>
                    ₹{(Number(kpis.totalRevenuePaise || 0) / 100).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* 4 Compact Overview Panels */}
          <section
            aria-label="Platform overview and activity"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: "16px",
            }}
          >
            <div className="ad-card" style={{ padding: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Upcoming Events</h3>
                <Link to="/admin/events" style={{ fontSize: "0.8rem", color: "#6d4aff", fontWeight: 600 }}>
                  View All
                </Link>
              </div>
              {(overview?.upcomingEvents || []).length === 0 ? (
                <p style={{ color: "#777487", fontSize: "0.86rem", margin: 0 }}>
                  No upcoming published events.
                </p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "8px" }}>
                  {overview.upcomingEvents.map((ev) => (
                    <li key={ev.id} style={{ fontSize: "0.85rem", display: "flex", justifyContent: "space-between", gap: "8px" }}>
                      <Link to={`/admin/events/${ev.id}`} style={{ color: "#201d32", fontWeight: 500, textDecoration: "none" }}>
                        {ev.title}
                      </Link>
                      <span style={{ color: "#777487", whiteSpace: "nowrap" }}>
                        {new Date(ev.startAt).toLocaleDateString("en-IN")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="ad-card" style={{ padding: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Recently Created</h3>
                <Link to="/admin/events" style={{ fontSize: "0.8rem", color: "#6d4aff", fontWeight: 600 }}>
                  View All
                </Link>
              </div>
              {(overview?.recentEvents || []).length === 0 ? (
                <p style={{ color: "#777487", fontSize: "0.86rem", margin: 0 }}>
                  No events created yet.
                </p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "8px" }}>
                  {overview.recentEvents.map((ev) => (
                    <li key={ev.id} style={{ fontSize: "0.85rem", display: "flex", justifyContent: "space-between", gap: "8px" }}>
                      <Link to={`/admin/events/${ev.id}`} style={{ color: "#201d32", fontWeight: 500, textDecoration: "none" }}>
                        {ev.title}
                      </Link>
                      <span style={{ color: "#777487" }}>{ev.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="ad-card" style={{ padding: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px" }}>
                <AlertTriangle size={16} color="#b45309" aria-hidden="true" />
                <h3 style={{ margin: 0, fontSize: "0.98rem" }}>
                  Low Availability (&le; {overview?.lowAvailabilityThreshold ?? 20} left)
                </h3>
              </div>
              {(overview?.lowAvailabilityEvents || []).length === 0 ? (
                <p style={{ color: "#777487", fontSize: "0.86rem", margin: 0 }}>
                  No low-availability events.
                </p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "8px" }}>
                  {overview.lowAvailabilityEvents.map((ev) => (
                    <li key={ev.id} style={{ fontSize: "0.85rem", display: "flex", justifyContent: "space-between", gap: "8px" }}>
                      <Link to={`/admin/events/${ev.id}`} style={{ color: "#201d32", fontWeight: 500, textDecoration: "none" }}>
                        {ev.title}
                      </Link>
                      <span style={{ color: "#b45309", fontWeight: 600 }}>
                        {ev.remainingTickets} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="ad-card" style={{ padding: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Activity size={16} color="#6d4aff" aria-hidden="true" />
                  <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Recent Admin Activity</h3>
                </div>
                <Link to="/admin/activity" style={{ fontSize: "0.8rem", color: "#6d4aff", fontWeight: 600 }}>
                  View Full Log
                </Link>
              </div>
              {auditLogs.length === 0 ? (
                <p style={{ color: "#777487", fontSize: "0.86rem", margin: 0 }}>
                  No administrative activity recorded yet.
                </p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "8px" }}>
                  {auditLogs.map((log) => (
                    <li key={log.id} style={{ fontSize: "0.82rem" }}>
                      <div style={{ fontWeight: 600 }}>{log.action}</div>
                      <div style={{ color: "#777487", fontSize: "0.76rem" }}>
                        {log.entityType}
                        {log.admin?.name ? ` • ${log.admin.name}` : ""}
                        {" • "}
                        {new Date(log.createdAt).toLocaleString("en-IN")}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </AdminLayout>
  );
}

export default AdminDashboard;
