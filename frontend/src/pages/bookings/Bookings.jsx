import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  LogOut,
  MapPin,
  Menu,
  Shield,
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
import "./Bookings.css";

const PAGE_SIZE = 5;

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function getCategoryImage(slug = "", title = "") {
  const s = `${slug} ${title}`.toLowerCase();
  if (s.includes("theatre") || s.includes("theater")) return catTheatreImg;
  if (s.includes("conference") || s.includes("tech")) return catConferencesImg;
  if (s.includes("sport") || s.includes("cricket") || s.includes("ipl")) {
    return catSportsImg;
  }
  if (s.includes("comedy")) return catComedyImg;
  return heroConcertImg;
}

function Bookings() {
  usePageTitle("My Bookings | Evently");
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [processingBookingId, setProcessingBookingId] = useState(null);
  const [cancellingBookingId, setCancellingBookingId] = useState(null);
  const [cancelModalBooking, setCancelModalBooking] = useState(null);

  const [statusTab, setStatusTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("NEWEST");
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mountNow] = useState(() => Date.now());

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get("/bookings/my");
      const data = response.data?.data;
      const records = Array.isArray(data)
        ? data
        : data?.bookings || data?.results || [];
      setBookings(records);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadBookings() {
      try {
        const response = await api.get("/bookings/my");
        const data = response.data?.data;
        const records = Array.isArray(data)
          ? data
          : data?.bookings || data?.results || [];
        if (active) {
          setBookings(records);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || "Unable to load bookings.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadBookings();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handlePayNow = async (booking) => {
    try {
      setProcessingBookingId(booking.id);
      setError("");
      setPaymentMessage("");

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError("Razorpay checkout failed to load. Please refresh and try again.");
        setProcessingBookingId(null);
        return;
      }

      const orderResponse = await api.post("/payments/create-order", {
        bookingId: booking.id,
      });

      const orderData = orderResponse.data?.data;
      const razorpayOrder = orderData?.razorpayOrder;
      const orderId = razorpayOrder?.id;
      const orderAmount = razorpayOrder?.amount;
      const orderCurrency = razorpayOrder?.currency || "INR";

      if (
        !orderId ||
        Number(orderAmount) !== Number(booking.totalAmountPaise)
      ) {
        setError("Order amount mismatch. Checkout was cancelled for safety.");
        setProcessingBookingId(null);
        return;
      }

      const options = {
        key: orderData.keyId,
        amount: orderAmount,
        currency: orderCurrency,
        name: "Evently",
        description: `Booking ${booking.bookingReference}`,
        order_id: orderId,
        handler: async (razorpayResponse) => {
          try {
            await api.post("/payments/verify", {
              bookingId: booking.id,
              razorpay_order_id: razorpayResponse.razorpay_order_id,
              razorpay_payment_id: razorpayResponse.razorpay_payment_id,
              razorpay_signature: razorpayResponse.razorpay_signature,
            });
            navigate(`/booking-confirmation/${booking.id}`);
          } catch (verificationError) {
            setError(
              verificationError.response?.data?.message ||
                "Payment verification failed. Please contact support before retrying."
            );
          } finally {
            setProcessingBookingId(null);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentMessage(
              "Checkout closed. Your booking remains subject to its expiry time."
            );
            setProcessingBookingId(null);
          },
        },
        theme: { color: "#6D4AFF" },
      };

      const checkout = new window.Razorpay(options);
      checkout.on("payment.failed", (event) => {
        setError(
          event.error?.description || "Payment failed. Please try again."
        );
        setProcessingBookingId(null);
      });
      checkout.open();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Unable to start checkout."
      );
      setProcessingBookingId(null);
    }
  };

  useEffect(() => {
    if (!cancelModalBooking) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !cancellingBookingId) {
        setCancelModalBooking(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cancelModalBooking, cancellingBookingId]);

  const handleConfirmCancel = async () => {
    if (!cancelModalBooking || cancellingBookingId) return;
    const booking = cancelModalBooking;

    try {
      setCancellingBookingId(booking.id);
      setError("");
      setPaymentMessage("");
      await api.delete(`/bookings/${booking.id}`);
      setCancelModalBooking(null);
      await fetchBookings();
      setPaymentMessage(
        booking.status === "CONFIRMED"
          ? "Booking cancelled. Refund is pending manual processing."
          : "Booking cancelled successfully."
      );
    } catch (err) {
      setError(err.response?.data?.message || "Unable to cancel booking.");
      setCancelModalBooking(null);
    } finally {
      setCancellingBookingId(null);
    }
  };

  const counts = useMemo(
    () => ({
      all: bookings.length,
      confirmed: bookings.filter((b) => b.status === "CONFIRMED").length,
      pending: bookings.filter((b) => b.status === "PENDING").length,
      cancelled: bookings.filter((b) => b.status === "CANCELLED").length,
      expired: bookings.filter((b) => b.status === "EXPIRED").length,
    }),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = mountNow;

    const list = bookings.filter((b) => {
      if (statusTab !== "ALL" && b.status !== statusTab) return false;

      const ev = b.items?.[0]?.ticketType?.event;
      const title = ev?.title?.toLowerCase() || "";
      const ref = b.bookingReference?.toLowerCase() || "";
      const venue = `${ev?.venue?.name || ""} ${ev?.venue?.city || ""}`.toLowerCase();

      if (q && !title.includes(q) && !ref.includes(q) && !venue.includes(q)) {
        return false;
      }

      if (dateFilter !== "ALL") {
        const startTime = ev?.startAt ? new Date(ev.startAt).getTime() : null;
        if (!startTime || Number.isNaN(startTime)) return false;
        if (dateFilter === "UPCOMING" && startTime < now) return false;
        if (dateFilter === "PAST" && startTime >= now) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      return sortOrder === "OLDEST" ? timeA - timeB : timeB - timeA;
    });
  }, [bookings, statusTab, searchQuery, dateFilter, sortOrder, mountNow]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBookings = filteredBookings.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const formatAmount = (paise) =>
    `₹${(Number(paise || 0) / 100).toLocaleString("en-IN")}`;

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "Date TBA";

  return (
    <div className="bk-page">
      <header className="bk-nav-wrap">
        <div className="bk-container bk-nav">
          <div className="bk-nav-left">
            <Link to="/" style={{ textDecoration: "none" }}>
              <EventlyLogo theme="dark" size={32} />
            </Link>
            <nav className="bk-nav-links" aria-label="Bookings navigation">
              <Link to="/" className="bk-nav-link">
                Discover Events
              </Link>
              <Link to="/bookings" className="bk-nav-link is-active">
                My Bookings
              </Link>
            </nav>
          </div>

          <div className="bk-nav-actions">
            <span className="bk-user-pill">
              <User size={14} aria-hidden="true" />
              {user?.name || "Customer"}
            </span>
            <Link to="/dashboard" className="bk-btn-ghost">
              Dashboard
            </Link>
            {user?.role === "ADMIN" && (
              <Link to="/admin" className="bk-btn-admin">
                <Shield size={14} aria-hidden="true" />
                Admin
              </Link>
            )}
            <button type="button" className="bk-btn-ghost" onClick={handleLogout}>
              <LogOut size={14} aria-hidden="true" />
              Logout
            </button>
          </div>

          <button
            type="button"
            className="bk-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`bk-mobile-menu ${mobileMenuOpen ? "is-open" : ""}`}>
          <Link to="/" className="bk-nav-link">
            Discover Events
          </Link>
          <Link to="/dashboard" className="bk-nav-link">
            Dashboard
          </Link>
          <button type="button" className="bk-btn-ghost" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className="bk-main">
        <div className="bk-container">
          {/* Hero */}
          <section className="bk-hero">
            <div>
              <p className="bk-eyebrow">MY BOOKINGS</p>
              <h1>Your Event Bookings</h1>
              <p>
                View, manage and track all your event bookings in one place.
              </p>
            </div>
            <div className="bk-hero-collage" aria-hidden="true">
              <div className="bk-hero-tile">
                <img src={catTheatreImg} alt="" />
              </div>
              <div className="bk-hero-tile">
                <img src={catComedyImg} alt="" />
              </div>
              <div className="bk-hero-tile">
                <img src={catSportsImg} alt="" />
              </div>
              <div className="bk-hero-tile">
                <img src={catConferencesImg} alt="" />
              </div>
              <div className="bk-hero-tile">
                <img src={heroConcertImg} alt="" />
              </div>
            </div>
          </section>

          {/* Status Tabs */}
          <div className="bk-tabs" role="tablist" aria-label="Booking status">
            {[
              { id: "ALL", label: `All Bookings (${counts.all})` },
              { id: "CONFIRMED", label: `Confirmed (${counts.confirmed})` },
              { id: "PENDING", label: `Pending (${counts.pending})` },
              { id: "CANCELLED", label: `Cancelled (${counts.cancelled})` },
              ...(counts.expired > 0
                ? [{ id: "EXPIRED", label: `Expired (${counts.expired})` }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusTab === tab.id}
                className={`bk-tab ${statusTab === tab.id ? "is-active" : ""}`}
                onClick={() => {
                  setStatusTab(tab.id);
                  setCurrentPage(1);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {paymentMessage && (
            <p
              role="status"
              style={{
                background: "#eee9ff",
                padding: "10px 14px",
                borderRadius: "10px",
                marginBottom: "14px",
                fontWeight: 600,
              }}
            >
              {paymentMessage}
            </p>
          )}

          {error && (
            <div className="bk-state-box" role="alert" style={{ marginBottom: "16px" }}>
              <p style={{ color: "#b91c1c", fontWeight: 600 }}>{error}</p>
              <button type="button" className="bk-btn-primary" onClick={fetchBookings}>
                Retry
              </button>
            </div>
          )}

          <div className="bk-layout">
            <div>
              {/* Toolbar */}
              <div className="bk-toolbar">
                <input
                  type="text"
                  aria-label="Search bookings"
                  placeholder="Search by event name, booking reference or venue..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bk-input"
                />
                <select
                  aria-label="Filter by date"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bk-select"
                >
                  <option value="ALL">All Dates</option>
                  <option value="UPCOMING">Upcoming</option>
                  <option value="PAST">Past</option>
                </select>
                <select
                  aria-label="Sort bookings"
                  value={sortOrder}
                  onChange={(e) => {
                    setSortOrder(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bk-select"
                >
                  <option value="NEWEST">Sort By: Newest</option>
                  <option value="OLDEST">Sort By: Oldest</option>
                </select>
              </div>

              {loading && (
                <div className="bk-state-box" role="status">
                  Loading your bookings...
                </div>
              )}

              {!loading && !error && bookings.length === 0 && (
                <div className="bk-state-box">
                  <h3>No bookings yet</h3>
                  <p style={{ color: "#777487", marginBottom: "14px" }}>
                    Discover events and reserve your tickets.
                  </p>
                  <Link to="/" className="bk-btn-primary">
                    Discover Events
                  </Link>
                </div>
              )}

              {!loading &&
                !error &&
                bookings.length > 0 &&
                filteredBookings.length === 0 && (
                  <div className="bk-state-box">
                    <h3>No matching bookings</h3>
                    <p style={{ color: "#777487" }}>
                      Try adjusting your search or status filter.
                    </p>
                  </div>
                )}

              {!loading && paginatedBookings.length > 0 && (
                <>
                  <div className="bk-list">
                    {paginatedBookings.map((booking) => {
                      const ev = booking.items?.[0]?.ticketType?.event;
                      const totalQty = (booking.items || []).reduce(
                        (s, i) => s + (i.quantity || 0),
                        0
                      );
                      const statusLower = (booking.status || "").toLowerCase();
                      const canPay =
                        booking.status === "PENDING" &&
                        (!booking.expiresAt ||
                          new Date(booking.expiresAt) > new Date());
                      const canCancel =
                        booking.status === "PENDING" ||
                        booking.status === "CONFIRMED";

                      return (
                        <article key={booking.id} className="bk-card">
                          <img
                            src={getCategoryImage(
                              ev?.category?.slug,
                              ev?.title
                            )}
                            alt={ev?.title || "Event"}
                            className="bk-card-img"
                          />
                          <div>
                            <h3 className="bk-card-title">
                              {ev?.title || "Event Booking"}
                            </h3>
                            <div className="bk-card-meta">
                              <span>
                                <Calendar size={14} aria-hidden="true" />
                                {formatDate(ev?.startAt)}
                              </span>
                              <span>
                                <MapPin size={14} aria-hidden="true" />
                                {ev?.venue?.name || "Venue TBA"}
                                {ev?.venue?.city ? `, ${ev.venue.city}` : ""}
                              </span>
                            </div>
                            <div className="bk-card-ref">
                              Booking Ref: {booking.bookingReference}
                            </div>
                          </div>

                          <div className="bk-card-right">
                            <span className={`bk-badge is-${statusLower}`}>
                              {booking.status}
                            </span>
                            <div style={{ fontSize: "0.84rem", color: "#777487" }}>
                              <Ticket
                                size={13}
                                style={{ verticalAlign: "middle", marginRight: 4 }}
                                aria-hidden="true"
                              />
                              {totalQty} {totalQty === 1 ? "Ticket" : "Tickets"}
                            </div>
                            <div className="bk-amount">
                              {formatAmount(booking.totalAmountPaise)}
                            </div>
                            <div className="bk-actions">
                              {canPay && (
                                <button
                                  type="button"
                                  className="bk-btn-primary"
                                  disabled={processingBookingId === booking.id}
                                  onClick={() => handlePayNow(booking)}
                                >
                                  {processingBookingId === booking.id
                                    ? "Processing..."
                                    : "Pay Now"}
                                </button>
                              )}
                              {canCancel && (
                                <button
                                  type="button"
                                  className="bk-btn-danger"
                                  disabled={cancellingBookingId === booking.id}
                                  onClick={() => setCancelModalBooking(booking)}
                                >
                                  Cancel Booking
                                </button>
                              )}
                              <Link
                                to={`/booking-confirmation/${booking.id}`}
                                className="bk-btn-outline"
                              >
                                View Details{" "}
                                <ChevronRight size={14} aria-hidden="true" />
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  <div className="bk-pagination">
                    <span>
                      Showing {(safePage - 1) * PAGE_SIZE + 1} –{" "}
                      {Math.min(safePage * PAGE_SIZE, filteredBookings.length)} of{" "}
                      {filteredBookings.length} bookings
                    </span>
                    <div className="bk-page-btns">
                      <button
                        type="button"
                        className="bk-page-btn"
                        aria-label="Previous page"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft size={15} />
                      </button>
                      {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                        (pageNum) => (
                          <button
                            key={pageNum}
                            type="button"
                            className={`bk-page-btn ${
                              safePage === pageNum ? "is-active" : ""
                            }`}
                            onClick={() => setCurrentPage(pageNum)}
                          >
                            {pageNum}
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        className="bk-page-btn"
                        aria-label="Next page"
                        disabled={safePage >= totalPages}
                        onClick={() =>
                          setCurrentPage((p) => Math.min(totalPages, p + 1))
                        }
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Right Sidebar */}
            <aside className="bk-sidebar">
              <div className="bk-side-card">
                <h2 style={{ fontSize: "1.12rem", marginBottom: "10px" }}>
                  Booking Summary
                </h2>
                <div className="bk-summary-row">
                  <span>Total Bookings</span>
                  <strong>{counts.all}</strong>
                </div>
                <div className="bk-summary-row">
                  <span>Confirmed</span>
                  <strong style={{ color: "#166534" }}>{counts.confirmed}</strong>
                </div>
                <div className="bk-summary-row">
                  <span>Pending</span>
                  <strong style={{ color: "#b45309" }}>{counts.pending}</strong>
                </div>
                <div className="bk-summary-row">
                  <span>Cancelled</span>
                  <strong style={{ color: "#b91c1c" }}>{counts.cancelled}</strong>
                </div>
                {counts.expired > 0 && (
                  <div className="bk-summary-row">
                    <span>Expired</span>
                    <strong style={{ color: "#6b7280" }}>{counts.expired}</strong>
                  </div>
                )}
              </div>

              <div className="bk-help-card">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "8px",
                  }}
                >
                  <HelpCircle size={18} color="#6D4AFF" aria-hidden="true" />
                  <h3 style={{ fontSize: "1rem" }}>Need Help?</h3>
                </div>
                <p style={{ margin: "0 0 12px", fontSize: "0.86rem", color: "#4b4663" }}>
                  Have a question about your booking, refund status, or event
                  details?
                </p>
                <Link to="/dashboard" className="bk-btn-outline">
                  Go to Dashboard
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {cancelModalBooking && (
        <div
          className="bk-modal-backdrop"
          onClick={() => {
            if (!cancellingBookingId) setCancelModalBooking(null);
          }}
        >
          <div
            className="bk-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bk-modal-head">
              <span className="bk-modal-icon" aria-hidden="true">
                <AlertTriangle size={20} />
              </span>
              <h2 id="cancel-modal-title" style={{ fontSize: "1.2rem" }}>
                Cancel Booking
              </h2>
            </div>

            <p style={{ margin: 0, fontSize: "0.9rem", color: "#4b4663" }}>
              Are you sure you want to cancel this booking? This action cannot
              be undone.
            </p>

            <div className="bk-modal-summary">
              <div>
                <strong>Event:</strong>{" "}
                {cancelModalBooking.items?.[0]?.ticketType?.event?.title ||
                  "Event Booking"}
              </div>
              <div>
                <strong>Reference:</strong>{" "}
                {cancelModalBooking.bookingReference}
              </div>
              <div>
                <strong>Tickets:</strong>{" "}
                {(cancelModalBooking.items || []).reduce(
                  (s, i) => s + (i.quantity || 0),
                  0
                )}
              </div>
              <div>
                <strong>Amount:</strong>{" "}
                {formatAmount(cancelModalBooking.totalAmountPaise)}
              </div>
            </div>

            <div className="bk-modal-actions">
              <button
                type="button"
                className="bk-btn-outline"
                disabled={Boolean(cancellingBookingId)}
                onClick={() => setCancelModalBooking(null)}
              >
                Keep Booking
              </button>
              <button
                type="button"
                className="bk-btn-danger"
                disabled={Boolean(cancellingBookingId)}
                onClick={handleConfirmCancel}
              >
                {cancellingBookingId ? "Cancelling..." : "Yes, Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Bookings;
