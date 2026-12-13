import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockLogout = vi.fn();

vi.mock("../../context/useAuth", () => ({
  useAuth: () => ({
    user: { id: "u1", name: "Alice", email: "alice@example.com", role: "CUSTOMER" },
    logout: mockLogout,
  }),
}));

vi.mock("../../services/api", () => ({
  default: {
    get: vi.fn(),
  },
}));

import api from "../../services/api";
import BookingConfirmation from "./BookingConfirmation";

describe("BookingConfirmation Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderPage() {
    return render(
      <MemoryRouter initialEntries={["/booking-confirmation/booking-1"]}>
        <Routes>
          <Route
            path="/booking-confirmation/:bookingId"
            element={<BookingConfirmation />}
          />
        </Routes>
      </MemoryRouter>
    );
  }

  it("shows loading state while booking confirmation is being fetched", () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it("renders booking confirmation details from GET /bookings/:bookingId", async () => {
    api.get.mockResolvedValue({
      data: {
        data: {
          booking: {
            id: "booking-1",
            bookingReference: "EVT-CONF-001",
            status: "CONFIRMED",
            totalAmountPaise: "150000",
            currency: "INR",
            confirmedAt: new Date().toISOString(),
            items: [],
            payments: [],
          },
        },
      },
    });

    renderPage();

    expect((await screen.findAllByText(/EVT-CONF-001/i)).length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith("/bookings/booking-1");
  });

  it("renders non-confirmed booking without Booking Confirmed heading and handles missing confirmedAt", async () => {
    api.get.mockResolvedValue({
      data: {
        data: {
          booking: {
            id: "booking-2",
            bookingReference: "EVT-PEND-002",
            status: "PENDING",
            totalAmountPaise: "50000",
            currency: "INR",
            confirmedAt: null,
            items: [
              {
                id: "item-1",
                quantity: 2,
                unitPricePaise: "25000",
                subtotalPaise: "50000",
                ticketType: {
                  name: "General",
                  event: {
                    title: "Comedy Night",
                    startAt: new Date().toISOString(),
                    category: { slug: "comedy" },
                  },
                },
              },
            ],
            payments: [{ status: "INITIATED", gateway: "RAZORPAY" }],
          },
        },
      },
    });

    renderPage();

    expect(await screen.findByText("Booking Status")).toBeInTheDocument();
    expect(screen.queryByText("Booking Confirmed!")).not.toBeInTheDocument();
    expect(screen.getByText("Not yet confirmed")).toBeInTheDocument();
    expect(screen.getByText("Comedy Night")).toBeInTheDocument();
    expect(screen.getByText("RAZORPAY")).toBeInTheDocument();
  });

  it("displays an error when loading booking confirmation fails", async () => {
    api.get.mockRejectedValue({
      response: { data: { message: "Booking not found." } },
    });

    renderPage();

    expect(await screen.findByText("Booking not found.")).toBeInTheDocument();
  });
});
