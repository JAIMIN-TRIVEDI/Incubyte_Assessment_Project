import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await register(form);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Registration failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={styles.container}>
      <form onSubmit={handleSubmit} style={styles.card}>
        <h1 style={styles.heading}>Create Account</h1>
        <p style={styles.subtitle}>Join us and discover amazing events.</p>

        {error && <p style={styles.error}>{error}</p>}

        <label style={styles.label} htmlFor="name">Full Name</label>
        <input
          id="name"
          name="name"
          type="text"
          placeholder="Your full name"
          value={form.name}
          onChange={handleChange}
          required
          style={styles.input}
        />

        <label style={styles.label} htmlFor="email">Email Address</label>
        <input
          id="email"
          name="email"
          type="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={handleChange}
          required
          style={styles.input}
        />

        <label style={styles.label} htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          placeholder="Create a password"
          value={form.password}
          onChange={handleChange}
          required
          style={styles.input}
        />

        <button type="submit" disabled={submitting} style={styles.button}>
          {submitting ? "Creating account..." : "Create Account"}
        </button>

        <p style={styles.footer}>
          Already registered? <Link to="/login">Sign in</Link>
        </p>

        <Link to="/" style={styles.homeLink}>Back to home</Link>
      </form>
    </main>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    padding: "24px",
    background: "#111827",
  },
  card: {
    width: "100%",
    maxWidth: "420px",
    padding: "36px",
    borderRadius: "16px",
    background: "#1f2937",
    color: "#f9fafb",
    boxSizing: "border-box",
  },
  heading: { margin: "0 0 8px", fontSize: "30px" },
  subtitle: { color: "#9ca3af", marginBottom: "28px" },
  label: { display: "block", marginBottom: "8px", marginTop: "18px" },
  input: {
    width: "100%",
    padding: "13px",
    borderRadius: "8px",
    border: "1px solid #4b5563",
    background: "#111827",
    color: "#fff",
    boxSizing: "border-box",
  },
  button: {
    width: "100%",
    marginTop: "26px",
    padding: "14px",
    border: "none",
    borderRadius: "8px",
    background: "#7c3aed",
    color: "#fff",
    fontWeight: "bold",
    cursor: "pointer",
  },
  error: { color: "#fca5a5", background: "#450a0a", padding: "10px", borderRadius: "8px" },
  footer: { textAlign: "center", marginTop: "24px", color: "#d1d5db" },
  homeLink: { display: "block", textAlign: "center", marginTop: "16px", color: "#c4b5fd" },
};

export default Register;
