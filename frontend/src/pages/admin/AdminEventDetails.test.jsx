import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminEventDetails from "./AdminEventDetails";

const { mockGet, mockPost, mockPatch, mockDelete } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
  mockPatch: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  default: {
    get: mockGet,
    post: mockPost,
    patch: mockPatch,
    delete: mockDelete,
  },
}));

vi.mock("../../context/useAuth", () => ({
  useAuth: () => ({
    user: { id: "admin-1", name: "Admin User", role: "ADMIN" },
    logout: vi.fn(),
  }),
}));

const sampleOverview = {
  event: {
    id: "evt-1",
    title: "Tech Summit",
    slug: "tech-summit",
    description: "Annual tech summit",
    status: "PUBLISHED",
    startAt: "2027-02-10T10:00:00Z",
    endAt: "2027-02-10T18:00:00Z",
    createdAt: "2026-12-01T10:00:00Z",
    venue: { id: "v1", name: "Tagore Hall", address: "Paldi", city: "Ahmedabad", state: "Gujarat" },
    category: { id: "c1", name: "Conferences" },
    ticketTypes: [
      { id: "t1", name: "General", description: "Entry", pricePaise: "100000", totalQuantity: 100, soldQuantity: 25, reservedQuantity: 5, isActive: true },
    ],
  },
  inventory: { ticketCapacity: 100, soldTickets: 25, reservedTickets: 5, remainingTickets: 70 },
  bookings: { totalBookings: 10, confirmedBookings: 8, pendingBookings: 1, cancelledBookings: 1, expiredBookings: 0 },
  financials: { grossBookingValuePaise: "300000", successfulCollectedRevenuePaise: "250000", pendingPaymentValuePaise: "50000", refundedAmountPaise: "0", netCollectedRevenuePaise: "250000" },
};

describe("AdminEventDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockImplementation((url) => {
      if (url.includes("/overview")) return Promise.resolve({ data: { data: sampleOverview } });
      if (url.includes("/venues")) return Promise.resolve({ data: { data: { venues: [{ id: "v1", name: "Tagore Hall", city: "Ahmedabad" }] } } });
      if (url.includes("/bookings")) {
        return Promise.resolve({
          data: {
            data: {
              bookings: [
                {
                  id: "b1",
                  bookingReference: "EVT-101",
                  status: "CONFIRMED",
                  totalAmountPaise: "100000",
                  createdAt: "2026-12-10T10:00:00Z",
                  customer: { id: "u1", name: "Alice", email: "alice@example.com" },
                  items: [{ id: "i1", ticketTypeName: "General", quantity: 1 }],
                  paymentStatus: "SUCCESS",
                },
              ],
              pagination: { page: 1, totalPages: 1, total: 1 },
            },
          },
        });
      }
      if (url.includes("/payments")) {
        return Promise.resolve({
          data: {
            data: {
              summary: { grossCollectedPaise: "250000", refundedPaise: "0", netCollectedPaise: "250000" },
              payments: [],
              pagination: { page: 1, totalPages: 1, total: 0 },
            },
          },
        });
      }
      if (url.includes("/analytics")) {
        return Promise.resolve({
          data: {
            data: {
              granularity: "daily",
              occupancyRatePercent: 25,
              reservedRatePercent: 5,
              trends: [],
            },
          },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });
  });

  it("loads overview KPIs and switches across tabs", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/events/evt-1"]}>
        <Routes>
          <Route path="/admin/events/:eventId" element={<AdminEventDetails />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("Tech Summit").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText("₹2,500").length).toBeGreaterThanOrEqual(1);

    // Switch to Tickets tab and verify PUBLISHED lock message
    fireEvent.click(screen.getByRole("tab", { name: "Tickets" }));
    expect(screen.getByText(/Ticket pricing is locked/i)).toBeInTheDocument();

    // Switch to Bookings & Attendees tab (view-only: no Cancel Booking button)
    fireEvent.click(screen.getByRole("tab", { name: "Bookings & Attendees" }));
    await waitFor(() => {
      expect(screen.getByText("EVT-101")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /Cancel Booking/i })).not.toBeInTheDocument();
  });

  it("displays error state when event overview fails", async () => {
    mockGet.mockRejectedValueOnce({ response: { data: { message: "Event not found." } } });

    render(
      <MemoryRouter initialEntries={["/admin/events/missing"]}>
        <Routes>
          <Route path="/admin/events/:eventId" element={<AdminEventDetails />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Event not found.");
    });
  });
});
