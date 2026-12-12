import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";

function AdminDashboard() {
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [venueId, setVenueId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");

  const [ticketForm, setTicketForm] = useState({
    eventId: "",
    name: "",
    priceRupees: "",
    totalQuantity: "",
  });

  const [editingEventId, setEditingEventId] = useState("");
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
  });

  const loadAdminData = useCallback(async () => {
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
      setError(
        err.response?.data?.message || "Unable to load admin dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [eventsRes, categoriesRes, venuesRes] = await Promise.all([
          api.get("/events/admin/all"),
          api.get("/categories"),
          api.get("/venues"),
        ]);

        if (active) {
          setEvents(eventsRes.data?.data?.events || []);
          setCategories(categoriesRes.data?.data?.categories || []);
          setVenues(venuesRes.data?.data?.venues || []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || "Unable to load admin dashboard data."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    init();

    return () => {
      active = false;
    };
  }, []);

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      await api.post("/events", {
        title,
        description,
        categoryId,
        venueId,
        startAt,
        endAt,
      });
      setTitle("");
      setDescription("");
      setStartAt("");
      setEndAt("");
      setMessage("Event created successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create event.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async (eventId) => {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await api.patch(`/events/${eventId}/publish`);
      setMessage("Event published successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to publish event.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (eventId) => {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await api.patch(`/events/${eventId}/cancel`);
      setMessage("Event cancelled successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to cancel event.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (eventId) => {
    if (
      submitting ||
      !window.confirm("Are you sure you want to permanently delete this event?")
    ) {
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await api.delete(`/events/${eventId}`);
      setMessage("Event deleted successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete event.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddTicketType = async (e) => {
    e.preventDefault();
    if (submitting || !ticketForm.eventId) return;

    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await api.post(`/events/${ticketForm.eventId}/ticket-types`, {
        name: ticketForm.name,
        pricePaise: Math.round(Number(ticketForm.priceRupees) * 100),
        totalQuantity: Number(ticketForm.totalQuantity),
      });
      setTicketForm({ eventId: "", name: "", priceRupees: "", totalQuantity: "" });
      setMessage("Ticket type added successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add ticket type.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (ev) => {
    setError("");
    setMessage("");
    setEditingEventId(ev.id);
    setEditForm({
      title: ev.title || "",
      description: ev.description || "",
    });
  };

  const handleCancelEdit = () => {
    setEditingEventId("");
    setEditForm({ title: "", description: "" });
  };

  const handleUpdateEvent = async (e) => {
    e.preventDefault();
    if (submitting || !editingEventId) return;

    if (!editForm.title.trim() || !editForm.description.trim()) {
      setError("Title and description are required.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await api.patch(`/events/${editingEventId}`, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
      });
      setEditingEventId("");
      setEditForm({ title: "", description: "" });
      setMessage("Event updated successfully.");
      await loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update event.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <main style={styles.page}>Loading admin dashboard...</main>;
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <Link to="/dashboard" style={styles.link}>
            ← Back to Dashboard
          </Link>
          <h1>Admin Event Management</h1>
        </div>
      </header>

      {error && <p style={styles.error}>{error}</p>}
      {message && <p style={styles.success}>{message}</p>}

      <section style={styles.card}>
        <h2>Create Event</h2>
        <form onSubmit={handleCreateEvent} style={styles.form}>
          <label htmlFor="event-title">Title</label>
          <input
            id="event-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <label htmlFor="event-description">Description</label>
          <textarea
            id="event-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          <label htmlFor="event-category">Category</label>
          <select
            id="event-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
          >
            <option value="">Select category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <label htmlFor="event-venue">Venue</label>
          <select
            id="event-venue"
            value={venueId}
            onChange={(e) => setVenueId(e.target.value)}
            required
          >
            <option value="">Select venue</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>

          <label htmlFor="event-start">Start Date/Time</label>
          <input
            id="event-start"
            type="datetime-local"
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
            required
          />

          <label htmlFor="event-end">End Date/Time</label>
          <input
            id="event-end"
            type="datetime-local"
            value={endAt}
            onChange={(e) => setEndAt(e.target.value)}
            required
          />

          <button type="submit" disabled={submitting} style={styles.button}>
            {submitting ? "Saving..." : "Create Event"}
          </button>
        </form>
      </section>

      <section style={styles.card}>
        <h2>Add Ticket Type</h2>
        <form onSubmit={handleAddTicketType} style={styles.form}>
          <label htmlFor="ticket-event">Event</label>
          <select
            id="ticket-event"
            value={ticketForm.eventId}
            onChange={(e) =>
              setTicketForm((prev) => ({ ...prev, eventId: e.target.value }))
            }
            required
          >
            <option value="">Select event</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>

          <label htmlFor="ticket-name">Ticket Name</label>
          <input
            id="ticket-name"
            value={ticketForm.name}
            onChange={(e) =>
              setTicketForm((prev) => ({ ...prev, name: e.target.value }))
            }
            required
          />

          <label htmlFor="ticket-price">Price (INR)</label>
          <input
            id="ticket-price"
            type="number"
            min="1"
            value={ticketForm.priceRupees}
            onChange={(e) =>
              setTicketForm((prev) => ({ ...prev, priceRupees: e.target.value }))
            }
            required
          />

          <label htmlFor="ticket-qty">Total Quantity</label>
          <input
            id="ticket-qty"
            type="number"
            min="1"
            value={ticketForm.totalQuantity}
            onChange={(e) =>
              setTicketForm((prev) => ({
                ...prev,
                totalQuantity: e.target.value,
              }))
            }
            required
          />

          <button type="submit" disabled={submitting} style={styles.button}>
            Add Ticket Type
          </button>
        </form>
      </section>

      <section style={styles.card}>
        <h2>All Events ({events.length})</h2>
        {events.length === 0 ? (
          <p>No events found.</p>
        ) : (
          events.map((ev) => (
            <div key={ev.id} style={styles.eventRow}>
              <div>
                <strong>{ev.title}</strong> — <span>{ev.status}</span>
              </div>
              <div style={styles.actions}>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleStartEdit(ev)}
                  style={styles.editBtn}
                >
                  Edit
                </button>
                {ev.status === "DRAFT" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handlePublish(ev.id)}
                    style={styles.publishBtn}
                  >
                    Publish
                  </button>
                )}
                {ev.status !== "CANCELLED" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleCancel(ev.id)}
                    style={styles.cancelBtn}
                  >
                    Cancel Event
                  </button>
                )}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDelete(ev.id)}
                  style={styles.cancelBtn}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {editingEventId && (
        <section style={styles.card}>
          <h2>Edit Event</h2>
          <form onSubmit={handleUpdateEvent} style={styles.form}>
            <label htmlFor="edit-event-title">Edit Title</label>
            <input
              id="edit-event-title"
              value={editForm.title}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, title: e.target.value }))
              }
              required
            />

            <label htmlFor="edit-event-description">Edit Description</label>
            <textarea
              id="edit-event-description"
              value={editForm.description}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              required
            />

            <div style={styles.actions}>
              <button type="submit" disabled={submitting} style={styles.button}>
                {submitting ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancelEdit}
                style={styles.cancelBtn}
              >
                Cancel Edit
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: "32px 24px",
    background: "#0b1020",
    color: "#f8fafc",
    fontFamily: "Arial, sans-serif",
  },
  header: { maxWidth: "900px", margin: "0 auto 24px" },
  link: { color: "#c4b5fd", textDecoration: "none" },
  card: {
    maxWidth: "900px",
    margin: "0 auto 20px",
    padding: "24px",
    borderRadius: "12px",
    background: "#131b33",
    border: "1px solid #252d43",
  },
  form: { display: "grid", gap: "10px" },
  button: {
    padding: "12px",
    borderRadius: "8px",
    border: "none",
    background: "#7c3aed",
    color: "white",
    fontWeight: "bold",
    cursor: "pointer",
  },
  eventRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 0",
    borderBottom: "1px solid #252d43",
    gap: "12px",
    flexWrap: "wrap",
  },
  actions: { display: "flex", gap: "8px" },
  editBtn: {
    padding: "8px 12px",
    borderRadius: "6px",
    border: "none",
    background: "#2563eb",
    color: "white",
    cursor: "pointer",
  },
  publishBtn: {
    padding: "8px 12px",
    borderRadius: "6px",
    border: "none",
    background: "#16a34a",
    color: "white",
    cursor: "pointer",
  },
  cancelBtn: {
    padding: "8px 12px",
    borderRadius: "6px",
    border: "none",
    background: "#dc2626",
    color: "white",
    cursor: "pointer",
  },
  error: {
    maxWidth: "900px",
    margin: "0 auto 16px",
    padding: "12px",
    borderRadius: "8px",
    background: "#7f1d1d",
    color: "#fecaca",
  },
  success: {
    maxWidth: "900px",
    margin: "0 auto 16px",
    padding: "12px",
    borderRadius: "8px",
    background: "#14532d",
    color: "#bbf7d0",
  },
};

export default AdminDashboard;
