import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Pencil,
  Play,
  Plus,
  Search,
  Ticket,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import AdminLayout from "../../layouts/AdminLayout";
import api from "../../services/api";
import { usePageTitle } from "../../hooks/usePageTitle";
import {
  DEFAULT_COUNTRY,
  getCitiesByState,
  getIndianStates,
} from "../../utils/indianLocations";
import heroConcertImg from "../../assets/hero-concert.jpg";
import catTheatreImg from "../../assets/cat-theatre.jpg";
import catConferencesImg from "../../assets/cat-conferences.jpg";
import catSportsImg from "../../assets/cat-sports.jpg";
import catComedyImg from "../../assets/cat-comedy.jpg";
import catWorkshopsImg from "../../assets/cat-workshops.jpg";
import "./AdminDashboard.css";

function getCategoryImage(slug = "", title = "") {
  const s = `${slug} ${title}`.toLowerCase();
  if (s.includes("theatre") || s.includes("play")) return catTheatreImg;
  if (s.includes("conference") || s.includes("tech")) return catConferencesImg;
  if (s.includes("sport") || s.includes("cricket") || s.includes("football")) {
    return catSportsImg;
  }
  if (s.includes("comedy") || s.includes("standup")) return catComedyImg;
  if (s.includes("workshop") || s.includes("educational")) {
    return catWorkshopsImg;
  }
  return heroConcertImg;
}

