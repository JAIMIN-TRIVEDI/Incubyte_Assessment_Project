import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminDashboard from "./AdminDashboard";

const { mockGet, mockLogout } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockLogout: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  default: {
    get: mockGet,
  },
}));

vi.mock("../../context/useAuth", () => ({
  useAuth: () => ({
    user: { id: "admin-1", name: "Admin User", role: "ADMIN" },
    logout: mockLogout,
  }),
}));

describe("AdminDashboard (Global Overview)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders 8 KPIs, status distribution, and overview panels from API", async () => {
    mockGet.mockImplementation((url) => {
      if (url === "/admin/overview") {
        return Promise.resolve({
          data: {
            data: {
              kpis: {
                totalEvents: 5,
                publishedEvents: 3,
                draftEvents: 1,
                cancelledEvents: 1,
                totalUsers: 24,
                totalBookings: 12,
                totalTicketsSold: 40,
                totalRevenuePaise: "250000",
              },
              lowAvailabilityThreshold: 20,
              upcomingEvents: [
                { id: "e1", title: "Music Fest", startAt: "2027-01-15T10:00:00Z" },
              ],
              recentEvents: [
                { id: "e2", title: "Draft Conf", status: "DRAFT" },
              ],
              lowAvailabilityEvents: [
                { id: "e1", title: "Music Fest", remainingTickets: 8 },
              ],
            },
          },
        });
      }
      if (url.startsWith("/admin/audit-logs")) {
        return Promise.resolve({
          data: {
            data: {
              logs: [
                {
                  id: "log-1",
                  action: "EVENT_CREATED",
                  entityType: "Event",
                  createdAt: "2026-12-13T10:00:00Z",
                  admin: { name: "Admin User" },
                },
              ],
            },
          },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("Registered Users").length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getAllByText("24").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("40").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("₹2,500").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Music Fest").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("8 left")).toBeInTheDocument();
    expect(screen.getByText("EVENT_CREATED")).toBeInTheDocument();
  });

  it("displays error state when overview API fails", async () => {
    mockGet.mockRejectedValue({
      response: { data: { message: "Overview unavailable." } },
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Overview unavailable.");
    });
  });
});
