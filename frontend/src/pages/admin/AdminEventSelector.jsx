import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import AdminLayout from "../../layouts/AdminLayout";
import api from "../../services/api";
import { usePageTitle } from "../../hooks/usePageTitle";
import "./AdminDashboard.css";

export default function AdminEventSelector({ sectionTitle, sectionTab, description }) {
  usePageTitle(`${sectionTitle} | Evently`);
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get("/events/admin/all");
        if (!active) return;
        setEvents(res.data?.data?.events || []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Unable to load events.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter((ev) => ev.title?.toLowerCase().includes(q));
  }, [events, search]);

  return (
    <AdminLayout
      title={sectionTitle}
      subtitle={description}
      breadcrumb={`Admin / ${sectionTitle}`}
    >
      <div className="ad-card" style={{ padding: "18px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px", maxWidth: "360px" }}>
          <Search size={16} color="#777487" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search events"
            placeholder="Search event by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ad-input"
          />
        </div>

        {loading ? (
          <p style={{ color: "#777487" }}>Loading events...</p>
        ) : error ? (
          <p className="ad-alert-error" role="alert">
            {error}
          </p>
        ) : filtered.length === 0 ? (
          <p style={{ color: "#777487" }}>No matching events found.</p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {filtered.map((ev) => (
              <div
                key={ev.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 14px",
                  border: "1px solid #eae8f0",
                  borderRadius: "10px",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{ev.title}</div>
                  <div style={{ fontSize: "0.8rem", color: "#777487" }}>
                    {ev.status} • {new Date(ev.startAt).toLocaleDateString("en-IN")}
                    {ev.venue?.city ? ` • ${ev.venue.city}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  className="ad-btn-primary"
                  onClick={() => navigate(`/admin/events/${ev.id}?tab=${sectionTab}`)}
                >
                  Open {sectionTitle} <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