export default function AdminEvents() {
  usePageTitle("Events | Evently Admin");
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [venueId, setVenueId] = useState("");
  const [venueMode, setVenueMode] = useState("existing");
  const [customVenue, setCustomVenue] = useState({
    country: DEFAULT_COUNTRY,
    state: "",
    city: "",
    name: "",
    address: "",
  });
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    eventId: "",
    name: "",
    priceRupees: "",
    totalQuantity: "",
  });

  const [editingEventId, setEditingEventId] = useState("");
  const [editForm, setEditForm] = useState({ title: "", description: "" });
  const [deleteModalEvent, setDeleteModalEvent] = useState(null);

  const indianStates = useMemo(() => getIndianStates(), []);
  const availableCities = useMemo(
    () => getCitiesByState(customVenue.state),
    [customVenue.state]
  );

  const loadData = useCallback(async () => {
    try {
      const [eventsRes, categoriesRes, venuesRes] = await Promise.all([
        api.get("/events/admin/all"),
        api.get("/categories"),
        api.get("/venues"),
      ]);
      setEvents(eventsRes.data?.data?.events || []);
      setCategories(categoriesRes.data?.data?.categories || []);
      setVenues(venuesRes.data?.data?.venues || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await loadData();
    }
    init();
    return () => {
      active = false;
    };
  }, [loadData]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter((ev) => {
        if (q && !ev.title?.toLowerCase().includes(q)) return false;
        if (statusFilter && ev.status !== statusFilter) return false;
        if (categoryFilter && ev.category?.id !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = new Date(a.startAt) - new Date(b.startAt);
        return sortOrder === "asc" ? diff : -diff;
      });
  }, [events, search, statusFilter, categoryFilter, sortOrder]);

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!title.trim() || !description.trim() || !categoryId) {
      setError("Please fill in all required event fields.");
      return;
    }
    if (venueMode === "existing" && !venueId) {
      setError("Please select a venue.");
      return;
    }
    if (
      venueMode === "custom" &&
      (!customVenue.state.trim() ||
        !customVenue.city.trim() ||
        !customVenue.name.trim() ||
        !customVenue.address.trim())
    ) {
      setError("Please fill in state, city, venue name, and complete venue address.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      let resolvedVenueId = venueId;
      if (venueMode === "custom") {
        const venueRes = await api.post("/venues", {
          name: customVenue.name.trim(),
          address: customVenue.address.trim(),
          city: customVenue.city.trim(),
          state: customVenue.state.trim(),
          country: customVenue.country || DEFAULT_COUNTRY,
        });
        const createdVenue = venueRes.data?.data?.venue;
        if (!createdVenue?.id) throw new Error("Failed to resolve created venue.");
        resolvedVenueId = createdVenue.id;
      }

      await api.post("/events", {
        title: title.trim(),
        description: description.trim(),
        categoryId,
        venueId: resolvedVenueId,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
      });

      setTitle("");
      setDescription("");
      setStartAt("");
      setEndAt("");
      setShowCreateForm(false);
      setMessage("Event created successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create event.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddTicketType = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const pricePaise = Math.round(Number(ticketForm.priceRupees) * 100);
    const totalQuantity = Number.parseInt(ticketForm.totalQuantity, 10);

    if (
      !ticketForm.eventId ||
      !ticketForm.name.trim() ||
      Number.isNaN(pricePaise) ||
      pricePaise < 0 ||
      !Number.isInteger(totalQuantity) ||
      totalQuantity <= 0
    ) {
      setError("Please provide valid ticket type details.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await api.post(`/events/${ticketForm.eventId}/ticket-types`, {
        name: ticketForm.name.trim(),
        pricePaise: String(pricePaise),
        totalQuantity,
      });
      setTicketForm({ eventId: "", name: "", priceRupees: "", totalQuantity: "" });
      setTicketModalOpen(false);
      setMessage("Ticket type added successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add ticket type.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async (eventId) => {
    setError("");
    try {
      await api.patch(`/events/${eventId}/publish`);
      setMessage("Event published successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to publish event.");
    }
  };

  const handleCancel = async (eventId) => {
    setError("");
    try {
      await api.patch(`/events/${eventId}/cancel`);
      setMessage("Event cancelled successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to cancel event.");
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingEventId) return;
    setSubmitting(true);
    setError("");
    try {
      await api.patch(`/events/${editingEventId}`, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
      });
      setEditingEventId("");
      setMessage("Event updated successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update event.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModalEvent) return;
    setSubmitting(true);
    setError("");
    try {
      await api.delete(`/events/${deleteModalEvent.id}`);
      setDeleteModalEvent(null);
      setMessage("Event deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete event.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title="Events"
      subtitle="Create, publish, edit, and manage events."
      breadcrumb="Admin / Events"
      actions={
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="ad-btn-outline"
            onClick={() => setTicketModalOpen(true)}
          >
            <Ticket size={15} aria-hidden="true" />
            Add Ticket Type
          </button>
          <button
            type="button"
            className="ad-btn-primary"
            onClick={() => setShowCreateForm((v) => !v)}
          >
            <Plus size={15} aria-hidden="true" />
            {showCreateForm ? "Close Form" : "Create Event"}
          </button>
        </div>
      }
    >
      {error && (
        <p className="ad-alert-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="ad-alert-success" role="status">
          {message}
        </p>
      )}

      {showCreateForm && (
        <section className="ad-card" style={{ padding: "18px", marginBottom: "18px" }}>
          <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>Create New Event</h2>
          <form onSubmit={handleCreateEvent} className="ad-form">
            <div>
              <label className="ad-label" htmlFor="event-title">Event Title</label>
              <input
                id="event-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="ad-input"
              />
            </div>
            <div>
              <label className="ad-label" htmlFor="event-description">Description</label>
              <textarea
                id="event-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="ad-textarea"
              />
            </div>
            <div className="ad-form-row">
              <div>
                <label className="ad-label" htmlFor="event-category">Category</label>
                <select
                  id="event-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  required
                  className="ad-select"
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <label className="ad-label" htmlFor="event-venue" style={{ marginBottom: 0 }}>Venue</label>
                  <button
                    type="button"
                    onClick={() => setVenueMode((p) => (p === "existing" ? "custom" : "existing"))}
                    style={{ background: "none", border: "none", color: "#6D4AFF", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer", padding: 0 }}
                  >
                    {venueMode === "existing" ? "+ Add Custom Indian Venue" : "Use Existing Venue"}
                  </button>
                </div>
                {venueMode === "existing" ? (
                  <select
                    id="event-venue"
                    value={venueId}
                    onChange={(e) => setVenueId(e.target.value)}
                    required
                    className="ad-select"
                  >
                    <option value="">Select venue</option>
                    {venues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.city ? `(${v.city}, ${v.state})` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ display: "grid", gap: "8px", padding: "10px", border: "1px solid #EAE8F0", borderRadius: "10px", background: "#F9F8FD" }}>
                    <input value={customVenue.country} readOnly className="ad-input" aria-label="Country" />
                    <select
                      aria-label="State or Union Territory"
                      value={customVenue.state}
                      onChange={(e) => setCustomVenue((p) => ({ ...p, state: e.target.value, city: "" }))}
                      required
                      className="ad-select"
                    >
                      <option value="">Select state / UT</option>
                      {indianStates.map((st) => (
                        <option key={st.isoCode} value={st.name}>{st.name}</option>
                      ))}
                    </select>
                    <input
                      aria-label="City or Town"
                      list="events-city-options"
                      placeholder={customVenue.state ? "Search or enter city / town" : "Select state first"}
                      value={customVenue.city}
                      onChange={(e) => setCustomVenue((p) => ({ ...p, city: e.target.value }))}
                      disabled={!customVenue.state}
                      required
                      className="ad-input"
                    />
                    <datalist id="events-city-options">
                      {availableCities.map((c) => <option key={c} value={c} />)}
                    </datalist>
                    <input
                      aria-label="Custom Venue Name"
                      placeholder="Venue Name"
                      value={customVenue.name}
                      onChange={(e) => setCustomVenue((p) => ({ ...p, name: e.target.value }))}
                      required
                      className="ad-input"
                    />
                    <input
                      aria-label="Complete Venue Address"
                      placeholder="Complete Venue Address"
                      value={customVenue.address}
                      onChange={(e) => setCustomVenue((p) => ({ ...p, address: e.target.value }))}
                      required
                      className="ad-input"
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="ad-form-row">
              <div>
                <label className="ad-label" htmlFor="event-start">Start Date &amp; Time</label>
                <input
                  id="event-start"
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  required
                  className="ad-input"
                />
              </div>
              <div>
                <label className="ad-label" htmlFor="event-end">End Date &amp; Time</label>
                <input
                  id="event-end"
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  required
                  className="ad-input"
                />
              </div>
            </div>
            <button type="submit" disabled={submitting} className="ad-btn-primary">
              {submitting ? "Creating..." : "Create Event"}
            </button>
          </form>
        </section>
      )}

      {/* Search & Filters */}
      <section className="ad-card" style={{ padding: "18px" }}>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flex: "1 1 220px" }}>
            <Search size={16} color="#777487" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search events by name"
              placeholder="Search events..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ad-input"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ad-select"
            style={{ maxWidth: "160px" }}
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="ad-select"
            style={{ maxWidth: "180px" }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            aria-label="Sort by date"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="ad-select"
            style={{ maxWidth: "160px" }}
          >
            <option value="desc">Newest First</option>
            <option value="asc">Oldest First</option>
          </select>
        </div>

        {loading ? (
          <p style={{ color: "#777487" }}>Loading events...</p>
        ) : filteredEvents.length === 0 ? (
          <p style={{ color: "#777487" }}>No events match the selected filters.</p>
        ) : (
          <div className="ad-event-list">
            {filteredEvents.map((ev) => (
              <article key={ev.id} className="ad-event-row">
                <img
                  src={getCategoryImage(ev.category?.slug, ev.title)}
                  alt={ev.title}
                  className="ad-event-thumb"
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h3 style={{ margin: 0, fontSize: "1rem" }}>{ev.title}</h3>
                    <span className={`ad-badge ad-badge-${(ev.status || "").toLowerCase()}`}>
                      {ev.status}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.82rem", color: "#777487", marginTop: "4px" }}>
                    {ev.category?.name || "Uncategorized"} •{" "}
                    {ev.venue?.name || "Venue TBA"}
                    {ev.venue?.city ? `, ${ev.venue.city}` : ""} •{" "}
                    <Calendar size={12} style={{ verticalAlign: "middle" }} />{" "}
                    {new Date(ev.startAt).toLocaleDateString("en-IN")} •{" "}
                    {ev.ticketTypes?.length ?? 0} ticket types
                  </div>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="ad-btn-primary"
                    onClick={() => navigate(`/admin/events/${ev.id}`)}
                  >
                    Manage Event <ArrowRight size={14} aria-hidden="true" />
                  </button>
                  {ev.status === "DRAFT" && (
                    <button
                      type="button"
                      className="ad-btn-outline"
                      onClick={() => handlePublish(ev.id)}
                    >
                      <Play size={14} aria-hidden="true" /> Publish
                    </button>
                  )}
                  <button
                    type="button"
                    className="ad-btn-outline"
                    onClick={() => {
                      setEditingEventId(ev.id);
                      setEditForm({ title: ev.title, description: ev.description || "" });
                    }}
                  >
                    <Pencil size={14} aria-hidden="true" /> Edit
                  </button>
                  {ev.status !== "CANCELLED" && (
                    <button
                      type="button"
                      className="ad-btn-outline"
                      onClick={() => handleCancel(ev.id)}
                    >
                      <XCircle size={14} aria-hidden="true" /> Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    className="ad-btn-danger"
                    onClick={() => setDeleteModalEvent(ev)}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Edit Event Modal */}
      {editingEventId && (
        <div className="ad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit event">
          <div className="ad-modal">
            <div className="ad-modal-head">
              <h2>Edit Event</h2>
              <button type="button" className="ad-modal-close" onClick={() => setEditingEventId("")}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="ad-form">
              <div>
                <label className="ad-label" htmlFor="edit-title">Title</label>
                <input
                  id="edit-title"
                  value={editForm.title}
                  onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                  required
                  className="ad-input"
                />
              </div>
              <div>
                <label className="ad-label" htmlFor="edit-desc">Description</label>
                <textarea
                  id="edit-desc"
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                  required
                  className="ad-textarea"
                />
              </div>
              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                <button type="button" className="ad-btn-outline" onClick={() => setEditingEventId("")}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="ad-btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalEvent && (
        <div className="ad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Delete event">
          <div className="ad-modal">
            <div className="ad-modal-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <AlertTriangle size={20} color="#dc2626" />
                <h2>Delete Event</h2>
              </div>
              <button type="button" className="ad-modal-close" onClick={() => setDeleteModalEvent(null)}>
                <X size={18} />
              </button>
            </div>
            <p>
              Are you sure you want to delete <strong>{deleteModalEvent.title}</strong>?
            </p>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button type="button" className="ad-btn-outline" onClick={() => setDeleteModalEvent(null)}>
                Keep Event
              </button>
              <button type="button" className="ad-btn-danger" disabled={submitting} onClick={handleDelete}>
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Ticket Type Modal */}
      {ticketModalOpen && (
        <div className="ad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Add ticket type">
          <div className="ad-modal">
            <div className="ad-modal-head">
              <h2>Add Ticket Type</h2>
              <button type="button" className="ad-modal-close" onClick={() => setTicketModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddTicketType} className="ad-form">
              <div>
                <label className="ad-label" htmlFor="ticket-event">Event</label>
                <select
                  id="ticket-event"
                  value={ticketForm.eventId}
                  onChange={(e) => setTicketForm((p) => ({ ...p, eventId: e.target.value }))}
                  required
                  className="ad-select"
                >
                  <option value="">Select draft event</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id} disabled={ev.status !== "DRAFT"}>
                      {ev.title} ({ev.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="ad-label" htmlFor="ticket-name">Ticket Name</label>
                <input
                  id="ticket-name"
                  value={ticketForm.name}
                  onChange={(e) => setTicketForm((p) => ({ ...p, name: e.target.value }))}
                  required
                  className="ad-input"
                />
              </div>
              <div className="ad-form-row">
                <div>
                  <label className="ad-label" htmlFor="ticket-price">Price (₹)</label>
                  <input
                    id="ticket-price"
                    type="number"
                    min="0"
                    value={ticketForm.priceRupees}
                    onChange={(e) => setTicketForm((p) => ({ ...p, priceRupees: e.target.value }))}
                    required
                    className="ad-input"
                  />
                </div>
                <div>
                  <label className="ad-label" htmlFor="ticket-qty">Total Quantity</label>
                  <input
                    id="ticket-qty"
                    type="number"
                    min="1"
                    value={ticketForm.totalQuantity}
                    onChange={(e) => setTicketForm((p) => ({ ...p, totalQuantity: e.target.value }))}
                    required
                    className="ad-input"
                  />
                </div>
              </div>
              <button type="submit" disabled={submitting} className="ad-btn-primary">
                Add Ticket Type
              </button>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
