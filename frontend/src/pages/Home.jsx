import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

function Home() {
  const { user, isAuthenticated } = useAuth();

  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  useEffect(() => {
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

    fetchHomeData();
  }, []);

  const filteredEvents =
    selectedCategory === "all"
      ? events
      : events.filter(
          (event) => event.category?.slug === selectedCategory
        );

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const formatPrice = (ticketTypes) => {
    if (!ticketTypes?.length) return "Price unavailable";

    const prices = ticketTypes.map(
      (ticket) => Number(ticket.pricePaise) / 100
    );

    const lowestPrice = Math.min(...prices);

    return `From ?${lowestPrice.toLocaleString("en-IN")}`;
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <Link to="/" style={styles.logo}>Evently.</Link>

        <nav style={styles.navigation}>
          {isAuthenticated ? (
            <>
              <span style={styles.userName}>
                Hi, {user?.name || "Customer"}
              </span>
              <Link to="/dashboard" style={styles.navLink}>
                Dashboard
              </Link>
              <Link to="/bookings" style={styles.navButton}>
                My Bookings
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" style={styles.navLink}>Login</Link>
              <Link to="/register" style={styles.navButton}>
                Get Started
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section style={styles.hero}>
          <p style={styles.eyebrow}>DISCOVER EXPERIENCES</p>
          <h1 style={styles.heroTitle}>
            Find your next
            <br />
            <span style={styles.highlight}>unforgettable event.</span>
          </h1>
          <p style={styles.heroText}>
            Discover concerts, comedy, sports, workshops and experiences
            happening around you.
          </p>
          <a href="#events" style={styles.heroButton}>
            Explore Events
          </a>
        </section>

        <section id="events" style={styles.eventSection}>
          <div style={styles.sectionHeader}>
            <div>
              <p style={styles.eyebrow}>WHAT'S HAPPENING</p>
              <h2>Explore Events</h2>
            </div>
            <span style={styles.eventCount}>
              {events.length} events available
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchFilteredEvents();
            }}
            style={styles.searchFilterBar}
          >
            <input
              aria-label="Search events"
              placeholder="Search events..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={styles.filterInput}
            />
            <input
              aria-label="Start date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={styles.filterInput}
            />
            <input
              aria-label="End date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={styles.filterInput}
            />
            <input
              aria-label="Min price"
              type="number"
              min="0"
              placeholder="Min ₹"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              style={styles.filterInput}
            />
            <input
              aria-label="Max price"
              type="number"
              min="0"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              style={styles.filterInput}
            />
            <button type="submit" style={styles.heroButton}>
              Apply Filters
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              style={styles.clearButton}
            >
              Clear Filters
            </button>
          </form>

          <div style={styles.categories}>
            <button
              onClick={() => setSelectedCategory("all")}
              style={{
                ...styles.categoryButton,
                ...(selectedCategory === "all" ? styles.activeCategory : {}),
              }}
            >
              All Events
            </button>

            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.slug)}
                style={{
                  ...styles.categoryButton,
                  ...(selectedCategory === category.slug
                    ? styles.activeCategory
                    : {}),
                }}
              >
                {category.name}
              </button>
            ))}
          </div>

          {loading && <p style={styles.message}>Loading events...</p>}

          {!loading && error && (
            <p style={styles.error}>{error}</p>
          )}

          {!loading && !error && filteredEvents.length === 0 && (
            <div style={styles.empty}>
              <h3>No events found</h3>
              <p>Try selecting another category.</p>
            </div>
          )}

          {!loading && !error && filteredEvents.length > 0 && (
            <div style={styles.eventGrid}>
              {filteredEvents.map((event) => (
                <article key={event.id} style={styles.eventCard}>
                  <div style={styles.eventVisual}>
                    <span style={styles.eventCategory}>
                      {event.category?.name || "Event"}
                    </span>
                    <span style={styles.eventDate}>
                      {formatDate(event.startAt)}
                    </span>
                  </div>

                  <div style={styles.eventContent}>
                    <h3>
  <Link
    to={`/events/${event.id}`}
    style={{ color: "#f8fafc", textDecoration: "none" }}
  >
    {event.title}
  </Link>
</h3>
                    <p style={styles.description}>
                      {event.description}
                    </p>

                    <p style={styles.venue}>
                      {event.venue?.name || "Venue to be announced"}
                      {event.venue?.city
                        ? ` � ${event.venue.city}`
                        : ""}
                    </p>

                    <div style={styles.eventFooter}>
                      <strong>
                        {formatPrice(event.ticketTypes)}
                      </strong>
                      <span style={styles.published}>Published</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer style={styles.footer}>
        Evently. � Discover experiences worth remembering.
      </footer>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0b1020",
    color: "#f8fafc",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    minHeight: "76px",
    padding: "0 7%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "1px solid #252d43",
    gap: "20px",
    flexWrap: "wrap",
  },
  logo: {
    color: "#a78bfa",
    fontSize: "27px",
    fontWeight: "bold",
    textDecoration: "none",
  },
  navigation: {
    display: "flex",
    alignItems: "center",
    gap: "22px",
    flexWrap: "wrap",
  },
  userName: { color: "#cbd5e1" },
  navLink: { color: "#e2e8f0", textDecoration: "none" },
  navButton: {
    color: "white",
    background: "#7c3aed",
    padding: "11px 18px",
    borderRadius: "8px",
    textDecoration: "none",
  },
  hero: {
    padding: "90px 8% 100px",
    background: "linear-gradient(120deg, #171b3b, #30145b, #111827)",
  },
  eyebrow: {
    color: "#a78bfa",
    fontSize: "12px",
    letterSpacing: "2px",
    fontWeight: "bold",
  },
  heroTitle: {
    fontSize: "clamp(38px, 6vw, 68px)",
    lineHeight: 1.12,
    margin: "22px 0",
  },
  highlight: { color: "#c4b5fd" },
  heroText: {
    color: "#cbd5e1",
    maxWidth: "540px",
    lineHeight: 1.7,
    fontSize: "17px",
    marginBottom: "30px",
  },
  heroButton: {
    display: "inline-block",
    background: "#7c3aed",
    color: "white",
    padding: "14px 23px",
    borderRadius: "9px",
    textDecoration: "none",
    fontWeight: "bold",
    border: "none",
    cursor: "pointer",
  },
  searchFilterBar: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    margin: "20px 0 10px",
  },
  filterInput: {
    padding: "10px 12px",
    borderRadius: "8px",
    border: "1px solid #334155",
    background: "#131b33",
    color: "#f8fafc",
  },
  clearButton: {
    padding: "10px 14px",
    borderRadius: "8px",
    border: "1px solid #475569",
    background: "transparent",
    color: "#e2e8f0",
    cursor: "pointer",
  },
  eventSection: {
    maxWidth: "1200px",
    margin: "auto",
    padding: "65px 24px",
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    flexWrap: "wrap",
  },
  eventCount: { color: "#94a3b8", fontSize: "14px" },
  categories: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    margin: "25px 0 35px",
  },
  categoryButton: {
    padding: "10px 17px",
    border: "1px solid #374151",
    borderRadius: "25px",
    background: "#151c2e",
    color: "#cbd5e1",
    cursor: "pointer",
  },
  activeCategory: {
    background: "#7c3aed",
    borderColor: "#7c3aed",
    color: "white",
  },
  eventGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "22px",
  },
  eventCard: {
    background: "#151c2e",
    border: "1px solid #283249",
    borderRadius: "14px",
    overflow: "hidden",
  },
  eventVisual: {
    minHeight: "145px",
    padding: "18px",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background: "linear-gradient(135deg, #312e81, #6b21a8)",
  },
  eventCategory: {
    alignSelf: "flex-start",
    padding: "6px 11px",
    background: "#ffffff25",
    borderRadius: "20px",
    fontSize: "12px",
  },
  eventDate: { fontSize: "14px", color: "#ede9fe" },
  eventContent: { padding: "20px" },
  description: {
    color: "#94a3b8",
    lineHeight: 1.6,
    minHeight: "45px",
  },
  venue: { color: "#c4b5fd", fontSize: "13px" },
  eventFooter: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: "20px",
    gap: "10px",
  },
  published: {
    color: "#86efac",
    fontSize: "12px",
  },
  message: { color: "#cbd5e1", padding: "30px 0" },
  error: { color: "#fca5a5", padding: "20px 0" },
  empty: {
    padding: "50px 20px",
    textAlign: "center",
    background: "#151c2e",
    borderRadius: "12px",
    color: "#cbd5e1",
  },
  footer: {
    borderTop: "1px solid #252d43",
    padding: "25px",
    textAlign: "center",
    color: "#94a3b8",
  },
};

export default Home;
