import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  Clock,
  Flame,
  LayoutGrid,
  MapPin,
  Menu,
  Music,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Theater,
  Ticket,
  Trophy,
  User,
  Users,
  X,
  Zap,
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
import "./Home.css";

const HERO_MOSAIC_TILES = [
  { label: "Theatre", image: catTheatreImg },
  { label: "Conferences", image: catConferencesImg },
  { label: "Sports", image: catSportsImg },
  { label: "Comedy", image: catComedyImg },
  { label: "Music", image: heroConcertImg },
  { label: "Workshops", image: catWorkshopsImg },
];

const CATEGORY_GRADIENTS = {
  music: "linear-gradient(135deg, #3b1d8a 0%, #6d4aff 55%, #a78bfa 100%)",
  theatre: "linear-gradient(135deg, #6b1d3a 0%, #9d174d 55%, #f472b6 100%)",
  workshops: "linear-gradient(135deg, #1e293b 0%, #334155 55%, #64748b 100%)",
  sports: "linear-gradient(135deg, #064e3b 0%, #059669 55%, #34d399 100%)",
  comedy: "linear-gradient(135deg, #78350f 0%, #d97706 55%, #fbbf24 100%)",
  default: "linear-gradient(135deg, #191632 0%, #4f35d8 60%, #a78bfa 100%)",
};

function getCategoryIcon(slug = "") {
  const s = slug.toLowerCase();
  if (s.includes("music")) return <Music size={14} aria-hidden="true" />;
  if (s.includes("theatre") || s.includes("theater")) {
    return <Theater size={14} aria-hidden="true" />;
  }
  if (s.includes("workshop")) return <Users size={14} aria-hidden="true" />;
  if (s.includes("sport")) return <Trophy size={14} aria-hidden="true" />;
  return <LayoutGrid size={14} aria-hidden="true" />;
}

function getCategoryVisual(slug = "") {
  const s = slug.toLowerCase();
  for (const key of Object.keys(CATEGORY_GRADIENTS)) {
    if (key !== "default" && s.includes(key)) {
      return CATEGORY_GRADIENTS[key];
    }
  }
  return CATEGORY_GRADIENTS.default;
}

