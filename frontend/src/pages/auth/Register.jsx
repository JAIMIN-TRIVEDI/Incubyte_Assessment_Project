import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Eye,
  EyeOff,
  Laptop,
  Lock,
  Mail,
  Mic,
  Music,
  Star,
  Theater,
  Ticket,
  Trophy,
  User,
  UserPlus,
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
import "./Register.css";

const CATEGORY_TILES = [
  { label: "Theatre", icon: Theater, image: catTheatreImg },
  { label: "Conferences", icon: Users, image: catConferencesImg },
  { label: "Sports", icon: Trophy, image: catSportsImg },
  { label: "Comedy", icon: Mic, image: catComedyImg },
  { label: "Music & Concerts", icon: Music, image: heroConcertImg },
  { label: "Workshops", icon: Laptop, image: catWorkshopsImg },
];

function Register() {
  usePageTitle("Create Account | Evently");
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    setForm((prev) => ({
      ...prev,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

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
    <main className="rg-page">
      {/* Left Panel — Multi-Category Evently Branding */}
      <section className="rg-brand-panel" aria-label="Evently branding">
        <div className="rg-brand-top">
          <Link to="/" style={{ textDecoration: "none" }}>
            <EventlyLogo theme="dark" size={34} />
          </Link>
        </div>

        <div className="rg-brand-body">
          <div>
            <div className="rg-brand-rule" />
            <h2 className="rg-brand-title">
              Every experience starts with a plan.
            </h2>
            <p className="rg-brand-sub">
              Discover events you&apos;ll love, from live entertainment and
              sports to workshops, conferences, theatre and everything in
              between.
            </p>
          </div>

          <div className="rg-collage" aria-hidden="true">
            {CATEGORY_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <div key={tile.label} className="rg-tile">
                  <img
                    src={tile.image}
                    alt=""
                    aria-hidden="true"
                    className="rg-tile-img"
                  />
                  <div className="rg-tile-overlay" />
                  <span className="rg-tile-pill">
                    <Icon size={13} />
                    {tile.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rg-brand-pillars" aria-hidden="true">
          <div className="rg-pillar">
            <span className="rg-pillar-icon">
              <Ticket size={18} />
            </span>
            <span>Discover Events</span>
          </div>
          <div className="rg-pillar">
            <span className="rg-pillar-icon">
              <Calendar size={18} />
            </span>
            <span>Book Tickets</span>
          </div>
          <div className="rg-pillar">
            <span className="rg-pillar-icon">
              <Star size={18} />
            </span>
            <span>Manage Bookings</span>
          </div>
        </div>
      </section>

      {/* Right Panel — Registration Form */}
      <section className="rg-form-panel">
        <form onSubmit={handleSubmit} className="rg-card">
          <div className="rg-card-logo">
            <Link to="/">
              <EventlyLogo theme="light" size={34} />
            </Link>
          </div>

          <h1 className="rg-card-heading">Create Account</h1>
          <p className="rg-card-sub">Join Evently and start booking events.</p>

          {error && (
            <p className="rg-error" role="alert">
              {error}
            </p>
          )}

          <div className="rg-field">
            <label className="rg-label" htmlFor="name">
              Full Name
            </label>
            <div className="rg-input-wrap">
              <User size={16} className="rg-input-icon" aria-hidden="true" />
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Enter your full name"
                value={form.name}
                onChange={handleChange}
                required
                className="rg-input"
              />
            </div>
          </div>

          <div className="rg-field">
            <label className="rg-label" htmlFor="email">
              Email Address
            </label>
            <div className="rg-input-wrap">
              <Mail size={16} className="rg-input-icon" aria-hidden="true" />
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
                className="rg-input"
              />
            </div>
          </div>

          <div className="rg-field">
            <label className="rg-label" htmlFor="password">
              Password
            </label>
            <div className="rg-input-wrap">
              <Lock size={16} className="rg-input-icon" aria-hidden="true" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a password"
                value={form.password}
                onChange={handleChange}
                required
                className="rg-input has-toggle"
              />
              <button
                type="button"
                className="rg-toggle-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="rg-submit-btn">
            <UserPlus size={17} aria-hidden="true" />
            {submitting ? "Creating account..." : "Create Account"}
          </button>

          <p className="rg-footer-text">
            Already have an account? <Link to="/login">Sign In</Link>
          </p>

          <Link to="/" className="rg-home-link">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to home
          </Link>
        </form>
      </section>
    </main>
  );
}

export default Register;
