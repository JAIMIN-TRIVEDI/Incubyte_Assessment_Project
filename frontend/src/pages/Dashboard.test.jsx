import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockLogout = vi.fn();
const mockNavigate = vi.fn();
const mockUseAuth = vi.fn();

vi.mock("../context/useAuth", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import api from "../services/api";
import Dashboard from "./Dashboard";

describe("Dashboard Page", () => {
  const futureDate = new Date(Date.now() + 86400000).toISOString();

  const sampleBookings = [
    {
      id: "b1",
      bookingReference: "EVT-101",
      status: "CONFIRMED",
      totalAmountPaise: "200000",
      items: [
        {
          id: "bi-1",
          quantity: 2,
          ticketType: {
            id: "tt-1",
            name: "VIP",
            event: { id: "e1", title: "Comedy Night", startAt: futureDate },
          },
        },
      ],
    },
    {
      id: "b2",
      bookingReference: "EVT-102",
      status: "PENDING",
      totalAmountPaise: "50000",
      items: [
        {
          id: "bi-2",
          quantity: 1,
          ticketType: {
            id: "tt-2",
            name: "General",
            event: { id: "e2", title: "Tech Summit", startAt: futureDate },
          },
        },
      ],
    },
    {
      id: "b3",
      bookingReference: "EVT-103",
      status: "CANCELLED",
      totalAmountPaise: "50000",
      items: [],
    },
  ];

  const sampleEvents = [
    {
      id: "e1",
      title: "Ahmedabad Theatre Fest",
      status: "PUBLISHED",
      startAt: futureDate,
      category: { name: "Theatre", slug: "theatre" },
      venue: { name: "Tagore Hall", city: "Ahmedabad" },
      ticketTypes: [{ id: "tt-1", pricePaise: "29900" }],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: {
        id: "u1",
        name: "Alice",
        email: "alice@example.com",
        role: "CUSTOMER",
      },
      logout: mockLogout,
    });
  });

  it("displays authenticated user info and logs out on click", async () => {
    mockLogout.mockResolvedValue();
    api.get.mockResolvedValue({ data: { data: { bookings: [], events: [] } } });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(screen.getByText(/alice@example\.com/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^admin$/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /logout/i })[0]);

    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith("/login", { replace: true });
    });
  });

  it("renders booking statistics, recent bookings, and upcoming events from APIs", async () => {
    api.get.mockImplementation((url) => {
      if (url === "/bookings/me") {
        return Promise.resolve({ data: { data: { bookings: sampleBookings } } });
      }
      if (url === "/events") {
        return Promise.resolve({ data: { data: { events: sampleEvents } } });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText("EVT-101")).toBeInTheDocument();
    expect(screen.getByText("Comedy Night")).toBeInTheDocument();
    expect(screen.getByText("Ahmedabad Theatre Fest")).toBeInTheDocument();
    expect(screen.getByText("From ₹299")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("shows loading states and empty states when bookings and events are empty", async () => {
    api.get.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () => resolve({ data: { data: { bookings: [], events: [] } } }),
            10
          )
        )
    );

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(screen.getByText(/loading bookings\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText(/loading upcoming events\.\.\./i)).toBeInTheDocument();

    expect(
      await screen.findByText(/you have no bookings yet\./i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/no upcoming events available right now\./i)
    ).toBeInTheDocument();
  });

  it("handles booking and events API failures independently", async () => {
    api.get.mockImplementation((url) => {
      if (url === "/bookings/me") {
        return Promise.reject({
          response: { data: { message: "Bookings service down." } },
        });
      }
      if (url === "/events") {
        return Promise.reject({
          response: { data: { message: "Events service down." } },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText("Bookings service down.")).toBeInTheDocument();
    expect(await screen.findByText("Events service down.")).toBeInTheDocument();
  });

  it("shows Admin shortcut only when user role is ADMIN", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "a1",
        name: "Admin User",
        email: "admin@example.com",
        role: "ADMIN",
      },
      logout: mockLogout,
    });
    api.get.mockResolvedValue({ data: { data: { bookings: [], events: [] } } });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("link", { name: /^admin$/i })
    ).toHaveAttribute("href", "/admin");
  });
});
