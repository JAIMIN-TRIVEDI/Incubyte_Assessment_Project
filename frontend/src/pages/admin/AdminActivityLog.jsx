import { useEffect, useState } from "react";
import AdminLayout from "../../layouts/AdminLayout";
import api from "../../services/api";
import { usePageTitle } from "../../hooks/usePageTitle";
import "./AdminDashboard.css";

const ACTIONS = [
  "EVENT_CREATED",
  "EVENT_UPDATED",
  "EVENT_PUBLISHED",
  "EVENT_CANCELLED",
  "EVENT_DELETED",
  "EVENT_TICKET_TYPE_CREATED",
  "TICKET_CAPACITY_INCREASED",
];

const ENTITY_TYPES = ["Event", "TicketType"];

export default function AdminActivityLog() {
  usePageTitle("Activity Log | Evently");
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadLogs() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: "15" });
        if (actionFilter) params.set("action", actionFilter);
        if (entityFilter) params.set("entityType", entityFilter);

        const res = await api.get(`/admin/audit-logs?${params.toString()}`);
        if (!active) return;
        setLogs(res.data?.data?.logs || []);
        setPagination(res.data?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Unable to load activity logs.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLogs();
    return () => {
      active = false;
    };
  }, [page, actionFilter, entityFilter]);

  return (
    <AdminLayout
      title="Activity Log"
      subtitle="Audit trail of administrative actions across Evently."
      breadcrumb="Admin / Activity Log"
    >
      <div className="ad-card" style={{ padding: "18px" }}>
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
          <select
            aria-label="Filter by action"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="ad-select"
            style={{ maxWidth: "240px" }}
          >
            <option value="">All Actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by entity type"
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
            className="ad-select"
            style={{ maxWidth: "200px" }}
          >
            <option value="">All Entities</option>
            {ENTITY_TYPES.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p style={{ color: "#777487" }}>Loading activity logs...</p>
        ) : error ? (
          <p className="ad-alert-error" role="alert">
            {error}
          </p>
        ) : logs.length === 0 ? (
          <p style={{ color: "#777487" }}>No administrative activity found.</p>
        ) : (
          <>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
                <thead>
                  <tr style={{ textAlign: "left", borderBottom: "1px solid #eae8f0", color: "#777487" }}>
                    <th style={{ padding: "10px 8px" }}>Action</th>
                    <th style={{ padding: "10px 8px" }}>Entity</th>
                    <th style={{ padding: "10px 8px" }}>Administrator</th>
                    <th style={{ padding: "10px 8px" }}>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} style={{ borderBottom: "1px solid #f1eff7" }}>
                      <td style={{ padding: "10px 8px", fontWeight: 600 }}>{log.action}</td>
                      <td style={{ padding: "10px 8px" }}>
                        {log.entityType} {log.entityId ? `(${log.entityId.slice(0, 8)}...)` : ""}
                      </td>
                      <td style={{ padding: "10px 8px" }}>
                        {log.admin?.name || "Admin"} ({log.admin?.email || "—"})
                      </td>
                      <td style={{ padding: "10px 8px", color: "#777487" }}>
                        {new Date(log.createdAt).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px" }}>
              <span style={{ fontSize: "0.82rem", color: "#777487" }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="ad-btn-outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="ad-btn-outline"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
