import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h2 style={styles.logo}>Evently.</h2>

        <nav style={styles.nav}>
          <button style={styles.navButton} onClick={() => navigate("/")}>
            Discover Events
          </button>
          <button style={styles.logoutButton} onClick={handleLogout}>
            Logout
          </button>
        </nav>
      </header>

      <main style={styles.main}>
        <section style={styles.welcome}>
          <p style={styles.eyebrow}>CUSTOMER DASHBOARD</p>
          <h1>Welcome back, {user?.name || "Customer"}!</h1>
          <p>Discover exciting experiences and manage your bookings.</p>
        </section>

        <section style={styles.grid}>
          <article style={styles.card}>
            <h3>Discover Events</h3>
            <p>Explore concerts, sports, workshops and more.</p>
            <button onClick={() => navigate("/")}>Explore Events</button>
          </article>

          <article style={styles.card}>
            <h3>My Bookings</h3>
            <p>View and manage your event reservations.</p>
            <button onClick={() => navigate("/bookings")}>
              View Bookings
            </button>
          </article>

          <article style={styles.card}>
            <h3>My Account</h3>
            <p>Account information</p>
            <p><strong>Name:</strong> {user?.name || "Not available"}</p>
            <p><strong>Email:</strong> {user?.email || "Not available"}</p>
            <p><strong>Role:</strong> {user?.role || "Not available"}</p>
          </article>
        </section>
      </main>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#111827",
    color: "#f9fafb",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    padding: "20px 6%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "1px solid #374151",
  },
  logo: { color: "#a78bfa", fontSize: "26px", margin: 0 },
  nav: { display: "flex", gap: "12px" },
  navButton: {
    padding: "10px 16px",
    border: "1px solid #4b5563",
    borderRadius: "8px",
    background: "transparent",
    color: "white",
    cursor: "pointer",
  },
  logoutButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: "8px",
    background: "#7c3aed",
    color: "white",
    cursor: "pointer",
  },
  main: { maxWidth: "1100px", margin: "auto", padding: "50px 24px" },
  welcome: {
    padding: "35px",
    borderRadius: "16px",
    background: "linear-gradient(120deg, #312e81, #581c87)",
    marginBottom: "30px",
  },
  eyebrow: { color: "#c4b5fd", letterSpacing: "2px", fontSize: "12px" },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "20px",
  },
  card: {
    background: "#1f2937",
    padding: "25px",
    borderRadius: "14px",
    border: "1px solid #374151",
  },
};

export default Dashboard;
