import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CreditCard,
  List,
  LogOut,
  Menu,
  Ticket,
  User,
  X,
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/useAuth";
import { usePageTitle } from "../../hooks/usePageTitle";
import EventlyLogo from "../../components/EventlyLogo";
import heroConcertImg from "../../assets/hero-concert.jpg";
import catTheatreImg from "../../assets/cat-theatre.jpg";
import catConferencesImg from "../../assets/cat-conferences.jpg";
import catSportsImg from "../../assets/cat-sports.jpg";
import catComedyImg from "../../assets/cat-comedy.jpg";
import catWorkshopsImg from "../../assets/cat-workshops.jpg";
import "./BookingConfirmation.css";

function getCategoryImage(slug = "", title = "") {
  const s = `${slug} ${title}`.toLowerCase();
  if (s.includes("theatre") || s.includes("theater")) return catTheatreImg;
  if (s.includes("conference") || s.includes("tech")) return catConferencesImg;
  if (s.includes("sport") || s.includes("cricket") || s.includes("ipl")) {
    return catSportsImg;
  }
  if (s.includes("comedy")) return catComedyImg;
  if (s.includes("workshop") || s.includes("educational")) {
    return catWorkshopsImg;
  }
  return heroConcertImg;
}

function BookingConfirmation() {
  usePageTitle("Booking Confirmation | Evently");
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function fetchBooking() {
      try {
        setLoading(true);
        const response = await api.get(`/bookings/${bookingId}`);
        if (isMounted) {
          setBooking(response.data?.data?.booking || null);
          setError("");
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
              "Unable to load booking confirmation."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchBooking();

    return () => {
      isMounted = false;
    };
  }, [bookingId]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const formatPrice = (paise) =>
    `₹${(Number(paise || 0) / 100).toLocaleString("en-IN")}`;

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : "Not available";

  if (loading) {
    return (
      <div className="bc-page">
        <main className="bc-state-page">
          <div className="bc-state-card" role="status" aria-live="polite">
            <p>Loading your booking confirmation...</p>
          </div>
        </main>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="bc-page">
        <main className="bc-state-page">
          <div className="bc-state-card" role="alert">
            <h1 style={{ fontSize: "1.35rem", marginBottom: "8px" }}>
              Unable to load confirmation
            </h1>
            <p style={{ color: "#b91c1c", marginBottom: "18px" }}>
              {error || "Booking not found."}
            </p>
            <Link to="/bookings" className="bc-btn-primary">
              Return to My Bookings
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const latestPayment = booking.payments?.[0];
  const hasSuccessPayment = Boolean(
    booking.payments?.some((payment) => payment.status === "SUCCESS")
  );
  const isConfirmed = booking.status === "CONFIRMED" && hasSuccessPayment;
  const statusLower = (booking.status || "").toLowerCase();

  return (
    <div className="bc-page">
      <header className="bc-nav-wrap">
        <div className="bc-container bc-nav">
          <div className="bc-nav-left">
            <Link to="/" style={{ textDecoration: "none" }}>
              <EventlyLogo theme="dark" size={30} />
            </Link>
            <nav className="bc-nav-links" aria-label="Confirmation navigation">
              <Link to="/" className="bc-nav-link">
                Discover Events
              </Link>
              <Link to="/bookings" className="bc-nav-link">
                My Bookings
              </Link>
            </nav>
          </div>

          <div className="bc-nav-actions">
            <span className="bc-user-pill">
              <User size={14} aria-hidden="true" />
              {user?.name || "Customer"}
            </span>
            <Link to="/dashboard" className="bc-btn-ghost">
              Dashboard
            </Link>
            <button type="button" className="bc-btn-ghost" onClick={handleLogout}>
              <LogOut size={14} aria-hidden="true" />
              Logout
            </button>
          </div>

          <button
            type="button"
            className="bc-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <div className={`bc-mobile-menu ${mobileMenuOpen ? "is-open" : ""}`}>
          <Link to="/" className="bc-nav-link">
            Discover Events
          </Link>
          <Link to="/bookings" className="bc-nav-link">
            My Bookings
          </Link>
          <Link to="/dashboard" className="bc-nav-link">
            Dashboard
          </Link>
          <button type="button" className="bc-btn-ghost" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className="bc-main">
        <div className="bc-container">
          <div className="bc-shell">
            {/* Hero Banner */}
            <section className="bc-hero">
              <div className="bc-hero-left">
                <div
                  className={`bc-status-circle ${
                    isConfirmed ? "is-confirmed" : "is-pending"
                  }`}
                  aria-hidden="true"
                >
                  {isConfirmed ? (
                    <CheckCircle2 size={26} />
                  ) : (
                    <AlertCircle size={26} />
                  )}
                </div>
                <div>
                  <h1>
                    {isConfirmed ? "Booking Confirmed!" : "Booking Status"}
                  </h1>
                  <p>
                    {isConfirmed
                      ? "Your booking has been successfully confirmed and your tickets are ready."
                      : `Your current booking status is ${booking.status}.`}
                  </p>
                </div>
              </div>
              <Ticket size={54} opacity={0.8} aria-hidden="true" />
            </section>

            {/* Reference Strip */}
            <section className="bc-ref-strip" aria-label="Booking reference">
              <div className="bc-ref-item">
                <span className="bc-ref-icon" aria-hidden="true">
                  <Ticket size={18} />
                </span>
                <div>
                  <div className="bc-ref-label">Booking Reference</div>
                  <div className="bc-ref-value">{booking.bookingReference}</div>
                </div>
              </div>

              <div>
                <div className="bc-ref-label" style={{ marginBottom: "4px" }}>
                  Status
                </div>
                <span className={`bc-badge is-${statusLower}`}>
                  {booking.status}
                </span>
              </div>

              <div className="bc-ref-item">
                <span className="bc-ref-icon" aria-hidden="true">
                  <Calendar size={18} />
                </span>
                <div>
                  <div className="bc-ref-label">Confirmed On</div>
                  <div className="bc-ref-value">
                    {booking.confirmedAt
                      ? formatDate(booking.confirmedAt)
                      : "Not yet confirmed"}
                  </div>
                </div>
              </div>
            </section>

            {/* 2-Column Details + Payment Summary */}
            <div className="bc-grid">
              <section className="bc-card">
                <div className="bc-card-head">
                  <Ticket size={18} color="#6D4AFF" aria-hidden="true" />
                  <h2>Event and Ticket Details</h2>
                </div>

                {booking.items?.length ? (
                  booking.items.map((item) => {
                    const ev = item.ticketType?.event;
                    const venue = ev?.venue;
                    return (
                      <div key={item.id} className="bc-item-block">
                        <div className="bc-event-top">
                          <img
                            src={getCategoryImage(ev?.category?.slug, ev?.title)}
                            alt={ev?.title || "Event"}
                            className="bc-event-img"
                          />
                          <div>
                            <div className="bc-event-title">
                              {ev?.title || "Event details unavailable"}
                            </div>
                            <div className="bc-event-meta">
                              <span>{formatDate(ev?.startAt)}</span>
                              <span>
                                {venue?.name || "Venue TBA"}
                                {venue?.address ? ` • ${venue.address}` : ""}
                                {venue?.city ? `, ${venue.city}` : ""}
                              </span>
                            </div>
                          </div>
                        </div>

                        <table className="bc-table">
                          <thead>
                            <tr>
                              <th>Ticket Type</th>
                              <th>Quantity</th>
                              <th>Unit Price</th>
                              <th>Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>{item.ticketType?.name || "Unavailable"}</td>
                              <td>{item.quantity}</td>
                              <td>{formatPrice(item.unitPricePaise)}</td>
                              <td>{formatPrice(item.subtotalPaise)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    );
                  })
                ) : (
                  <p style={{ color: "#777487", margin: 0 }}>
                    No ticket items recorded for this booking.
                  </p>
                )}
              </section>

              <section className="bc-card">
                <div className="bc-card-head">
                  <CreditCard size={18} color="#6D4AFF" aria-hidden="true" />
                  <h2>Payment Summary</h2>
                </div>

                <div className="bc-pay-row">
                  <span>Total Amount</span>
                  <strong className="bc-total-amount">
                    {formatPrice(booking.totalAmountPaise)}
                  </strong>
                </div>

                <div className="bc-pay-row">
                  <span>Currency</span>
                  <strong>{booking.currency || "INR"}</strong>
                </div>

                <div className="bc-pay-row">
                  <span>Payment Status</span>
                  <span
                    className={`bc-badge ${
                      hasSuccessPayment ? "is-confirmed" : "is-pending"
                    }`}
                  >
                    {hasSuccessPayment
                      ? "SUCCESS"
                      : latestPayment?.status || "PENDING"}
                  </span>
                </div>

                {latestPayment?.gateway && (
                  <div className="bc-pay-row">
                    <span>Gateway</span>
                    <strong>{latestPayment.gateway}</strong>
                  </div>
                )}
              </section>
            </div>

            {/* Bottom Actions */}
            <div className="bc-footer-bar">
              <Link to="/bookings" className="bc-btn-outline">
                <List size={16} aria-hidden="true" />
                My Bookings
              </Link>
              <Link to="/" className="bc-btn-primary">
                <Calendar size={16} aria-hidden="true" />
                Discover Events
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default BookingConfirmation;
