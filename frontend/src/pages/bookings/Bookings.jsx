import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";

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

function Bookings() {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [processingBookingId, setProcessingBookingId] = useState(null);
  const [cancellingBookingId, setCancellingBookingId] = useState(null);

  const fetchBookings = useCallback(async () => {
    try {
      const response = await api.get("/bookings/my");
      const data = response.data?.data;

      const records = Array.isArray(data)
        ? data
        : data?.bookings || data?.results || [];

      setBookings(records);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load bookings."
      );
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
          setError(
            err.response?.data?.message || "Unable to load bookings."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadBookings();

    return () => {
      active = false;
    };
  }, []);

  const payForBooking = async (booking) => {
    if (processingBookingId) return;

    setProcessingBookingId(booking.id);
    setError("");
    setPaymentMessage("");

    try {
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded) {
        throw new Error("Unable to load Razorpay Checkout. Check your internet connection.");
      }

      // Ask our backend to create the Razorpay order.
      const orderResponse = await api.post("/payments/create-order", {
        bookingId: booking.id,
      });

      const orderData = orderResponse.data?.data;
      const razorpayOrder = orderData?.razorpayOrder;
      const keyId = orderData?.keyId;

      if (!keyId || !razorpayOrder?.id || !razorpayOrder?.amount) {
        throw new Error("The server returned incomplete payment order details.");
      }

      const options = {
        key: keyId,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || "INR",
        name: "Evently",
        description: "Event ticket booking",
        order_id: razorpayOrder.id,

        handler: async (paymentResponse) => {
          try {
            setPaymentMessage("Verifying your payment...");

            const verificationResponse = await api.post("/payments/verify", {
              bookingId: booking.id,
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
            });

            if (verificationResponse.data?.success) {
              navigate(`/booking-confirmation/${booking.id}`, {
                replace: true,
              });
            } else {
              throw new Error(
                verificationResponse.data?.message ||
                "Payment verification was not successful."
              );
            }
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
            setPaymentMessage("Checkout closed. Your booking remains subject to its expiry time.");
            setProcessingBookingId(null);
          },
        },

        theme: {
          color: "#7c3aed",
        },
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
        err.response?.data?.message ||
        err.message ||
        "Unable to start checkout."
      );
      setProcessingBookingId(null);
    }
  };

  const formatPrice = (paise) =>
    `INR ${(Number(paise || 0) / 100).toLocaleString("en-IN")}`;

  const formatDate = (date) =>
    date ? new Date(date).toLocaleString("en-IN") : "Unavailable";

  if (loading) {
    return <main style={styles.page}>Loading your bookings...</main>;
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <Link to="/" style={styles.link}>? Discover Events</Link>
        <h1>My Bookings</h1>
        <p>Manage your event reservations.</p>
      </header>

      {error && <p style={styles.error}>{error}</p>}
      {paymentMessage && <p style={styles.success}>{paymentMessage}</p>}

      {!error && bookings.length === 0 && (
        <section style={styles.card}>
          <h2>No bookings yet</h2>
          <p>Your reservations will appear here.</p>
          <Link to="/">Explore Events</Link>
        </section>
      )}

      {bookings.map((booking) => (
        <section key={booking.id} style={styles.card}>
          <div style={styles.topRow}>
            <div>
              <p style={styles.muted}>BOOKING REFERENCE</p>
              <h2>{booking.bookingReference || "Unavailable"}</h2>
            </div>

            <span style={styles.status}>
              {booking.status}
            </span>
          </div>

          <hr style={styles.divider} />

          <h3>Event Tickets</h3>

          {booking.items?.map((item) => (
            <div key={item.id} style={styles.ticket}>
              <div>
                <strong>
                  {item.ticketType?.event?.title || "Event"}
                </strong>
                <p style={styles.muted}>
                  {item.ticketType?.name || "Ticket"}
                </p>
                <p style={styles.muted}>
                  Quantity: {item.quantity}
                </p>
              </div>

              <strong>{formatPrice(item.subtotalPaise)}</strong>
            </div>
          ))}

          <div style={styles.total}>
            <span>Total Amount</span>
            <strong>{formatPrice(booking.totalAmountPaise)}</strong>
          </div>

          <p style={styles.muted}>
            Created: {formatDate(booking.createdAt)}
          </p>

          {booking.status === "PENDING" && (
            <>
              <p style={styles.expiry}>
                Payment deadline: {formatDate(booking.expiresAt)}
              </p>

              <button
                style={styles.payButton}
                disabled={Boolean(processingBookingId || cancellingBookingId)}
                onClick={() => payForBooking(booking)}
              >
                {processingBookingId === booking.id
                  ? "Processing..."
                  : "Pay Now"}
              </button>

              <button
                style={styles.cancelButton}
                disabled={Boolean(processingBookingId || cancellingBookingId)}
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Are you sure you want to cancel this booking?"
                    )
                  ) {
                    return;
                  }

                  setError("");
                  setPaymentMessage("");
                  setCancellingBookingId(booking.id);

                  try {
                    await api.delete(`/bookings/${booking.id}`);
                    setPaymentMessage("Booking cancelled successfully.");
                    await fetchBookings();
                  } catch (err) {
                    setError(
                      err.response?.data?.message ||
                        "Unable to cancel booking."
                    );
                  } finally {
                    setCancellingBookingId(null);
                  }
                }}
              >
                {cancellingBookingId === booking.id
                  ? "Cancelling..."
                  : "Cancel Booking"}
              </button>
            </>
          )}

          {booking.status === "CONFIRMED" && (
            <>
              <button
                style={styles.confirmationButton}
                onClick={() =>
                  navigate(`/booking-confirmation/${booking.id}`)
                }
              >
                View Confirmation
              </button>

              <button
                style={styles.cancelButton}
                disabled={Boolean(processingBookingId || cancellingBookingId)}
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Are you sure you want to cancel this booking?"
                    )
                  ) {
                    return;
                  }

                  setError("");
                  setPaymentMessage("");
                  setCancellingBookingId(booking.id);

                  try {
                    const res = await api.delete(`/bookings/${booking.id}`);
                    const refundStatus =
                      res.data?.data?.booking?.refundStatus;
                    setPaymentMessage(
                      refundStatus === "PENDING"
                        ? "Booking cancelled. Refund is pending manual processing."
                        : "Booking cancelled successfully."
                    );
                    await fetchBookings();
                  } catch (err) {
                    setError(
                      err.response?.data?.message ||
                        "Unable to cancel booking."
                    );
                  } finally {
                    setCancellingBookingId(null);
                  }
                }}
              >
                {cancellingBookingId === booking.id
                  ? "Cancelling..."
                  : "Cancel Booking"}
              </button>
            </>
          )}

          <p style={styles.muted}>
            Currency: {booking.currency}
          </p>
        </section>
      ))}
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0b1020",
    color: "#f8fafc",
    padding: "35px 20px",
    fontFamily: "Arial, sans-serif",
  },
  header: { maxWidth: "850px", margin: "auto" },
  link: { color: "#c4b5fd", textDecoration: "none" },
  card: {
    maxWidth: "850px",
    margin: "25px auto",
    padding: "25px",
    background: "#151c2e",
    border: "1px solid #374151",
    borderRadius: "12px",
  },
  topRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    flexWrap: "wrap",
  },
  status: {
    background: "#78350f",
    color: "#fde68a",
    padding: "7px 13px",
    borderRadius: "20px",
    fontSize: "13px",
  },
  muted: { color: "#94a3b8", fontSize: "13px" },
  divider: { borderColor: "#374151", margin: "20px 0" },
  ticket: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    borderBottom: "1px solid #374151",
    padding: "15px 0",
  },
  total: {
    display: "flex",
    justifyContent: "space-between",
    marginTop: "22px",
    fontSize: "18px",
  },
  expiry: { color: "#fbbf24", fontSize: "13px" },
  error: { color: "#fca5a5", textAlign: "center" },
  success: { color: "#86efac", textAlign: "center" },
  payButton: {
    width: "100%",
    marginTop: "12px",
    padding: "13px",
    border: "none",
    borderRadius: "8px",
    background: "#7c3aed",
    color: "white",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },

  confirmationButton: {
    width: "100%",
    marginTop: "12px",
    padding: "13px",
    border: "1px solid #16a34a",
    borderRadius: "8px",
    background: "#14532d",
    color: "white",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },

  cancelButton: {
    width: "100%",
    marginTop: "10px",
    padding: "13px",
    border: "none",
    borderRadius: "8px",
    background: "#dc2626",
    color: "white",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },
};

export default Bookings;
