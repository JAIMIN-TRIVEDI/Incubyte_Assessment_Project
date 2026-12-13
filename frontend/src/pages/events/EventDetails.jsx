import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  FileText,
  Info,
  LayoutGrid,
  MapPin,
  Menu,
  Shield,
  ShoppingCart,
  Ticket,
  User,
  X,
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/useAuth";
import { usePageTitle } from "../../hooks/usePageTitle";
import EventlyLogo from "../../components/EventlyLogo";
import heroConcertImg from "../../assets/hero-concert.jpg";
import "./EventDetails.css";

const CATEGORY_GRADIENTS = {
  music: "linear-gradient(135deg, #2d1669 0%, #6d4aff 55%, #a78bfa 100%)",
  concert: "linear-gradient(135deg, #2d1669 0%, #6d4aff 55%, #a78bfa 100%)",
  theatre: "linear-gradient(135deg, #5b1831 0%, #9d174d 55%, #f472b6 100%)",
  workshop: "linear-gradient(135deg, #1e293b 0%, #334155 55%, #64748b 100%)",
  sport: "linear-gradient(135deg, #064e3b 0%, #059669 55%, #34d399 100%)",
  default: "linear-gradient(135deg, #111027 0%, #4f35d8 60%, #a78bfa 100%)",
};

function isConcertCategory(slug = "", name = "") {
  const combined = `${slug} ${name}`.toLowerCase();
  return combined.includes("music") || combined.includes("concert");
}

function getHeroGradient(slug = "", name = "") {
  const combined = `${slug} ${name}`.toLowerCase();
  for (const key of Object.keys(CATEGORY_GRADIENTS)) {
    if (key !== "default" && combined.includes(key)) {
      return CATEGORY_GRADIENTS[key];
    }
  }
  return CATEGORY_GRADIENTS.default;
}

