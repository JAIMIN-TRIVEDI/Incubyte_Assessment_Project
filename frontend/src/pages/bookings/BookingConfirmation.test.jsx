import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

  it("displays an error when loading booking confirmation fails", async () => {
    api.get.mockRejectedValue({
      response: { data: { message: "Booking not found." } },
    });

    renderPage();

    expect(await screen.findByText("Booking not found.")).toBeInTheDocument();
  });
});
