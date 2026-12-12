import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../services/api";

function BookingConfirmation() {
  const { bookingId } = useParams();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function fetchBooking() {
      try {
        const response = await api.get(`/bookings/${bookingId}`);
        const result = response.data?.data?.booking;

        if (!result) {
          throw new Error("Booking details could not be found.");
        }

        if (isMounted) {
          setBooking(result);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
            err.message ||
            "Unable to load booking details."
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

  const formatPrice = (paise) =>
    `?${(Number(paise || 0) / 100).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleString("en-IN", {
          dateStyle: "long",
          timeStyle: "short",
        })
      : "Not available";

  if (loading) {
    return (
      <main style={styles.page}>
        <div style={styles.card}>Loading your booking confirmation...</div>
      </main>
    );
  }

  if (error || !booking) {
    return (
      <main style={styles.page}>
        <div style={styles.card}>
          <h1>Unable to load confirmation</h1>
          <p style={styles.error}>{error || "Booking not found."}</p>
          <Link to="/bookings" style={styles.link}>
            Return to My Bookings
          </Link>
        </div>
      </main>
    );
  }

  const isConfirmed =
    booking.status === "CONFIRMED" &&
    booking.payments?.some((payment) => payment.status === "SUCCESS");

  return (
    <main style={styles.page}>
      <div className="confirmation-card" style={styles.card}>
        <div style={styles.hero}>
          <div style={isConfirmed ? styles.successIcon : styles.pendingIcon}>
            {isConfirmed ? "?" : "!"}
          </div>

          <h1>
            {isConfirmed
              ? "Booking Confirmed!"
              : "Booking Status"}
          </h1>

          <p style={styles.subtitle}>
            {isConfirmed
              ? "Your payment was successful. Your event tickets are reserved."
              : `Your current booking status is ${booking.status}.`}
          </p>
        </div>

        <div style={styles.referenceBox}>
          <p style={styles.label}>BOOKING REFERENCE</p>
          <h2>{booking.bookingReference}</h2>
          <span style={isConfirmed ? styles.confirmedBadge : styles.pendingBadge}>
            {booking.status}
          </span>
        </div>

        <section style={styles.section}>
          <h3>Event and Ticket Details</h3>

          {booking.items?.map((item) => {
            const event = item.ticketType?.event;
            const venue = event?.venue;

            return (
              <div key={item.id} style={styles.ticket}>
                <h4>{event?.title || "Event details unavailable"}</h4>

                <p style={styles.detail}>
                  <strong>Ticket:</strong>{" "}
                  {item.ticketType?.name || "Unavailable"}
                </p>

                <p style={styles.detail}>
                  <strong>Quantity:</strong> {item.quantity}
                </p>

                <p style={styles.detail}>
                  <strong>Unit price:</strong>{" "}
                  {formatPrice(item.unitPricePaise)}
                </p>

                <p style={styles.detail}>
                  <strong>Subtotal:</strong>{" "}
                  {formatPrice(item.subtotalPaise)}
                </p>

                <p style={styles.detail}>
                  <strong>Event starts:</strong>{" "}
                  {formatDate(event?.startAt)}
                </p>

                <p style={styles.detail}>
                  <strong>Event ends:</strong>{" "}
                  {formatDate(event?.endAt)}
                </p>

                {venue && (
                  <div style={styles.venue}>
                    <strong>{venue.name}</strong>
                    <p>{venue.address}</p>
                    <p>{venue.city}</p>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section style={styles.section}>
          <h3>Payment Summary</h3>

          <div style={styles.row}>
            <span>Booking amount</span>
            <strong>{formatPrice(booking.totalAmountPaise)}</strong>
          </div>

          <div style={styles.row}>
            <span>Currency</span>
            <strong>{booking.currency}</strong>
          </div>

          <div style={styles.row}>
            <span>Payment status</span>
            <strong style={isConfirmed ? styles.green : styles.yellow}>
              {booking.payments?.map((payment) => payment.status).join(", ") || "Not available"}
            </strong>
          </div>

          {booking.payments?.filter((payment) => payment.status === "SUCCESS").map((payment) => (
            <div key={payment.id} style={styles.paymentDetails}>
              <div style={styles.row}>
                <span>Amount paid</span>
                <strong>{formatPrice(payment.amountPaise)}</strong>
              </div>

              <div style={styles.row}>
                <span>Payment gateway</span>
                <strong>{payment.gateway || "Unavailable"}</strong>
              </div>

              <div style={styles.row}>
                <span>Payment date</span>
                <strong>{formatDate(payment.paidAt)}</strong>
              </div>
            </div>
          ))}

          <div style={styles.total}>
            <span>Total booking amount</span>
            <strong>{formatPrice(booking.totalAmountPaise)}</strong>
          </div>
        </section>

        <section style={styles.section}>
          <h3>Booking Information</h3>

          <div style={styles.row}>
            <span>Booking created</span>
            <strong>{formatDate(booking.createdAt)}</strong>
          </div>

          <div style={styles.row}>
            <span>Booking reference</span>
            <strong>{booking.bookingReference}</strong>
          </div>
        </section>

        <div className="no-print" style={styles.actions}>
          <button
            style={styles.printButton}
            onClick={() => window.print()}
          >
            Print / Save as PDF
          </button>

          <Link to="/bookings" style={styles.secondaryButton}>
            My Bookings
          </Link>

          <Link to="/" style={styles.secondaryButton}>
            Discover Events
          </Link>
        </div>

        <p style={styles.footer}>
          Please keep your booking reference for future communication.
        </p>
      </div>

      <style>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
          }

          .confirmation-card {
            background: white !important;
            color: black !important;
            border: none !important;
            box-shadow: none !important;
            max-width: 100% !important;
          }

          .no-print {
            display: none !important;
          }

          * {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0b1020",
    color: "#f8fafc",
    padding: "35px 18px",
    fontFamily: "Arial, sans-serif",
  },
  card: {
    maxWidth: "760px",
    margin: "0 auto",
    padding: "30px",
    background: "#151c2e",
    border: "1px solid #374151",
    borderRadius: "16px",
    boxShadow: "0 15px 45px rgba(0,0,0,0.25)",
  },
  hero: {
    textAlign: "center",
    padding: "15px 0 25px",
  },
  successIcon: {
    width: "65px",
    height: "65px",
    margin: "0 auto 15px",
    borderRadius: "50%",
    background: "#14532d",
    color: "#86efac",
    fontSize: "38px",
    lineHeight: "65px",
    fontWeight: "bold",
  },
  pendingIcon: {
    width: "65px",
    height: "65px",
    margin: "0 auto 15px",
    borderRadius: "50%",
    background: "#78350f",
    color: "#fde68a",
    fontSize: "38px",
    lineHeight: "65px",
    fontWeight: "bold",
  },
  subtitle: {
    color: "#94a3b8",
    lineHeight: 1.6,
  },
  referenceBox: {
    textAlign: "center",
    padding: "22px",
    background: "#202b43",
    borderRadius: "12px",
    marginBottom: "25px",
  },
  label: {
    color: "#94a3b8",
    fontSize: "12px",
    letterSpacing: "1.5px",
  },
  confirmedBadge: {
    display: "inline-block",
    marginTop: "8px",
    padding: "6px 13px",
    background: "#14532d",
    color: "#86efac",
    borderRadius: "20px",
    fontSize: "12px",
  },
  pendingBadge: {
    display: "inline-block",
    marginTop: "8px",
    padding: "6px 13px",
    background: "#78350f",
    color: "#fde68a",
    borderRadius: "20px",
    fontSize: "12px",
  },
  section: {
    marginTop: "25px",
    paddingBottom: "20px",
    borderBottom: "1px solid #374151",
  },
  ticket: {
    padding: "16px",
    marginTop: "15px",
    background: "#202b43",
    borderRadius: "10px",
  },
  detail: {
    color: "#cbd5e1",
    fontSize: "14px",
    lineHeight: 1.7,
  },
  venue: {
    marginTop: "12px",
    padding: "12px",
    background: "#151c2e",
    borderRadius: "8px",
    color: "#cbd5e1",
    fontSize: "14px",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    padding: "11px 0",
    color: "#cbd5e1",
    fontSize: "14px",
  },
  paymentDetails: {
    marginTop: "8px",
    paddingTop: "8px",
    borderTop: "1px solid #374151",
  },
  total: {
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    marginTop: "15px",
    paddingTop: "18px",
    borderTop: "1px solid #64748b",
    fontSize: "18px",
    color: "#ffffff",
  },
  green: {
    color: "#86efac",
  },
  yellow: {
    color: "#fde68a",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    marginTop: "28px",
  },
  printButton: {
    flex: "1 1 180px",
    padding: "13px",
    border: "none",
    borderRadius: "8px",
    background: "#7c3aed",
    color: "white",
    fontWeight: "bold",
    cursor: "pointer",
  },
  secondaryButton: {
    flex: "1 1 140px",
    padding: "13px",
    borderRadius: "8px",
    background: "#29364f",
    color: "white",
    textAlign: "center",
    textDecoration: "none",
    fontSize: "14px",
  },
  link: {
    color: "#c4b5fd",
  },
  error: {
    color: "#fca5a5",
  },
  footer: {
    marginTop: "25px",
    textAlign: "center",
    color: "#94a3b8",
    fontSize: "12px",
  },
};

export default BookingConfirmation;
