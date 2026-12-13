import { Link, useParams, useSearchParams } from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout";
import { usePageTitle } from "../../hooks/usePageTitle";

export default function AdminEventDetailsPlaceholder() {
  usePageTitle("Event Details | Evently");
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "overview";

  return (
    <AdminLayout
      title="Event Management"
      subtitle={`Event ID: ${eventId}`}
      breadcrumb={`Admin / Events / ${tab}`}
      actions={
        <Link to="/admin/events" className="ad-btn-outline" style={{ textDecoration: "none" }}>
          Back to Events
        </Link>
      }
    >
      <div className="ad-card" style={{ padding: "20px" }}>
        <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>
          Dedicated Event Details ({tab})
        </h2>
        <p style={{ color: "#777487", marginBottom: 0 }}>
          The 6-section Event Details workspace (Overview, Ticket Management, Bookings &amp; Attendees, Payments &amp; Revenue, Analytics, and Event Settings) will be connected here in Phase 3.
        </p>
      </div>
    </AdminLayout>
  );
}
