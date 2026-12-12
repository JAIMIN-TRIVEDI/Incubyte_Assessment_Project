import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

function EventDetails() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(false);
  const [bookingMessage, setBookingMessage] = useState("");

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/events/${eventId}`);
        const eventData = response.data?.data?.event;

        if (!eventData) {
          throw new Error("Event details were not found.");
        }

        setEvent(eventData);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load event details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchEvent();
  }, [eventId]);

  const updateQuantity = (ticketId, quantity, available) => {
    const safeQuantity = Math.max(
      0,
      Math.min(Number(quantity), Math.min(available, 10))
    );

    setQuantities((previous) => ({
      ...previous,
      [ticketId]: safeQuantity,
    }));
  };

  const selectedTickets = event?.ticketTypes?.filter(
    (ticket) => (quantities[ticket.id] || 0) > 0
  ) || [];

  const subtotal = selectedTickets.reduce(
    (total, ticket) =>
      total + Number(ticket.pricePaise) * quantities[ticket.id],
    0
  );

  const formatPrice = (paise) =>
    `?${(Number(paise) / 100).toLocaleString("en-IN")}`;

  const formatDate = (date) =>
    new Date(date).toLocaleString("en-IN", {
      dateStyle: "full",
      timeStyle: "short",
    });

  const handleBooking = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (selectedTickets.length === 0) {
      setBookingMessage("Please select at least one ticket.");
      return;
    }

    try {
      setBooking(true);
      setBookingMessage("");

      const response = await api.post("/bookings", {
        items: selectedTickets.map((ticket) => ({
          ticketTypeId: ticket.id,
          quantity: quantities[ticket.id],
        })),
      });

      const createdBooking =
        response.data?.data?.booking ??
        response.data?.data ??
        response.data?.booking;

      setBookingMessage(
        createdBooking?.bookingReference
          ? `Booking created successfully. Reference: ${createdBooking.bookingReference}`
          : "Booking request completed successfully."
      );
    } catch (err) {
      setBookingMessage(
        err.response?.data?.message ||
        "Unable to create booking. Please try again."
      );
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return <main style={styles.message}>Loading event details...</main>;
  }

  if (error || !event) {
    return (
      <main style={styles.message}>
        <h2>Unable to display event</h2>
        <p>{error || "Event not found."}</p>
        <Link to="/">Return to events</Link>
      </main>
    );
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <Link to="/" style={styles.logo}>Evently.</Link>
        <Link to="/" style={styles.backLink}>? Back to events</Link>
      </header>

      <main style={styles.container}>
        <section style={styles.hero}>
          <span style={styles.category}>{event.category?.name || "Event"}</span>
          <h1>{event.title}</h1>
          <p>{event.description}</p>
        </section>

        <div style={styles.contentGrid}>
          <section>
            <article style={styles.card}>
              <h2>Event Information</h2>
              <p><strong>Starts:</strong> {formatDate(event.startAt)}</p>
              <p><strong>Ends:</strong> {formatDate(event.endAt)}</p>
              <p><strong>Category:</strong> {event.category?.name}</p>
            </article>

            <article style={styles.card}>
              <h2>Venue</h2>
              <h3>{event.venue?.name}</h3>
              <p>{event.venue?.address}</p>
              <p>
                {[
                  event.venue?.city,
                  event.venue?.state,
                  event.venue?.country,
                ].filter(Boolean).join(", ")}
              </p>
              <p>Postal Code: {event.venue?.postalCode}</p>
            </article>

            <article style={styles.card}>
              <h2>Choose Your Tickets</h2>

              {event.ticketTypes?.length ? (
                event.ticketTypes.map((ticket) => {
                  const available = Number(ticket.availableQuantity ?? 0);
                  const quantity = quantities[ticket.id] || 0;

                  return (
                    <div key={ticket.id} style={styles.ticket}>
                      <div>
                        <h3>{ticket.name}</h3>
                        <p style={styles.muted}>{ticket.description}</p>
                        <strong>{formatPrice(ticket.pricePaise)}</strong>
                        <p style={styles.availability}>
                          {available} tickets available
                        </p>
                      </div>

                      <div style={styles.quantityControl}>
                        <button
                          type="button"
                          disabled={quantity <= 0}
                          onClick={() =>
                            updateQuantity(ticket.id, quantity - 1, available)
                          }
                        >
                          -
                        </button>

                        <span>{quantity}</span>

                        <button
                          type="button"
                          disabled={quantity >= Math.min(available, 10)}
                          onClick={() =>
                            updateQuantity(ticket.id, quantity + 1, available)
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p>No ticket types are currently available.</p>
              )}
            </article>
          </section>

          <aside style={styles.summary}>
            <h2>Booking Summary</h2>
            <p>Selected tickets: {selectedTickets.reduce(
              (total, ticket) => total + quantities[ticket.id], 0
            )}</p>

            <div style={styles.total}>
              <span>Subtotal</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>

            <p style={styles.muted}>
              Final availability is checked by the server when you book.
            </p>

            <button
              type="button"
              disabled={booking || selectedTickets.length === 0}
              onClick={handleBooking}
              style={styles.bookButton}
            >
              {booking ? "Creating booking..." : "Continue to Booking"}
            </button>

            {bookingMessage && (
              <p style={styles.bookingMessage}>{bookingMessage}</p>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0b1020",
    color: "#f8fafc",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    padding: "20px 7%",
    display: "flex",
    justifyContent: "space-between",
    borderBottom: "1px solid #283249",
  },
  logo: {
    color: "#a78bfa",
    fontWeight: "bold",
    fontSize: "26px",
    textDecoration: "none",
  },
  backLink: { color: "#c4b5fd", textDecoration: "none" },
  container: { maxWidth: "1150px", margin: "auto", padding: "35px 22px" },
  hero: {
    padding: "38px",
    borderRadius: "16px",
    background: "linear-gradient(120deg, #312e81, #581c87)",
    marginBottom: "28px",
  },
  category: {
    background: "#ffffff25",
    padding: "7px 12px",
    borderRadius: "20px",
    fontSize: "13px",
  },
  contentGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.7fr) minmax(250px, 1fr)",
    gap: "22px",
    alignItems: "start",
  },
  card: {
    padding: "25px",
    background: "#151c2e",
    border: "1px solid #283249",
    borderRadius: "13px",
    marginBottom: "20px",
  },
  ticket: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    padding: "18px 0",
    borderBottom: "1px solid #374151",
  },
  muted: { color: "#94a3b8", fontSize: "13px" },
  availability: { color: "#86efac", fontSize: "12px" },
  quantityControl: { display: "flex", alignItems: "center", gap: "13px" },
  summary: {
    padding: "25px",
    background: "#151c2e",
    border: "1px solid #283249",
    borderRadius: "13px",
    position: "sticky",
    top: "20px",
  },
  total: {
    display: "flex",
    justifyContent: "space-between",
    borderTop: "1px solid #374151",
    paddingTop: "18px",
    marginTop: "20px",
    fontSize: "18px",
  },
  bookButton: {
    width: "100%",
    padding: "14px",
    background: "#7c3aed",
    color: "white",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    marginTop: "15px",
  },
  bookingMessage: { color: "#c4b5fd", lineHeight: 1.5 },
  message: { padding: "50px", color: "#f8fafc", background: "#0b1020", minHeight: "100vh" },
};

export default EventDetails;