function EventDetails() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  usePageTitle(
    event?.title ? `${event.title} | Evently` : "Event Details | Evently"
  );
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(false);
  const [bookingMessage, setBookingMessage] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await api.get(`/events/${eventId}`);
        setEvent(response.data?.data?.event || null);
      } catch (err) {
        console.error("Event details error:", err);
        setError(
          err.response?.data?.message || "Unable to load event details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchEvent();
  }, [eventId]);

  const updateQuantity = (ticketTypeId, nextValue, maxAvailable) => {
    const clamped = Math.max(0, Math.min(nextValue, maxAvailable));
    setQuantities((prev) => ({
      ...prev,
      [ticketTypeId]: clamped,
    }));
  };

  const selectedTickets = (event?.ticketTypes || []).filter(
    (ticket) => (quantities[ticket.id] || 0) > 0
  );

  const totalSelectedCount = selectedTickets.reduce(
    (sum, ticket) => sum + (quantities[ticket.id] || 0),
    0
  );

  const totalPaise = selectedTickets.reduce(
    (sum, ticket) =>
      sum + Number(ticket.pricePaise) * (quantities[ticket.id] || 0),
    0
  );

  const formatPrice = (paise) =>
    `₹${(Number(paise) / 100).toLocaleString("en-IN")}`;

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const formatTime = (date) =>
    new Date(date).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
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
    return (
      <div className="ed-page">
        <main className="ed-state-page">
          <div className="ed-state-card" role="status" aria-live="polite">
            <p>Loading event details...</p>
          </div>
        </main>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="ed-page">
        <main className="ed-state-page">
          <div className="ed-state-card" role="alert">
            <h2>Unable to display event</h2>
            <p style={{ margin: "10px 0 18px", color: "#777487" }}>
              {error || "Event not found."}
            </p>
            <Link to="/" className="ed-btn-primary">
              Return to events
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const showConcertPhoto = isConcertCategory(
    event.category?.slug,
    event.category?.name
  );
  const locationParts = [
    event.venue?.city,
    event.venue?.state,
    event.venue?.country,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="ed-page">
      {/* SECTION A — NAVIGATION */}
      <header className="ed-nav-wrap">
        <div className="ed-container ed-nav">
          <div className="ed-nav-left">
            <Link to="/" style={{ textDecoration: "none" }}>
              <EventlyLogo theme="dark" size={32} />
            </Link>
            <Link to="/" className="ed-back-link">
              <ArrowLeft size={15} aria-hidden="true" />
              Back to events
            </Link>
          </div>

          <div className="ed-nav-actions">
            {isAuthenticated ? (
              <>
                <span className="ed-user-pill">
                  <User size={14} aria-hidden="true" />
                  Hi, {user?.name || "Customer"}
                </span>
                <Link to="/dashboard" className="ed-btn-ghost">
                  Dashboard
                </Link>
                <Link to="/bookings" className="ed-btn-primary">
                  My Bookings
                </Link>
                {user?.role === "ADMIN" && (
                  <Link to="/admin" className="ed-btn-admin">
                    <Shield size={14} aria-hidden="true" />
                    Admin
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link to="/login" className="ed-btn-ghost">
                  Login
                </Link>
                <Link to="/register" className="ed-btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="ed-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`ed-mobile-menu ${mobileMenuOpen ? "is-open" : ""}`}>
          <Link to="/" className="ed-btn-ghost">
            Back to events
          </Link>
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" className="ed-btn-ghost">
                Dashboard
              </Link>
              <Link to="/bookings" className="ed-btn-primary">
                My Bookings
              </Link>
              {user?.role === "ADMIN" && (
                <Link to="/admin" className="ed-btn-admin">
                  Admin Dashboard
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/login" className="ed-btn-ghost">
                Login
              </Link>
              <Link to="/register" className="ed-btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* SECTION B — CINEMATIC FULL-WIDTH EVENT HERO */}
        <section
          className="ed-hero"
          style={
            showConcertPhoto
              ? undefined
              : {
                  background: getHeroGradient(
                    event.category?.slug,
                    event.category?.name
                  ),
                }
          }
        >
          {showConcertPhoto && (
            <img
              src={heroConcertImg}
              alt={`${event.title} atmosphere`}
              className="ed-hero-bg"
            />
          )}
          <div className="ed-hero-overlay" />

          <div className="ed-container ed-hero-inner">
            <nav className="ed-breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <Link to="/">Events</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span>{event.title}</span>
            </nav>

            <div className="ed-hero-badges">
              <span className="ed-badge-violet">
                {event.category?.name || "Event"}
              </span>
              {event.status && (
                <span className="ed-badge-status">{event.status}</span>
              )}
            </div>

            <h1 className="ed-hero-title">{event.title}</h1>
            <p className="ed-hero-desc">{event.description}</p>

            <div className="ed-hero-highlights">
              <div className="ed-hero-highlight">
                <Calendar size={18} color="#A78BFA" aria-hidden="true" />
                <div>
                  <strong>{formatDate(event.startAt)}</strong>
                  <span>
                    {formatTime(event.startAt)} – {formatTime(event.endAt)}
                  </span>
                </div>
              </div>

              <div className="ed-hero-highlight">
                <MapPin size={18} color="#A78BFA" aria-hidden="true" />
                <div>
                  <strong>{event.venue?.name || "Venue TBA"}</strong>
                  <span>{locationParts || "Location details below"}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION C — EVENT QUICK INFORMATION */}
        <section className="ed-container">
          <div className="ed-quick-grid">
            <div className="ed-quick-card">
              <div className="ed-quick-icon">
                <Calendar size={20} aria-hidden="true" />
              </div>
              <div>
                <div className="ed-quick-label">Date &amp; Time</div>
                <div className="ed-quick-value">{formatDate(event.startAt)}</div>
                <div className="ed-quick-sub">
                  {formatTime(event.startAt)} – {formatTime(event.endAt)}
                </div>
              </div>
            </div>

            <div className="ed-quick-card">
              <div className="ed-quick-icon">
                <MapPin size={20} aria-hidden="true" />
              </div>
              <div>
                <div className="ed-quick-label">Venue &amp; Location</div>
                <div className="ed-quick-value">
                  {event.venue?.name || "Venue to be announced"}
                </div>
                <div className="ed-quick-sub">
                  {locationParts || "Address details below"}
                </div>
              </div>
            </div>

            <div className="ed-quick-card">
              <div className="ed-quick-icon">
                <LayoutGrid size={20} aria-hidden="true" />
              </div>
              <div>
                <div className="ed-quick-label">Event Category</div>
                <div className="ed-quick-value">
                  {event.category?.name || "General"}
                </div>
                <div className="ed-quick-sub">Published event</div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTIONS D, E, F — ABOUT, TICKETS & STICKY BOOKING SUMMARY */}
        <section className="ed-container ed-main-grid">
          <div className="ed-left-col">
            <article className="ed-card">
              <div className="ed-card-head">
                <FileText size={20} color="#6D4AFF" aria-hidden="true" />
                <h2>About This Event</h2>
              </div>
              <p className="ed-about-text">{event.description}</p>

              <div className="ed-venue-details">
                <h3>{event.venue?.name || "Venue"}</h3>
                {event.venue?.address && <p>{event.venue.address}</p>}
                {locationParts && <p>{locationParts}</p>}
                {event.venue?.postalCode && (
                  <p>Postal Code: {event.venue.postalCode}</p>
                )}
              </div>
            </article>

            <article className="ed-card">
              <div className="ed-card-head">
                <Ticket size={20} color="#6D4AFF" aria-hidden="true" />
                <h2>Choose Your Tickets</h2>
              </div>

              {event.ticketTypes?.length ? (
                <div className="ed-ticket-list">
                  {event.ticketTypes.map((ticket) => {
                    const available = Number(ticket.availableQuantity ?? 0);
                    const quantity = quantities[ticket.id] || 0;
                    const isSoldOut = available <= 0;

                    return (
                      <div
                        key={ticket.id}
                        className={`ed-ticket-card ${
                          quantity > 0 ? "is-selected" : ""
                        } ${isSoldOut ? "is-soldout" : ""}`}
                      >
                        <div className="ed-ticket-info">
                          <h3>{ticket.name}</h3>
                          {ticket.description && (
                            <p className="ed-ticket-desc">
                              {ticket.description}
                            </p>
                          )}
                          <strong className="ed-ticket-price">
                            {formatPrice(ticket.pricePaise)}
                          </strong>
                        </div>

                        <div className="ed-ticket-right">
                          <span
                            className={`ed-avail-badge ${
                              isSoldOut ? "is-soldout" : ""
                            }`}
                          >
                            {isSoldOut
                              ? "Sold out"
                              : `${available} tickets available`}
                          </span>

                          <div className="ed-qty-control">
                            <button
                              type="button"
                              className="ed-qty-btn"
                              aria-label={`Decrease ${ticket.name} quantity`}
                              disabled={quantity <= 0 || isSoldOut}
                              onClick={() =>
                                updateQuantity(
                                  ticket.id,
                                  quantity - 1,
                                  available
                                )
                              }
                            >
                              -
                            </button>

                            <span className="ed-qty-val">{quantity}</span>

                            <button
                              type="button"
                              className="ed-qty-btn"
                              aria-label={`Increase ${ticket.name} quantity`}
                              disabled={quantity >= available || isSoldOut}
                              onClick={() =>
                                updateQuantity(
                                  ticket.id,
                                  quantity + 1,
                                  available
                                )
                              }
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p style={{ color: "#777487" }}>
                  No ticket types available for this event.
                </p>
              )}
            </article>
          </div>

          {/* SECTION F — BOOKING SUMMARY */}
          <aside className="ed-summary-card" aria-label="Booking summary">
            <div className="ed-card-head">
              <ShoppingCart size={20} color="#6D4AFF" aria-hidden="true" />
              <h2>Your Booking</h2>
            </div>

            {selectedTickets.length === 0 ? (
              <div className="ed-summary-empty">
                No tickets selected yet. Choose tickets on the left to
                continue.
              </div>
            ) : (
              <div className="ed-summary-items">
                {selectedTickets.map((ticket) => (
                  <div key={ticket.id} className="ed-summary-item">
                    <span>
                      {ticket.name} × {quantities[ticket.id]}
                    </span>
                    <strong>
                      {formatPrice(
                        Number(ticket.pricePaise) * quantities[ticket.id]
                      )}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            <div className="ed-summary-row">
              <span>Total Tickets</span>
              <strong>{totalSelectedCount}</strong>
            </div>

            <div className="ed-summary-row">
              <span>Total Amount</span>
              <strong className="ed-summary-total">
                {formatPrice(totalPaise)}
              </strong>
            </div>

            <button
              type="button"
              disabled={booking || totalSelectedCount === 0}
              onClick={handleBooking}
              className="ed-btn-primary"
              style={{ width: "100%", marginTop: "14px", padding: "13px 18px" }}
            >
              <Ticket size={16} aria-hidden="true" />
              {booking ? "Reserving..." : "Reserve Tickets"}
            </button>

            <div className="ed-summary-note">
              <Info size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>
                Ticket selection is held temporarily once you reserve and
                complete the booking flow.
              </span>
            </div>

            {bookingMessage && (
              <p className="ed-feedback" role="status">
                {bookingMessage}
              </p>
            )}
          </aside>
        </section>
      </main>

      {/* SECTION H — FOOTER */}
      <footer className="ed-footer">
        <div className="ed-container">
          <div className="ed-footer-grid">
            <div>
              <Link to="/" style={{ textDecoration: "none" }}>
                <EventlyLogo theme="dark" size={30} />
              </Link>
              <p style={{ margin: "10px 0 0", fontSize: "0.88rem" }}>
                Discover, book, and manage events effortlessly.
              </p>
            </div>

            <div>
              <h4>Explore</h4>
              <div className="ed-footer-links">
                <Link to="/">Discover Events</Link>
              </div>
            </div>

            <div>
              <h4>Account</h4>
              <div className="ed-footer-links">
                {isAuthenticated ? (
                  <>
                    <Link to="/dashboard">Dashboard</Link>
                    <Link to="/bookings">My Bookings</Link>
                  </>
                ) : (
                  <>
                    <Link to="/login">Login</Link>
                    <Link to="/register">Get Started</Link>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="ed-footer-bottom">
            © {new Date().getFullYear()} Evently. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

export default EventDetails;
