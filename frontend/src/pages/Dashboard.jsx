import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  LogOut,
  Menu,
  Shield,
  Ticket,
  User,
  X,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { usePageTitle } from "../hooks/usePageTitle";
import EventlyLogo from "../components/EventlyLogo";
import api from "../services/api";
import heroConcertImg from "../assets/hero-concert.jpg";
import catTheatreImg from "../assets/cat-theatre.jpg";
import catConferencesImg from "../assets/cat-conferences.jpg";
import catSportsImg from "../assets/cat-sports.jpg";
import catComedyImg from "../assets/cat-comedy.jpg";
import catWorkshopsImg from "../assets/cat-workshops.jpg";
import "./Dashboard.css";

function getCategoryImage(slug = "") {
  const s = slug.toLowerCase();
  if (s.includes("theatre") || s.includes("theater")) return catTheatreImg;
  if (s.includes("conference")) return catConferencesImg;
  if (s.includes("sport")) return catSportsImg;
  if (s.includes("comedy")) return catComedyImg;
  if (s.includes("workshop") || s.includes("educational")) return catWorkshopsImg;
  return heroConcertImg;
}

function Dashboard() {
  usePageTitle("Dashboard | Evently");
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");

  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchBookings = useCallback(async (isMountedRef = { current: true }) => {
    try {
      setBookingsLoading(true);
      setBookingsError("");
      const res = await api.get("/bookings/me");
      if (!isMountedRef.current) return;
      setBookings(res.data?.data?.bookings || []);
    } catch (err) {
      if (!isMountedRef.current) return;
      setBookingsError(
        err.response?.data?.message || "Unable to load your bookings."
      );
    } finally {
      if (isMountedRef.current) setBookingsLoading(false);
    }
  }, []);

  const fetchEvents = useCallback(async (isMountedRef = { current: true }) => {
    try {
      setEventsLoading(true);
      setEventsError("");
      const res = await api.get("/events");
      if (!isMountedRef.current) return;
      setEvents(res.data?.data?.events || []);
    } catch (err) {
      if (!isMountedRef.current) return;
      setEventsError(
        err.response?.data?.message || "Unable to load upcoming events."
      );
    } finally {
      if (isMountedRef.current) setEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    api
      .get("/bookings/me")
      .then((res) => {
        if (isMounted) setBookings(res.data?.data?.bookings || []);
      })
      .catch((err) => {
        if (isMounted) {
          setBookingsError(
            err.response?.data?.message || "Unable to load your bookings."
          );
        }
      })
      .finally(() => {
        if (isMounted) setBookingsLoading(false);
      });

    api
      .get("/events")
      .then((res) => {
        if (isMounted) setEvents(res.data?.data?.events || []);
      })
      .catch((err) => {
        if (isMounted) {
          setEventsError(
            err.response?.data?.message || "Unable to load upcoming events."
          );
        }
      })
      .finally(() => {
        if (isMounted) setEventsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const stats = useMemo(() => {
    return {
      total: bookings.length,
      confirmed: bookings.filter((b) => b.status === "CONFIRMED").length,
      pending: bookings.filter((b) => b.status === "PENDING").length,
      cancelled: bookings.filter((b) => b.status === "CANCELLED").length,
      expired: bookings.filter((b) => b.status === "EXPIRED").length,
    };
  }, [bookings]);

  const recentBookings = useMemo(() => bookings.slice(0, 3), [bookings]);

  const upcomingEvents = useMemo(() => {
    return events
      .filter((ev) => !ev.status || ev.status === "PUBLISHED")
      .slice(0, 3);
  }, [events]);

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "Date TBA";

  const formatAmount = (paise) =>
    `₹${(Number(paise || 0) / 100).toLocaleString("en-IN")}`;

  const formatStartingPrice = (ticketTypes) => {
    if (!ticketTypes?.length) return "Price TBA";
    const min = Math.min(...ticketTypes.map((t) => Number(t.pricePaise) / 100));
    return `From ₹${min.toLocaleString("en-IN")}`;
  };

  return (
    <div className="db-page">
      <header className="db-nav-wrap">
        <div className="db-container db-nav">
          <Link to="/" style={{ textDecoration: "none" }}>
            <EventlyLogo theme="dark" size={32} />
          </Link>

          <nav className="db-nav-actions" aria-label="Dashboard navigation">
            <span className="db-user-pill">
              <User size={14} aria-hidden="true" />
              {user?.name || "Customer"}
            </span>
            <Link to="/" className="db-btn-ghost">
              Discover Events
            </Link>
            <Link to="/bookings" className="db-btn-primary">
              My Bookings
            </Link>
            {user?.role === "ADMIN" && (
              <Link to="/admin" className="db-btn-admin">
                <Shield size={14} aria-hidden="true" />
                Admin
              </Link>
            )}
            <button
              type="button"
              className="db-btn-ghost"
              onClick={handleLogout}
            >
              <LogOut size={15} aria-hidden="true" />
              Logout
            </button>
          </nav>

          <button
            type="button"
            className="db-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`db-mobile-menu ${mobileMenuOpen ? "is-open" : ""}`}>
          <Link to="/" className="db-btn-ghost">
            Discover Events
          </Link>
          <Link to="/bookings" className="db-btn-primary">
            My Bookings
          </Link>
          {user?.role === "ADMIN" && (
            <Link to="/admin" className="db-btn-admin">
              Admin Dashboard
            </Link>
          )}
          <button type="button" className="db-btn-ghost" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className="db-main">
        <div className="db-container">
          {/* Welcome */}
          <section className="db-welcome">
            <div>
              <p className="db-eyebrow">CUSTOMER DASHBOARD</p>
              <h1>Welcome back, {user?.name || "Customer"}!</h1>
              <p>
                Track your reservations and discover upcoming experiences across
                Evently.
              </p>
            </div>
            <Link to="/" className="db-btn-primary">
              Discover Events <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>

          {/* Booking Statistics */}
          <section className="db-stats-grid" aria-label="Booking statistics">
            <div className="db-stat-card">
              <div className="db-stat-label">Total Bookings</div>
              <div className="db-stat-val">
                {bookingsLoading ? "—" : stats.total}
              </div>
            </div>
            <div className="db-stat-card">
              <div className="db-stat-label">Confirmed</div>
              <div className="db-stat-val">
                {bookingsLoading ? "—" : stats.confirmed}
              </div>
            </div>
            <div className="db-stat-card">
              <div className="db-stat-label">Pending</div>
              <div className="db-stat-val">
                {bookingsLoading ? "—" : stats.pending}
              </div>
            </div>
            <div className="db-stat-card">
              <div className="db-stat-label">Cancelled</div>
              <div className="db-stat-val">
                {bookingsLoading ? "—" : stats.cancelled}
              </div>
            </div>
            {!bookingsLoading && stats.expired > 0 && (
              <div className="db-stat-card">
                <div className="db-stat-label">Expired</div>
                <div className="db-stat-val">{stats.expired}</div>
              </div>
            )}
          </section>

          {/* Recent Bookings + Account Summary */}
          <section className="db-two-col">
            <article className="db-card">
              <div className="db-card-head">
                <div className="db-card-title">
                  <Ticket size={20} color="#6D4AFF" aria-hidden="true" />
                  <h2>Recent Bookings</h2>
                </div>
                <Link to="/bookings" className="db-link-btn">
                  View All <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>

              {bookingsLoading && (
                <div role="status" aria-live="polite">
                  <p style={{ margin: "0 0 10px", color: "#777487" }}>
                    Loading bookings...
                  </p>
                  <div className="db-skeleton" />
                </div>
              )}

              {!bookingsLoading && bookingsError && (
                <div className="db-state-box" role="alert">
                  <p className="db-error-text">{bookingsError}</p>
                  <button
                    type="button"
                    className="db-btn-primary"
                    onClick={() => fetchBookings()}
                  >
                    Retry Bookings
                  </button>
                </div>
              )}

              {!bookingsLoading &&
                !bookingsError &&
                recentBookings.length === 0 && (
                  <div className="db-state-box">
                    <p style={{ marginBottom: "12px" }}>
                      You have no bookings yet.
                    </p>
                    <Link to="/" className="db-btn-primary">
                      Discover Events
                    </Link>
                  </div>
                )}

              {!bookingsLoading &&
                !bookingsError &&
                recentBookings.length > 0 && (
                  <div className="db-booking-list">
                    {recentBookings.map((booking) => {
                      const firstItem = booking.items?.[0];
                      const eventInfo = firstItem?.ticketType?.event;
                      const totalQty = (booking.items || []).reduce(
                        (sum, it) => sum + (it.quantity || 0),
                        0
                      );
                      return (
                        <div key={booking.id} className="db-booking-row">
                          <div>
                            <div className="db-booking-ref">
                              {booking.bookingReference}
                            </div>
                            <div className="db-booking-title">
                              {eventInfo?.title || "Event Booking"}
                            </div>
                            <div className="db-booking-meta">
                              {formatDate(eventInfo?.startAt)} • {totalQty}{" "}
                              {totalQty === 1 ? "ticket" : "tickets"}
                            </div>
                          </div>
                          <div className="db-booking-right">
                            <span className="db-status-badge">
                              {booking.status}
                            </span>
                            <div className="db-amount">
                              {formatAmount(booking.totalAmountPaise)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </article>

            <article className="db-card">
              <div className="db-card-head">
                <div className="db-card-title">
                  <User size={20} color="#6D4AFF" aria-hidden="true" />
                  <h2>My Account</h2>
                </div>
              </div>
              <div className="db-account-row">
                <span className="db-account-label">Name</span>
                <strong>{user?.name || "Not available"}</strong>
              </div>
              <div className="db-account-row">
                <span className="db-account-label">Email</span>
                <strong>{user?.email || "Not available"}</strong>
              </div>
              <div className="db-account-row">
                <span className="db-account-label">Role</span>
                <strong>{user?.role || "Not available"}</strong>
              </div>
            </article>
          </section>

          {/* Upcoming Events */}
          <section className="db-card">
            <div className="db-card-head">
              <div className="db-card-title">
                <Calendar size={20} color="#6D4AFF" aria-hidden="true" />
                <h2>Upcoming Events</h2>
              </div>
              <Link to="/" className="db-link-btn">
                View All <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {eventsLoading && (
              <div role="status" aria-live="polite">
                <p style={{ margin: "0 0 10px", color: "#777487" }}>
                  Loading upcoming events...
                </p>
                <div className="db-skeleton" />
              </div>
            )}

            {!eventsLoading && eventsError && (
              <div className="db-state-box" role="alert">
                <p className="db-error-text">{eventsError}</p>
                <button
                  type="button"
                  className="db-btn-primary"
                  onClick={() => fetchEvents()}
                >
                  Retry Events
                </button>
              </div>
            )}

            {!eventsLoading &&
              !eventsError &&
              upcomingEvents.length === 0 && (
                <div className="db-state-box">
                  <p>No upcoming events available right now.</p>
                </div>
              )}

            {!eventsLoading &&
              !eventsError &&
              upcomingEvents.length > 0 && (
                <div className="db-events-grid">
                  {upcomingEvents.map((ev) => (
                    <article key={ev.id} className="db-event-card">
                      <div className="db-event-visual">
                        <img
                          src={getCategoryImage(ev.category?.slug)}
                          alt=""
                          aria-hidden="true"
                          className="db-event-img"
                        />
                        <div className="db-event-scrim" />
                        <span className="db-event-cat">
                          {ev.category?.name || "Event"}
                        </span>
                      </div>
                      <div className="db-event-body">
                        <h3>{ev.title}</h3>
                        <div className="db-event-meta">
                          {formatDate(ev.startAt)} •{" "}
                          {ev.venue?.name || "Venue TBA"}
                          {ev.venue?.city ? `, ${ev.venue.city}` : ""}
                        </div>
                        <div className="db-event-foot">
                          <strong>{formatStartingPrice(ev.ticketTypes)}</strong>
                          <Link to={`/events/${ev.id}`} className="db-link-btn">
                            View <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
