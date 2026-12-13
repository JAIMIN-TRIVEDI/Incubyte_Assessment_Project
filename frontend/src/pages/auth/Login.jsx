import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Eye,
  EyeOff,
  Laptop,
  Lock,
  LogIn,
  Mail,
  Mic,
  Music,
  Star,
  Theater,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import { useAuth } from "../../context/useAuth";
import { usePageTitle } from "../../hooks/usePageTitle";
import EventlyLogo from "../../components/EventlyLogo";
import heroConcertImg from "../../assets/hero-concert.jpg";
import catTheatreImg from "../../assets/cat-theatre.jpg";
import catConferencesImg from "../../assets/cat-conferences.jpg";
import catSportsImg from "../../assets/cat-sports.jpg";
import catComedyImg from "../../assets/cat-comedy.jpg";
import catWorkshopsImg from "../../assets/cat-workshops.jpg";
import "./Login.css";

const CATEGORY_TILES = [
  { label: "Theatre", icon: Theater, image: catTheatreImg },
  { label: "Conferences", icon: Users, image: catConferencesImg },
  { label: "Sports", icon: Trophy, image: catSportsImg },
  { label: "Comedy", icon: Mic, image: catComedyImg },
  { label: "Music & Concerts", icon: Music, image: heroConcertImg },
  { label: "Workshops", icon: Laptop, image: catWorkshopsImg },
];

function Login() {
  usePageTitle("Login | Evently");
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setError("");
    setSubmitting(true);

    try {
      await login(form);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Login failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="lg-page">
      {/* Left Panel — Multi-Category Evently Branding */}
      <section className="lg-brand-panel" aria-label="Evently branding">
        <div className="lg-brand-top">
          <Link to="/" style={{ textDecoration: "none" }}>
            <EventlyLogo theme="dark" size={34} />
          </Link>
        </div>

        <div className="lg-brand-body">
          <div className="lg-brand-copy">
            <div className="lg-brand-rule" />
            <h2 className="lg-brand-title">
              Your next great experience is one sign-in away.
            </h2>
            <p className="lg-brand-sub">
              Discover unforgettable events, explore new experiences, and keep
              all your bookings in one place.
            </p>
          </div>

          <div className="lg-collage" aria-hidden="true">
            {CATEGORY_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <div key={tile.label} className="lg-tile">
                  <img
                    src={tile.image}
                    alt=""
                    aria-hidden="true"
                    className="lg-tile-img"
                  />
                  <div className="lg-tile-overlay" />
                  <span className="lg-tile-pill">
                    <Icon size={13} />
                    {tile.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg-brand-pillars" aria-hidden="true">
          <div className="lg-pillar">
            <span className="lg-pillar-icon">
              <Ticket size={18} />
            </span>
            <span>Discover Events</span>
          </div>
          <div className="lg-pillar">
            <span className="lg-pillar-icon">
              <Calendar size={18} />
            </span>
            <span>Book Tickets</span>
          </div>
          <div className="lg-pillar">
            <span className="lg-pillar-icon">
              <Star size={18} />
            </span>
            <span>Manage Bookings</span>
          </div>
        </div>
      </section>

      {/* Right Panel — Login Form */}
      <section className="lg-form-panel">
        <form onSubmit={handleSubmit} className="lg-card">
          <div className="lg-card-logo">
            <Link to="/">
              <EventlyLogo theme="light" size={34} />
            </Link>
          </div>

          <h1 className="lg-card-heading">Welcome back!</h1>
          <p className="lg-card-sub">Sign in to discover and book events.</p>

          {error && (
            <p className="lg-error" role="alert">
              {error}
            </p>
          )}

          <div className="lg-field">
            <label className="lg-label" htmlFor="email">
              Email Address
            </label>
            <div className="lg-input-wrap">
              <Mail size={16} className="lg-input-icon" aria-hidden="true" />
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
                className="lg-input"
              />
            </div>
          </div>

          <div className="lg-field">
            <label className="lg-label" htmlFor="password">
              Password
            </label>
            <div className="lg-input-wrap">
              <Lock size={16} className="lg-input-icon" aria-hidden="true" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                required
                className="lg-input has-toggle"
              />
              <button
                type="button"
                className="lg-toggle-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="lg-submit-btn">
            <LogIn size={17} aria-hidden="true" />
            {submitting ? "Signing in..." : "Sign In"}
          </button>

          <p className="lg-footer-text">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>

          <Link to="/" className="lg-home-link">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to home
          </Link>
        </form>
      </section>
    </main>
  );
}

export default Login;
