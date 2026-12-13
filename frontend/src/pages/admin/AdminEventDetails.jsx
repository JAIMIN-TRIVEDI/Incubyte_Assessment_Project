import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Eye,
  Plus,
  RefreshCw,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../layouts/AdminLayout";
import api from "../../services/api";
import { usePageTitle } from "../../hooks/usePageTitle";
import { downloadCsv } from "../../utils/csvExport";
import "./AdminDashboard.css";
import "./AdminEventDetails.css";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "tickets", label: "Tickets" },
  { id: "bookings", label: "Bookings & Attendees" },
  { id: "payments", label: "Payments & Revenue" },
  { id: "analytics", label: "Analytics" },
  { id: "settings", label: "Event Settings" },
];

function formatInr(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString("en-IN")}`;
}

function formatDateTimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function AdminEventDetails() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some((t) => t.id === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "overview";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [actionErr, setActionErr] = useState("");

  // Bookings tab state
  const [bookingsData, setBookingsData] = useState({ bookings: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatus, setBookingStatus] = useState("");
  const [bookingSort, setBookingSort] = useState("desc");
  const [bookingPage, setBookingPage] = useState(1);
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Payments tab state
  const [paymentsData, setPaymentsData] = useState({
    summary: { grossCollectedPaise: "0", refundedPaise: "0", netCollectedPaise: "0" },
    payments: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentPage, setPaymentPage] = useState(1);

  // Analytics tab state
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [granularity, setGranularity] = useState("daily");

  // Tickets & Settings state
  const [ticketForm, setTicketForm] = useState({ name: "", description: "", priceRupees: "", totalQuantity: "" });
  const [addSeatsCount, setAddSeatsCount] = useState("");
  const [venues, setVenues] = useState([]);
  const [settingsForm, setSettingsForm] = useState({ title: "", description: "", venueId: "", startAt: "", endAt: "" });
  const [submitting, setSubmitting] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // "cancel" | "delete" | null

  const eventTitle = overview?.event?.title || "Event Details";
  usePageTitle(`${eventTitle} | Evently Admin`);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ovRes, venRes] = await Promise.all([
        api.get(`/admin/events/${eventId}/overview`),
        api.get("/venues").catch(() => null),
      ]);
      const data = ovRes.data?.data || null;
      setOverview(data);
      setVenues(venRes?.data?.data?.venues || []);
      if (data?.event) {
        setSettingsForm({
          title: data.event.title || "",
          description: data.event.description || "",
          venueId: data.event.venue?.id || "",
          startAt: formatDateTimeLocal(data.event.startAt),
          endAt: formatDateTimeLocal(data.event.endAt),
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load event details.");
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await loadOverview();
    }
    init();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(bookingPage),
        limit: "15",
        sort: bookingSort,
      });
      if (bookingSearch.trim()) params.set("search", bookingSearch.trim());
      if (bookingStatus) params.set("status", bookingStatus);
      const res = await api.get(`/admin/events/${eventId}/bookings?${params.toString()}`);
      setBookingsData(res.data?.data || { bookings: [], pagination: { page: 1, totalPages: 1, total: 0 } });
    } catch (err) {
      setActionErr(err.response?.data?.message || "Unable to load bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }, [eventId, bookingPage, bookingSearch, bookingStatus, bookingSort]);

  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true);
    try {
      const res = await api.get(`/admin/events/${eventId}/payments?page=${paymentPage}&limit=15`);
      setPaymentsData(
        res.data?.data || {
          summary: { grossCollectedPaise: "0", refundedPaise: "0", netCollectedPaise: "0" },
          payments: [],
          pagination: { page: 1, totalPages: 1, total: 0 },
        }
      );
    } catch (err) {
      setActionErr(err.response?.data?.message || "Unable to load payments.");
    } finally {
      setPaymentsLoading(false);
    }
  }, [eventId, paymentPage]);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const res = await api.get(`/admin/events/${eventId}/analytics?granularity=${granularity}`);
      setAnalytics(res.data?.data || null);
    } catch (err) {
      setActionErr(err.response?.data?.message || "Unable to load analytics.");
    } finally {
      setAnalyticsLoading(false);
    }
  }, [eventId, granularity]);

  useEffect(() => {
    let active = true;
    async function initTab() {
      if (!active) return;
      if (activeTab === "bookings") await loadBookings();
      if (activeTab === "payments") await loadPayments();
      if (activeTab === "analytics") await loadAnalytics();
    }
    initTab();
    return () => {
      active = false;
    };
  }, [activeTab, loadBookings, loadPayments, loadAnalytics]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const handleCreateTicketType = async (e) => {
    e.preventDefault();
    const pricePaise = Math.round(Number(ticketForm.priceRupees) * 100);
    const totalQuantity = Number.parseInt(ticketForm.totalQuantity, 10);
    if (!ticketForm.name.trim() || Number.isNaN(pricePaise) || pricePaise < 0 || !Number.isInteger(totalQuantity) || totalQuantity <= 0) {
      setActionErr("Please provide valid ticket type details.");
      return;
    }
    setSubmitting(true);
    setActionErr("");
    setActionMsg("");
    try {
      await api.post(`/events/${eventId}/ticket-types`, {
        name: ticketForm.name.trim(),
        description: ticketForm.description.trim() || undefined,
        pricePaise: String(pricePaise),
        totalQuantity,
      });
      setTicketForm({ name: "", description: "", priceRupees: "", totalQuantity: "" });
      setActionMsg("Ticket type created successfully.");
      await loadOverview();
    } catch (err) {
      setActionErr(err.response?.data?.message || "Unable to create ticket type.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSeats = async (e) => {
    e.preventDefault();
    const seats = Number.parseInt(addSeatsCount, 10);
    if (!Number.isInteger(seats) || seats <= 0) {
      setActionErr("Seats to add must be a positive integer.");
      return;
    }
    setSubmitting(true);
    setActionErr("");
    setActionMsg("");
    try {
      await api.post(`/events/${eventId}/add-seats`, { seats });
      setAddSeatsCount("");
      setActionMsg(`Added ${seats} seats successfully.`);
      await loadOverview();
    } catch (err) {
      setActionErr(err.response?.data?.message || "Unable to add seats.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setActionErr("");
    setActionMsg("");
    try {
      await api.patch(`/events/${eventId}`, {
        title: settingsForm.title.trim(),
        description: settingsForm.description.trim(),
        venueId: settingsForm.venueId || undefined,
        startAt: settingsForm.startAt ? new Date(settingsForm.startAt).toISOString() : undefined,
        endAt: settingsForm.endAt ? new Date(settingsForm.endAt).toISOString() : undefined,
      });
      setActionMsg("Event settings updated successfully.");
      await loadOverview();
    } catch (err) {
      setActionErr(err.response?.data?.message || "Unable to update event settings.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmEventAction = async () => {
    if (!confirmAction) return;
    setSubmitting(true);
    setActionErr("");
    try {
      if (confirmAction === "cancel") {
        await api.patch(`/events/${eventId}/cancel`);
        setConfirmAction(null);
        setActionMsg("Event cancelled successfully.");
        await loadOverview();
      } else if (confirmAction === "delete") {
        await api.delete(`/events/${eventId}`);
        setConfirmAction(null);
        navigate("/admin/events");
      }
    } catch (err) {
      setActionErr(err.response?.data?.message || `Unable to ${confirmAction} event.`);
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const exportAttendeesCsv = () => {
    const slug = (overview?.event?.slug || "event").replace(/[^a-z0-9-_]/gi, "-");
    const dateStr = new Date().toISOString().slice(0, 10);
    const headers = ["Booking Reference", "Customer Name", "Customer Email", "Status", "Payment Status", "Tickets", "Amount (INR)", "Created At"];
    const rows = bookingsData.bookings.map((b) => [
      b.bookingReference,
      b.customer?.name || "",
      b.customer?.email || "",
      b.status,
      b.paymentStatus || "",
      b.items.map((i) => `${i.ticketTypeName} x${i.quantity}`).join("; "),
      (Number(b.totalAmountPaise || 0) / 100).toFixed(2),
      new Date(b.createdAt).toISOString(),
    ]);
    downloadCsv(`${slug}-attendees-${dateStr}.csv`, headers, rows);
  };

  const exportPaymentsCsv = () => {
    const slug = (overview?.event?.slug || "event").replace(/[^a-z0-9-_]/gi, "-");
    const dateStr = new Date().toISOString().slice(0, 10);
    const headers = ["Payment ID", "Booking Reference", "Status", "Amount (INR)", "Razorpay Order ID", "Razorpay Payment ID", "Refund Status", "Created At"];
    const rows = paymentsData.payments.map((p) => [
      p.id,
      p.bookingReference,
      p.status,
      (Number(p.amountPaise || 0) / 100).toFixed(2),
      p.gatewayOrderId || "",
      p.gatewayPaymentId || "",
      p.refunds?.map((r) => r.status).join("; ") || "NONE",
      new Date(p.createdAt).toISOString(),
    ]);
    downloadCsv(`${slug}-payments-${dateStr}.csv`, headers, rows);
  };

  const ev = overview?.event;
  const inv = overview?.inventory;
  const bks = overview?.bookings;
  const fin = overview?.financials;

  return (
    <AdminLayout
      title={ev?.title || "Event Details"}
      subtitle={
        ev
          ? `${ev.venue?.name || "Venue TBA"}${ev.venue?.city ? `, ${ev.venue.city}` : ""} • ${new Date(ev.startAt).toLocaleDateString("en-IN")}`
          : "Loading event..."
      }
      breadcrumb={`Admin / Events / ${ev?.title || eventId}`}
      actions={
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <Link to="/admin/events" className="ad-btn-outline" style={{ textDecoration: "none" }}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to Events
          </Link>
          <button type="button" className="ad-btn-outline" onClick={loadOverview}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="aed-panel">Loading event workspace...</div>
      ) : error ? (
        <div className="ad-alert-error" role="alert">
          {error}
        </div>
      ) : (
        <>
          {actionErr && <p className="ad-alert-error" role="alert">{actionErr}</p>}
          {actionMsg && <p className="ad-alert-success" role="status">{actionMsg}</p>}

          {/* Compact Event KPIs */}
          <section className="aed-kpi-grid" aria-label="Event summary KPIs">
            <div className="aed-kpi-card">
              <div className="aed-kpi-label">Total Capacity</div>
              <div className="aed-kpi-val">{inv?.ticketCapacity ?? 0}</div>
            </div>
            <div className="aed-kpi-card">
              <div className="aed-kpi-label">Tickets Sold</div>
              <div className="aed-kpi-val">{inv?.soldTickets ?? 0}</div>
            </div>
            <div className="aed-kpi-card">
              <div className="aed-kpi-label">Reserved</div>
              <div className="aed-kpi-val">{inv?.reservedTickets ?? 0}</div>
            </div>
            <div className="aed-kpi-card">
              <div className="aed-kpi-label">Remaining</div>
              <div className="aed-kpi-val">{inv?.remainingTickets ?? 0}</div>
            </div>
            <div className="aed-kpi-card">
              <div className="aed-kpi-label">Total Bookings</div>
              <div className="aed-kpi-val">{bks?.totalBookings ?? 0}</div>
            </div>
            <div className="aed-kpi-card">
              <div className="aed-kpi-label">Net Revenue</div>
              <div className="aed-kpi-val">{formatInr(fin?.netCollectedRevenuePaise)}</div>
            </div>
          </section>

          {/* 6 Section Tabs */}
          <nav className="aed-tabs" aria-label="Event management sections" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                className={`aed-tab ${activeTab === t.id ? "active" : ""}`}
                onClick={() => handleTabChange(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          {/* 1. OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="aed-grid-2">
              <section className="aed-panel">
                <h2 style={{ marginTop: 0, fontSize: "1rem" }}>Event Details</h2>
                <p style={{ fontSize: "0.88rem", color: "#201d32" }}>{ev.description}</p>
                <div style={{ display: "grid", gap: "6px", fontSize: "0.84rem", color: "#777487" }}>
                  <div><strong>Status:</strong> {ev.status}</div>
                  <div><strong>Category:</strong> {ev.category?.name || "—"}</div>
                  <div><strong>Venue:</strong> {ev.venue?.name} — {ev.venue?.address}, {ev.venue?.city}, {ev.venue?.state}</div>
                  <div><strong>Schedule:</strong> {new Date(ev.startAt).toLocaleString("en-IN")} to {new Date(ev.endAt).toLocaleString("en-IN")}</div>
                  <div><strong>Created:</strong> {new Date(ev.createdAt).toLocaleString("en-IN")}</div>
                </div>
              </section>
              <section className="aed-panel">
                <h2 style={{ marginTop: 0, fontSize: "1rem" }}>Sales &amp; Financial Summary</h2>
                <div style={{ display: "grid", gap: "8px", fontSize: "0.86rem" }}>
                  <div><strong>Confirmed Bookings:</strong> {bks?.confirmedBookings ?? 0}</div>
                  <div><strong>Pending Bookings:</strong> {bks?.pendingBookings ?? 0}</div>
                  <div><strong>Cancelled / Expired:</strong> {bks?.cancelledBookings ?? 0} / {bks?.expiredBookings ?? 0}</div>
                  <div><strong>Gross Booking Value:</strong> {formatInr(fin?.grossBookingValuePaise)}</div>
                  <div><strong>Collected Revenue:</strong> {formatInr(fin?.successfulCollectedRevenuePaise)}</div>
                  <div><strong>Refunded Amount:</strong> {formatInr(fin?.refundedAmountPaise)}</div>
                  <div><strong>Net Collected Revenue:</strong> {formatInr(fin?.netCollectedRevenuePaise)}</div>
                </div>
              </section>
            </div>
          )}

          {/* 2. TICKETS TAB */}
          {activeTab === "tickets" && (
            <div style={{ display: "grid", gap: "16px" }}>
              <section className="aed-panel">
                <h2 style={{ marginTop: 0, fontSize: "1rem" }}>Ticket Types</h2>
                <div className="aed-table-wrap">
                  <table className="aed-table">
                    <thead>
                      <tr>
                        <th>Ticket Type</th>
                        <th>Price</th>
                        <th>Total</th>
                        <th>Sold</th>
                        <th>Reserved</th>
                        <th>Remaining</th>
                        <th>Active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(ev.ticketTypes || []).map((tt) => (
                        <tr key={tt.id}>
                          <td>
                            <strong>{tt.name}</strong>
                            {tt.description && <div style={{ fontSize: "0.76rem", color: "#777487" }}>{tt.description}</div>}
                          </td>
                          <td>{formatInr(tt.pricePaise)}</td>
                          <td>{tt.totalQuantity}</td>
                          <td>{tt.soldQuantity}</td>
                          <td>{tt.reservedQuantity}</td>
                          <td>{Math.max(0, tt.totalQuantity - tt.soldQuantity - tt.reservedQuantity)}</td>
                          <td>{tt.isActive ? "Active" : "Inactive"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {ev.status !== "DRAFT" && (
                  <p style={{ fontSize: "0.82rem", color: "#b45309", marginTop: "12px", marginBottom: 0 }}>
                    Event is {ev.status}. Ticket pricing is locked and new ticket types can only be created while DRAFT.
                  </p>
                )}
              </section>

              <div className="aed-grid-2">
                <section className="aed-panel">
                  <h3 style={{ marginTop: 0, fontSize: "0.95rem" }}>Create Ticket Type (DRAFT Only)</h3>
                  <form onSubmit={handleCreateTicketType} className="ad-form">
                    <input
                      aria-label="Ticket Name"
                      placeholder="Ticket name (e.g., VIP)"
                      value={ticketForm.name}
                      onChange={(e) => setTicketForm((p) => ({ ...p, name: e.target.value }))}
                      disabled={ev.status !== "DRAFT"}
                      required
                      className="ad-input"
                    />
                    <div className="ad-form-row">
                      <input
                        aria-label="Ticket Price (₹)"
                        type="number"
                        min="0"
                        placeholder="Price (₹)"
                        value={ticketForm.priceRupees}
                        onChange={(e) => setTicketForm((p) => ({ ...p, priceRupees: e.target.value }))}
                        disabled={ev.status !== "DRAFT"}
                        required
                        className="ad-input"
                      />
                      <input
                        aria-label="Ticket Quantity"
                        type="number"
                        min="1"
                        placeholder="Quantity"
                        value={ticketForm.totalQuantity}
                        onChange={(e) => setTicketForm((p) => ({ ...p, totalQuantity: e.target.value }))}
                        disabled={ev.status !== "DRAFT"}
                        required
                        className="ad-input"
                      />
                    </div>
                    <button type="submit" disabled={ev.status !== "DRAFT" || submitting} className="ad-btn-primary">
                      <Plus size={14} /> Add Ticket Type
                    </button>
                  </form>
                </section>

                <section className="aed-panel">
                  <h3 style={{ marginTop: 0, fontSize: "0.95rem" }}>Increase Capacity</h3>
                  <form onSubmit={handleAddSeats} className="ad-form">
                    <input
                      aria-label="Additional Seats"
                      type="number"
                      min="1"
                      placeholder="Number of seats to add"
                      value={addSeatsCount}
                      onChange={(e) => setAddSeatsCount(e.target.value)}
                      required
                      className="ad-input"
                    />
                    <button type="submit" disabled={submitting} className="ad-btn-primary">
                      Add Seats
                    </button>
                  </form>
                </section>
              </div>
            </div>
          )}

          {/* 3. BOOKINGS & ATTENDEES TAB (VIEW-ONLY) */}
          {activeTab === "bookings" && (
            <section className="aed-panel">
              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", flex: 1 }}>
                  <input
                    aria-label="Search bookings"
                    placeholder="Search reference, name, or email..."
                    value={bookingSearch}
                    onChange={(e) => { setBookingSearch(e.target.value); setBookingPage(1); }}
                    className="ad-input"
                    style={{ maxWidth: "260px" }}
                  />
                  <select
                    aria-label="Filter booking status"
                    value={bookingStatus}
                    onChange={(e) => { setBookingStatus(e.target.value); setBookingPage(1); }}
                    className="ad-select"
                    style={{ maxWidth: "160px" }}
                  >
                    <option value="">All Statuses</option>
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="PENDING">PENDING</option>
                    <option value="CANCELLED">CANCELLED</option>
                    <option value="EXPIRED">EXPIRED</option>
                  </select>
                  <select
                    aria-label="Sort bookings"
                    value={bookingSort}
                    onChange={(e) => setBookingSort(e.target.value)}
                    className="ad-select"
                    style={{ maxWidth: "150px" }}
                  >
                    <option value="desc">Newest First</option>
                    <option value="asc">Oldest First</option>
                  </select>
                </div>
                <button type="button" className="ad-btn-outline" onClick={exportAttendeesCsv} disabled={bookingsData.bookings.length === 0}>
                  <Download size={14} /> Export CSV
                </button>
              </div>

              {bookingsLoading ? (
                <p style={{ color: "#777487" }}>Loading bookings...</p>
              ) : bookingsData.bookings.length === 0 ? (
                <p style={{ color: "#777487" }}>No bookings found for this event.</p>
              ) : (
                <>
                  <div className="aed-table-wrap">
                    <table className="aed-table">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Customer</th>
                          <th>Tickets</th>
                          <th>Amount</th>
                          <th>Booking Status</th>
                          <th>Payment</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookingsData.bookings.map((b) => (
                          <tr key={b.id}>
                            <td><strong>{b.bookingReference}</strong></td>
                            <td>
                              <div>{b.customer?.name}</div>
                              <div style={{ fontSize: "0.76rem", color: "#777487" }}>{b.customer?.email}</div>
                            </td>
                            <td>{b.items.reduce((s, i) => s + i.quantity, 0)}</td>
                            <td>{formatInr(b.totalAmountPaise)}</td>
                            <td>{b.status}</td>
                            <td>{b.paymentStatus || "—"}</td>
                            <td>
                              <button type="button" className="ad-btn-outline" onClick={() => setSelectedBooking(b)}>
                                <Eye size={13} /> View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px" }}>
                    <span style={{ fontSize: "0.82rem", color: "#777487" }}>
                      Page {bookingsData.pagination.page} of {bookingsData.pagination.totalPages} ({bookingsData.pagination.total} bookings)
                    </span>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="button" className="ad-btn-outline" disabled={bookingPage <= 1} onClick={() => setBookingPage((p) => p - 1)}>Previous</button>
                      <button type="button" className="ad-btn-outline" disabled={bookingPage >= bookingsData.pagination.totalPages} onClick={() => setBookingPage((p) => p + 1)}>Next</button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* 4. PAYMENTS & REVENUE TAB */}
          {activeTab === "payments" && (
            <section className="aed-panel">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "10px" }}>
                <div style={{ display: "flex", gap: "18px", fontSize: "0.88rem", flexWrap: "wrap" }}>
                  <span>Gross Collected: <strong>{formatInr(paymentsData.summary.grossCollectedPaise)}</strong></span>
                  <span>Refunded: <strong>{formatInr(paymentsData.summary.refundedPaise)}</strong></span>
                  <span>Net Collected: <strong>{formatInr(paymentsData.summary.netCollectedPaise)}</strong></span>
                </div>
                <button type="button" className="ad-btn-outline" onClick={exportPaymentsCsv} disabled={paymentsData.payments.length === 0}>
                  <Download size={14} /> Export CSV
                </button>
              </div>
              {paymentsLoading ? (
                <p style={{ color: "#777487" }}>Loading payments...</p>
              ) : paymentsData.payments.length === 0 ? (
                <p style={{ color: "#777487" }}>No payment records found.</p>
              ) : (
                <>
                  <div className="aed-table-wrap">
                    <table className="aed-table">
                      <thead>
                        <tr>
                          <th>Payment ID</th>
                          <th>Booking Ref</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Razorpay Order</th>
                          <th>Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentsData.payments.map((p) => (
                          <tr key={p.id}>
                            <td>{p.id.slice(0, 8)}...</td>
                            <td>{p.bookingReference}</td>
                            <td>{formatInr(p.amountPaise)}</td>
                            <td>{p.status}</td>
                            <td>{p.gatewayOrderId || "—"}</td>
                            <td>{new Date(p.createdAt).toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px" }}>
                    <span style={{ fontSize: "0.82rem", color: "#777487" }}>
                      Page {paymentsData.pagination.page} of {paymentsData.pagination.totalPages}
                    </span>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="button" className="ad-btn-outline" disabled={paymentPage <= 1} onClick={() => setPaymentPage((p) => p - 1)}>Previous</button>
                      <button type="button" className="ad-btn-outline" disabled={paymentPage >= paymentsData.pagination.totalPages} onClick={() => setPaymentPage((p) => p + 1)}>Next</button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* 5. ANALYTICS TAB */}
          {activeTab === "analytics" && (
            <section className="aed-panel">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h2 style={{ margin: 0, fontSize: "1rem" }}>Event Analytics</h2>
                <select
                  aria-label="Analytics granularity"
                  value={granularity}
                  onChange={(e) => setGranularity(e.target.value)}
                  className="ad-select"
                  style={{ maxWidth: "160px" }}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              {analyticsLoading ? (
                <p style={{ color: "#777487" }}>Loading analytics...</p>
              ) : !analytics ? (
                <p style={{ color: "#777487" }}>No analytics data available.</p>
              ) : (
                <div style={{ display: "grid", gap: "16px" }}>
                  <div style={{ display: "flex", gap: "20px", flexWrap: "wrap", fontSize: "0.9rem" }}>
                    <div>Sold Occupancy: <strong>{analytics.occupancyRatePercent}%</strong></div>
                    <div>Reserved Inventory: <strong>{analytics.reservedRatePercent}%</strong></div>
                  </div>
                  <div>
                    <h3 style={{ fontSize: "0.92rem", marginBottom: "8px" }}>Trends ({analytics.granularity})</h3>
                    {(analytics.trends || []).length === 0 ? (
                      <p style={{ color: "#777487", fontSize: "0.85rem" }}>No booking trends yet.</p>
                    ) : (
                      <div className="aed-table-wrap">
                        <table className="aed-table">
                          <thead>
                            <tr>
                              <th>Period</th>
                              <th>Bookings</th>
                              <th>Tickets Sold</th>
                              <th>Cancellations</th>
                              <th>Revenue</th>
                            </tr>
                          </thead>
                          <tbody>
                            {analytics.trends.map((row) => (
                              <tr key={row.date}>
                                <td>{row.date}</td>
                                <td>{row.bookings}</td>
                                <td>{row.ticketsSold}</td>
                                <td>{row.cancellations}</td>
                                <td>{formatInr(row.revenuePaise)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 6. EVENT SETTINGS TAB */}
          {activeTab === "settings" && (
            <div style={{ display: "grid", gap: "16px" }}>
              <section className="aed-panel">
                <h2 style={{ marginTop: 0, fontSize: "1rem" }}>Event Settings</h2>
                {ev.status === "PUBLISHED" && (
                  <p style={{ fontSize: "0.82rem", color: "#b45309", background: "#fef3c7", padding: "8px 12px", borderRadius: "8px" }}>
                    Warning: Customers may already have bookings for this published event. Changing the schedule or venue affects existing attendees.
                  </p>
                )}
                <form onSubmit={handleSaveSettings} className="ad-form">
                  <div>
                    <label className="ad-label" htmlFor="set-title">Event Title</label>
                    <input id="set-title" value={settingsForm.title} onChange={(e) => setSettingsForm((p) => ({ ...p, title: e.target.value }))} required className="ad-input" />
                  </div>
                  <div>
                    <label className="ad-label" htmlFor="set-desc">Description</label>
                    <textarea id="set-desc" rows={3} value={settingsForm.description} onChange={(e) => setSettingsForm((p) => ({ ...p, description: e.target.value }))} required className="ad-textarea" />
                  </div>
                  <div>
                    <label className="ad-label" htmlFor="set-venue">Venue</label>
                    <select id="set-venue" value={settingsForm.venueId} onChange={(e) => setSettingsForm((p) => ({ ...p, venueId: e.target.value }))} className="ad-select">
                      {venues.map((v) => (
                        <option key={v.id} value={v.id}>{v.name} ({v.city})</option>
                      ))}
                    </select>
                  </div>
                  <div className="ad-form-row">
                    <div>
                      <label className="ad-label" htmlFor="set-start">Start Date &amp; Time</label>
                      <input id="set-start" type="datetime-local" value={settingsForm.startAt} onChange={(e) => setSettingsForm((p) => ({ ...p, startAt: e.target.value }))} className="ad-input" />
                    </div>
                    <div>
                      <label className="ad-label" htmlFor="set-end">End Date &amp; Time</label>
                      <input id="set-end" type="datetime-local" value={settingsForm.endAt} onChange={(e) => setSettingsForm((p) => ({ ...p, endAt: e.target.value }))} className="ad-input" />
                    </div>
                  </div>
                  <button type="submit" disabled={submitting} className="ad-btn-primary">
                    Save Settings
                  </button>
                </form>
              </section>

              <section className="aed-panel" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {ev.status !== "CANCELLED" && (
                  <button type="button" className="ad-btn-outline" onClick={() => setConfirmAction("cancel")}>
                    <XCircle size={15} /> Cancel Event
                  </button>
                )}
                <button type="button" className="ad-btn-danger" onClick={() => setConfirmAction("delete")}>
                  <Trash2 size={15} /> Delete Event
                </button>
              </section>
            </div>
          )}
        </>
      )}

      {/* Booking Detail Modal (View-Only) */}
      {selectedBooking && (
        <div className="ad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Booking details">
          <div className="ad-modal">
            <div className="ad-modal-head">
              <h2>Booking {selectedBooking.bookingReference}</h2>
              <button type="button" className="ad-modal-close" onClick={() => setSelectedBooking(null)}><X size={18} /></button>
            </div>
            <div style={{ display: "grid", gap: "8px", fontSize: "0.86rem" }}>
              <div><strong>Customer:</strong> {selectedBooking.customer?.name} ({selectedBooking.customer?.email})</div>
              <div><strong>Status:</strong> {selectedBooking.status}</div>
              <div><strong>Payment Status:</strong> {selectedBooking.paymentStatus || "—"}</div>
              <div><strong>Total:</strong> {formatInr(selectedBooking.totalAmountPaise)}</div>
              <div><strong>Items:</strong> {selectedBooking.items.map((i) => `${i.ticketTypeName} × ${i.quantity}`).join(", ")}</div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal for Cancel / Delete Event */}
      {confirmAction && (
        <div className="ad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm event action">
          <div className="ad-modal">
            <div className="ad-modal-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <AlertTriangle size={20} color="#dc2626" />
                <h2>{confirmAction === "cancel" ? "Cancel Event" : "Delete Event"}</h2>
              </div>
              <button type="button" className="ad-modal-close" onClick={() => setConfirmAction(null)}><X size={18} /></button>
            </div>
            <p>
              Are you sure you want to {confirmAction} <strong>{ev?.title}</strong>?
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button type="button" className="ad-btn-outline" onClick={() => setConfirmAction(null)}>Keep Event</button>
              <button type="button" className="ad-btn-danger" disabled={submitting} onClick={handleConfirmEventAction}>
                Yes, {confirmAction === "cancel" ? "Cancel" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