function Home() {
  usePageTitle("Evently | Discover Events");
  const { user, isAuthenticated } = useAuth();

  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedCity, setSelectedCity] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchFilteredEvents = async (overrides = {}) => {
    try {
      setLoading(true);
      setError("");
      const params = {};
      const qSearch = overrides.searchTerm ?? searchTerm;
      const qStart = overrides.startDate ?? startDate;
      const qEnd = overrides.endDate ?? endDate;
      const qMin = overrides.minPrice ?? minPrice;
      const qMax = overrides.maxPrice ?? maxPrice;

      if (qSearch.trim()) params.search = qSearch.trim();
      if (qStart) params.startDate = qStart;
      if (qEnd) params.endDate = qEnd;
      if (qMin !== "") params.minPrice = qMin;
      if (qMax !== "") params.maxPrice = qMax;

      const response = await api.get("/events", { params });
      setEvents(response.data?.data?.events || []);
    } catch (err) {
      console.error("Homepage filter error:", err);
      setError("Unable to load events. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  const handleClearFilters = () => {
    setSelectedCategory("all");
    setSelectedCity("all");
    setSearchTerm("");
    setStartDate("");
    setEndDate("");
    setMinPrice("");
    setMaxPrice("");
    fetchFilteredEvents({
      searchTerm: "",
      startDate: "",
      endDate: "",
      minPrice: "",
      maxPrice: "",
    });
  };

  const fetchHomeData = async () => {
    try {
      setLoading(true);
      setError("");

      const [eventsResponse, categoriesResponse] = await Promise.all([
        api.get("/events"),
        api.get("/categories"),
      ]);

      setEvents(eventsResponse.data?.data?.events || []);
      setCategories(categoriesResponse.data?.data?.categories || []);
    } catch (err) {
      console.error("Homepage data error:", err);
      setError("Unable to load events. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadInitial = async () => {
      try {
        setLoading(true);
        setError("");

        const [eventsResponse, categoriesResponse] = await Promise.all([
          api.get("/events"),
          api.get("/categories"),
        ]);

        setEvents(eventsResponse.data?.data?.events || []);
        setCategories(categoriesResponse.data?.data?.categories || []);
      } catch (err) {
        console.error("Homepage data error:", err);
        setError("Unable to load events. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    loadInitial();
  }, []);

  const availableCities = useMemo(() => {
    const citySet = new Set();
    events.forEach((ev) => {
      const city = ev.venue?.city?.trim();
      if (city) citySet.add(city);
    });
    return Array.from(citySet).sort((a, b) => a.localeCompare(b));
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesCategory =
        selectedCategory === "all" ||
        event.category?.slug === selectedCategory;
      const matchesCity =
        selectedCity === "all" ||
        event.venue?.city?.trim().toLowerCase() ===
          selectedCity.trim().toLowerCase();
      return matchesCategory && matchesCity;
    });
  }, [events, selectedCategory, selectedCity]);

  const featuredEvent = filteredEvents[0] || null;
  const supportingEvents = filteredEvents.slice(1, 3);
  const upcomingEvents = featuredEvent
    ? filteredEvents.filter((ev) => ev.id !== featuredEvent.id)
    : filteredEvents;

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const formatTime = (date) =>
    new Date(date).toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });

  const formatPrice = (ticketTypes) => {
    if (!ticketTypes?.length) return "Price unavailable";
    const prices = ticketTypes.map((ticket) => Number(ticket.pricePaise) / 100);
    const lowestPrice = Math.min(...prices);
    return `From ₹${lowestPrice.toLocaleString("en-IN")}`;
  };

  const getAvailableSeats = (ticketTypes) => {
    if (!ticketTypes?.length) return null;
    const total = ticketTypes.reduce((sum, t) => {
      if (typeof t.totalQuantity !== "number") return sum;
      const used = (t.reservedQuantity || 0) + (t.soldQuantity || 0);
      return sum + Math.max(0, t.totalQuantity - used);
    }, 0);
    return total > 0 ? `${total} seats left` : "Sold out";
  };

  const locationLabel =
    selectedCity === "all" ? "All Locations" : selectedCity;

  return (
    <div className="ev-page">
      {/* SECTION A — STICKY NAVIGATION */}
      <header className="ev-nav-wrap">
        <div className="ev-container ev-nav">
          <Link to="/" className="ev-logo">
            <EventlyLogo theme="dark" />
          </Link>

          <nav className="ev-nav-links" aria-label="Primary navigation">
            <a href="#events" className="ev-nav-link">
              Discover
            </a>
            <a href="#categories" className="ev-nav-link">
              Categories
            </a>
            <a href="#why-evently" className="ev-nav-link">
              About
            </a>
          </nav>

          <div className="ev-nav-actions">
            {isAuthenticated ? (
              <>
                <span className="ev-user-pill">
                  <User size={14} aria-hidden="true" />
                  Hi, {user?.name || "Customer"}
                </span>
                <Link to="/dashboard" className="ev-btn-ghost">
                  Dashboard
                </Link>
                <Link to="/bookings" className="ev-btn-primary">
                  My Bookings
                </Link>
                {user?.role === "ADMIN" && (
                  <Link to="/admin" className="ev-btn-admin">
                    <Shield size={14} aria-hidden="true" />
                    Admin
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link to="/login" className="ev-btn-ghost">
                  Login
                </Link>
                <Link to="/register" className="ev-btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="ev-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`ev-mobile-menu ${mobileMenuOpen ? "is-open" : ""}`}>
          <a
            href="#events"
            className="ev-nav-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            Discover
          </a>
          <a
            href="#categories"
            className="ev-nav-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            Categories
          </a>
          <a
            href="#why-evently"
            className="ev-nav-link"
            onClick={() => setMobileMenuOpen(false)}
          >
            About
          </a>
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" className="ev-btn-ghost">
                Dashboard
              </Link>
              <Link to="/bookings" className="ev-btn-primary">
                My Bookings
              </Link>
              {user?.role === "ADMIN" && (
                <Link to="/admin" className="ev-btn-admin">
                  Admin Dashboard
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/login" className="ev-btn-ghost">
                Login
              </Link>
              <Link to="/register" className="ev-btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* SECTION B — CINEMATIC MULTI-CATEGORY HERO */}
        <section className="ev-hero">
          <div className="ev-hero-overlay" />

          <div className="ev-container ev-hero-layout">
            <div className="ev-hero-inner">
              <p className="ev-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                DISCOVER EXPERIENCES
              </p>
              <h1 className="ev-hero-title">
                Make plans.
                <br />
                Make <span className="ev-hero-accent">memories.</span>
              </h1>
              <p className="ev-hero-sub">
                Discover experiences worth looking forward to. Find your next
                event and make every moment count.
              </p>
              <div className="ev-hero-ctas">
                <a href="#events" className="ev-btn-primary">
                  <Search size={16} aria-hidden="true" />
                  Explore Events
                </a>
                <a href="#categories" className="ev-btn-secondary-dark">
                  <LayoutGrid size={16} aria-hidden="true" />
                  Browse Categories
                </a>
              </div>
            </div>

            <div className="ev-hero-mosaic" aria-hidden="true">
              {HERO_MOSAIC_TILES.map((tile) => (
                <div key={tile.label} className="ev-mosaic-tile">
                  <img
                    src={tile.image}
                    alt=""
                    className="ev-mosaic-img"
                  />
                  <div className="ev-mosaic-scrim" />
                  <span className="ev-mosaic-label">{tile.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FLOATING HERO SEARCH BAR */}
        <div className="ev-container ev-hero-search-wrap">
          <form
            className="ev-hero-search"
            onSubmit={(e) => {
              e.preventDefault();
              fetchFilteredEvents();
              document.getElementById("events")?.scrollIntoView({
                behavior: "smooth",
              });
            }}
          >
            <div className="ev-hero-search-input-wrap">
              <Search size={18} color="#777487" aria-hidden="true" />
              <input
                type="text"
                className="ev-hero-search-input"
                placeholder="Search events, concerts, workshops..."
                aria-label="Hero search events"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="ev-hero-search-divider" />

            <select
              aria-label="Hero location selector"
              className="ev-hero-location-select"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
            >
              <option value="all">All Locations</option>
              {availableCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>

            <button type="submit" className="ev-btn-primary">
              Search
            </button>
          </form>
        </div>

        {/* SECTION C & D — LOCATION SELECTOR & EVENT CATEGORIES */}
        <section id="categories" className="ev-container">
          <div className="ev-discovery-bar">
            <div className="ev-location-heading">
              <MapPin size={22} color="#6D4AFF" aria-hidden="true" />
              <h2>Explore events in</h2>
              <select
                aria-label="Explore events by location"
                className="ev-location-select-inline"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
              >
                <option value="all">All Locations</option>
                {availableCities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div className="ev-categories" role="group" aria-label="Event categories">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`ev-cat-pill ${
                  selectedCategory === "all" ? "is-active" : ""
                }`}
              >
                <LayoutGrid size={14} aria-hidden="true" />
                All Events
              </button>

              {categories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => setSelectedCategory(category.slug)}
                  className={`ev-cat-pill ${
                    selectedCategory === category.slug ? "is-active" : ""
                  }`}
                >
                  {getCategoryIcon(category.slug)}
                  {category.name}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION E — FEATURED EVENTS */}
        {!loading && !error && featuredEvent && (
          <section className="ev-section ev-container">
            <div className="ev-section-head">
              <div>
                <div className="ev-section-title-row">
                  <Flame size={22} color="#ea580c" aria-hidden="true" />
                  <h2>Featured Events</h2>
                </div>
                <p className="ev-section-sub">
                  Spotlight experiences in {locationLabel}
                </p>
              </div>
              <a href="#events" className="ev-view-link">
                View All Events <ArrowRight size={14} aria-hidden="true" />
              </a>
            </div>

            <div className="ev-featured-grid">
              <article
                className="ev-featured-main"
                style={{
                  background: getCategoryVisual(featuredEvent.category?.slug),
                }}
              >
                <div className="ev-featured-main-overlay" />
                <div className="ev-featured-top-badges">
                  <span className="ev-badge-pill">
                    {getCategoryIcon(featuredEvent.category?.slug)}
                    {featuredEvent.category?.name || "Event"}
                  </span>
                  <span className="ev-badge-pill ev-badge-featured">
                    <Star size={13} aria-hidden="true" />
                    Featured
                  </span>
                </div>

                <div className="ev-featured-main-content">
                  <h3 className="ev-featured-title">{featuredEvent.title}</h3>
                  <div className="ev-featured-meta">
                    <span>
                      <Calendar size={15} aria-hidden="true" />
                      {formatDate(featuredEvent.startAt)} •{" "}
                      {formatTime(featuredEvent.startAt)}
                    </span>
                    <span>
                      <MapPin size={15} aria-hidden="true" />
                      {featuredEvent.venue?.name || "Venue TBA"}
                      {featuredEvent.venue?.city
                        ? `, ${featuredEvent.venue.city}`
                        : ""}
                    </span>
                  </div>
                  <div className="ev-featured-footer">
                    <span className="ev-price-lg">
                      {formatPrice(featuredEvent.ticketTypes)}
                    </span>
                    <Link
                      to={`/events/${featuredEvent.id}`}
                      className="ev-btn-primary"
                    >
                      View Details <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>

              {supportingEvents.length > 0 && (
                <div className="ev-featured-side">
                  {supportingEvents.map((ev) => (
                    <article key={ev.id} className="ev-support-card">
                      <div
                        className="ev-support-visual"
                        style={{
                          background: getCategoryVisual(ev.category?.slug),
                        }}
                      >
                        <span className="ev-badge-pill">
                          {ev.category?.name || "Event"}
                        </span>
                      </div>
                      <div className="ev-support-body">
                        <Link
                          to={`/events/${ev.id}`}
                          className="ev-support-title"
                        >
                          {ev.title}
                        </Link>
                        <div className="ev-card-meta">
                          <span>
                            <Calendar size={14} aria-hidden="true" />
                            {formatDate(ev.startAt)} • {formatTime(ev.startAt)}
                          </span>
                          <span>
                            <MapPin size={14} aria-hidden="true" />
                            {ev.venue?.name || "Venue TBA"}
                            {ev.venue?.city ? `, ${ev.venue.city}` : ""}
                          </span>
                        </div>
                        <div className="ev-card-footer">
                          <span className="ev-price">
                            {formatPrice(ev.ticketTypes)}
                          </span>
                          <Link
                            to={`/events/${ev.id}`}
                            className="ev-view-link"
                            aria-label={`View details for ${ev.title}`}
                          >
                            <ArrowRight size={15} aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* SECTION F — UPCOMING EVENTS */}
        <section id="events" className="ev-section ev-container">
          <div className="ev-section-head">
            <div>
              <div className="ev-section-title-row">
                <Calendar size={22} color="#6D4AFF" aria-hidden="true" />
                <h2>Upcoming Events</h2>
              </div>
              <p className="ev-section-sub">
                Discover and book from a wide range of upcoming events
              </p>
            </div>
            <span className="ev-count-badge">
              {upcomingEvents.length} events available
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchFilteredEvents();
            }}
            className="ev-filter-bar"
          >
            <input
              aria-label="Search events"
              placeholder="Search events..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ev-input"
            />
            <input
              aria-label="Start date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="ev-input"
            />
            <input
              aria-label="End date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="ev-input"
            />
            <input
              aria-label="Min price"
              type="number"
              min="0"
              placeholder="Min ₹"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="ev-input"
            />
            <input
              aria-label="Max price"
              type="number"
              min="0"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="ev-input"
            />
            <button type="submit" className="ev-btn-primary">
              <SlidersHorizontal size={15} aria-hidden="true" />
              Apply Filters
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="ev-btn-clear"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Clear Filters
            </button>
          </form>

          {loading && (
            <div role="status" aria-live="polite">
              <p className="ev-section-sub" style={{ marginBottom: "16px" }}>
                Loading events...
              </p>
              <div className="ev-grid">
                <div className="ev-skeleton-card" />
                <div className="ev-skeleton-card" />
                <div className="ev-skeleton-card" />
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="ev-state-box" role="alert">
              <p className="ev-error-text">{error}</p>
              <button
                type="button"
                onClick={fetchHomeData}
                className="ev-btn-primary"
              >
                Try Again
              </button>
            </div>
          )}

          {!loading && !error && filteredEvents.length === 0 && (
            <div className="ev-state-box">
              <h3>No events found</h3>
              <p className="ev-section-sub" style={{ marginBottom: "16px" }}>
                No events match your current location, category, or filter
                selection.
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="ev-btn-primary"
              >
                Clear Filters
              </button>
            </div>
          )}

          {!loading && !error && upcomingEvents.length > 0 && (
            <div className="ev-grid">
              {upcomingEvents.map((event) => {
                const seatsText = getAvailableSeats(event.ticketTypes);
                return (
                  <article key={event.id} className="ev-card">
                    <div
                      className="ev-card-visual"
                      style={{
                        background: getCategoryVisual(event.category?.slug),
                      }}
                    >
                      <span className="ev-badge-pill">
                        {getCategoryIcon(event.category?.slug)}
                        {event.category?.name || "Event"}
                      </span>
                      {seatsText && (
                        <span className="ev-badge-pill">{seatsText}</span>
                      )}
                    </div>

                    <div className="ev-card-body">
                      <Link
                        to={`/events/${event.id}`}
                        className="ev-card-title"
                      >
                        {event.title}
                      </Link>
                      <p className="ev-card-desc">{event.description}</p>

                      <div className="ev-card-meta">
                        <span>
                          <Calendar size={14} aria-hidden="true" />
                          {formatDate(event.startAt)} •{" "}
                          {formatTime(event.startAt)}
                        </span>
                        <span>
                          <MapPin size={14} aria-hidden="true" />
                          {event.venue?.name || "Venue to be announced"}
                          {event.venue?.city ? ` • ${event.venue.city}` : ""}
                        </span>
                      </div>

                      <div className="ev-card-footer">
                        <strong className="ev-price">
                          {formatPrice(event.ticketTypes)}
                        </strong>
                        <Link
                          to={`/events/${event.id}`}
                          className="ev-view-link"
                        >
                          View Details{" "}
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION G — PROMOTIONAL BANNER */}
        <section className="ev-section ev-container">
          <div className="ev-promo">
            <div>
              <h2>Your next great experience starts here.</h2>
              <p>
                Explore events, discover new experiences, and keep your plans in
                one place.
              </p>
              <a href="#events" className="ev-btn-white">
                Discover Events <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
            <Ticket size={72} opacity={0.85} aria-hidden="true" />
          </div>
        </section>

        {/* SECTION H — WHY EVENTLY */}
        <section id="why-evently" className="ev-section ev-container">
          <div className="ev-section-head">
            <div>
              <div className="ev-section-title-row">
                <Zap size={22} color="#6D4AFF" aria-hidden="true" />
                <h2>Why Evently?</h2>
              </div>
              <p className="ev-section-sub">
                Everything you need to discover, book, and manage events.
              </p>
            </div>
          </div>

          <div className="ev-benefits-grid">
            <div className="ev-benefit-card">
              <div className="ev-benefit-icon">
                <Calendar size={20} aria-hidden="true" />
              </div>
              <h3>Discover Events</h3>
              <p>Find upcoming events that match your schedule and budget.</p>
            </div>
            <div className="ev-benefit-card">
              <div className="ev-benefit-icon">
                <LayoutGrid size={20} aria-hidden="true" />
              </div>
              <h3>Browse Categories</h3>
              <p>Explore events across music, theatre, workshops, and more.</p>
            </div>
            <div className="ev-benefit-card">
              <div className="ev-benefit-icon">
                <Ticket size={20} aria-hidden="true" />
              </div>
              <h3>Book Tickets</h3>
              <p>Reserve your seats and complete checkout through the platform.</p>
            </div>
            <div className="ev-benefit-card">
              <div className="ev-benefit-icon">
                <Clock size={20} aria-hidden="true" />
              </div>
              <h3>Manage Bookings</h3>
              <p>View your bookings and cancel eligible plans in one place.</p>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION I — FOOTER */}
      <footer className="ev-footer">
        <div className="ev-container">
          <div className="ev-footer-grid">
            <div>
              <Link to="/" className="ev-logo" style={{ marginBottom: "10px" }}>
                <EventlyLogo theme="dark" />
              </Link>
              <p style={{ margin: "10px 0 0", fontSize: "0.88rem" }}>
                Discover, book, and manage events effortlessly.
              </p>
            </div>

            <div>
              <h4>Explore</h4>
              <div className="ev-footer-links">
                <a href="#events">Discover Events</a>
                <a href="#categories">Categories</a>
              </div>
            </div>

            <div>
              <h4>Account</h4>
              <div className="ev-footer-links">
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

            {isAuthenticated && user?.role === "ADMIN" && (
              <div>
                <h4>Admin</h4>
                <div className="ev-footer-links">
                  <Link to="/admin">Admin Dashboard</Link>
                </div>
              </div>
            )}
          </div>

          <div className="ev-footer-bottom">
            © {new Date().getFullYear()} Evently. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
