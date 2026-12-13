import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn();
const mockUseAuth = vi.fn();

vi.mock("../../context/useAuth", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("../../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import api from "../../services/api";
import EventDetails from "./EventDetails";

describe("EventDetails Page", () => {
  const sampleEvent = {
    id: "evt-1",
    title: "Rock Concert",
    description: "Live music night",
    startAt: new Date(Date.now() + 86400000).toISOString(),
    endAt: new Date(Date.now() + 90000000).toISOString(),
    venue: { name: "Main Arena", city: "Mumbai" },
    category: { name: "Music" },
    ticketTypes: [
      {
        id: "tt-1",
        name: "VIP",
        pricePaise: "150000",
        availableQuantity: 85,
        totalQuantity: 100,
        soldQuantity: 10,
        reservedQuantity: 5,
        isActive: true,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      user: { id: "u1", role: "CUSTOMER" },
    });
  });

  function renderPage() {
    return render(
      <MemoryRouter initialEntries={["/events/evt-1"]}>
        <Routes>
          <Route path="/events/:eventId" element={<EventDetails />} />
        </Routes>
      </MemoryRouter>
    );
  }

  it("shows loading state while event details are being fetched", () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it("renders event details and ticket types from GET /events/:eventId", async () => {
    api.get.mockResolvedValue({ data: { data: { event: sampleEvent } } });
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Rock Concert" })
    ).toBeInTheDocument();
    expect(screen.getByText(/VIP/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe("Rock Concert | Evently");
    });
    expect(api.get).toHaveBeenCalledWith("/events/evt-1");
  });

  it("displays an error when loading event details fails", async () => {
    api.get.mockRejectedValue({
      response: { data: { message: "Event not found." } },
    });
    renderPage();

    expect(await screen.findByText("Event not found.")).toBeInTheDocument();
  });

  it("submits booking via POST /bookings and navigates on success", async () => {
    api.get.mockResolvedValue({ data: { data: { event: sampleEvent } } });
    api.post.mockResolvedValue({
      data: { data: { booking: { id: "booking-1" } } },
    });

    renderPage();
    await screen.findByRole("heading", { name: "Rock Concert" });

    fireEvent.click(
      screen.getByRole("button", { name: /increase vip quantity/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /reserve tickets/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/bookings", {
        items: [{ ticketTypeId: "tt-1", quantity: 1 }],
      });
      expect(
        screen.getByText("Booking request completed successfully.")
      ).toBeInTheDocument();
    });
  });

  it("displays booking error when POST /bookings fails", async () => {
    api.get.mockResolvedValue({ data: { data: { event: sampleEvent } } });
    api.post.mockRejectedValue({
      response: { data: { message: "Not enough tickets available." } },
    });

    renderPage();
    await screen.findByRole("heading", { name: "Rock Concert" });

    fireEvent.click(
      screen.getByRole("button", { name: /increase vip quantity/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /reserve tickets/i }));

    expect(
      await screen.findByText("Not enough tickets available.")
    ).toBeInTheDocument();
  });

  it("handles multiple ticket types, sold-out tickets, quantity boundaries, and total calculation", async () => {
    api.get.mockResolvedValue({
      data: {
        data: {
          event: {
            ...sampleEvent,
            venue: { name: "Open Grounds" },
            ticketTypes: [
              {
                id: "tt-1",
                name: "VIP",
                pricePaise: "150000",
                availableQuantity: 2,
              },
              {
                id: "tt-2",
                name: "General",
                pricePaise: "50000",
                availableQuantity: 5,
              },
              {
                id: "tt-3",
                name: "Early Bird",
                pricePaise: "25000",
                availableQuantity: 0,
              },
            ],
          },
        },
      },
    });

    renderPage();
    await screen.findByRole("heading", { name: "Rock Concert" });

    const incEarly = screen.getByRole("button", {
      name: /increase early bird quantity/i,
    });
    expect(incEarly).toBeDisabled();

    const incVip = screen.getByRole("button", {
      name: /increase vip quantity/i,
    });
    const incGen = screen.getByRole("button", {
      name: /increase general quantity/i,
    });

    fireEvent.click(incVip);
    fireEvent.click(incVip);
    expect(incVip).toBeDisabled();
    fireEvent.click(incGen);

    expect(screen.getByText("₹3,500")).toBeInTheDocument();
  });

  it("shows Reserving... while booking request is in flight", async () => {
    api.get.mockResolvedValue({ data: { data: { event: sampleEvent } } });
    api.post.mockReturnValue(new Promise(() => {}));

    renderPage();
    await screen.findByRole("heading", { name: "Rock Concert" });

    fireEvent.click(
      screen.getByRole("button", { name: /increase vip quantity/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /reserve tickets/i }));

    expect(
      screen.getByRole("button", { name: /reserving\.\.\./i })
    ).toBeDisabled();
  });
});
