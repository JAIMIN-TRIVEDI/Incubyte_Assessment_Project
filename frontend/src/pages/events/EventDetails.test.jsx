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

    expect(await screen.findByText("Rock Concert")).toBeInTheDocument();
    expect(screen.getByText(/VIP/i)).toBeInTheDocument();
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
    await screen.findByText("Rock Concert");

    fireEvent.click(screen.getByRole("button", { name: "+" }));
    fireEvent.click(screen.getByRole("button", { name: /continue to booking/i }));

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
    await screen.findByText("Rock Concert");

    fireEvent.click(screen.getByRole("button", { name: "+" }));
    fireEvent.click(screen.getByRole("button", { name: /continue to booking/i }));

    expect(
      await screen.findByText("Not enough tickets available.")
    ).toBeInTheDocument();
  });
});
