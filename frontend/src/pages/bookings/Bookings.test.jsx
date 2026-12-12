import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/api", () => ({
  default: {
    get: vi.fn(),
    delete: vi.fn(),
    post: vi.fn(),
  },
}));

import api from "../../services/api";
import Bookings from "./Bookings";

describe("Bookings Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state when user has no bookings", async () => {
    api.get.mockResolvedValue({
      data: { data: { bookings: [] } },
    });

    render(
      <MemoryRouter>
        <Bookings />
      </MemoryRouter>
    );

    expect(await screen.findByText("No bookings yet")).toBeInTheDocument();
  });

  it("cancels a PENDING booking after confirmation and refreshes bookings", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    api.get
      .mockResolvedValueOnce({
        data: {
          data: {
            bookings: [
              {
                id: "booking-1",
                bookingReference: "EVT-1001",
                status: "PENDING",
                totalAmountPaise: "150000",
                currency: "INR",
                createdAt: new Date().toISOString(),
                expiresAt: new Date(Date.now() + 600000).toISOString(),
                items: [],
              },
            ],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            bookings: [
              {
                id: "booking-1",
                bookingReference: "EVT-1001",
                status: "CANCELLED",
                totalAmountPaise: "150000",
                currency: "INR",
                createdAt: new Date().toISOString(),
                items: [],
              },
            ],
          },
        },
      });

    api.delete.mockResolvedValue({ data: { success: true } });

    render(
      <MemoryRouter>
        <Bookings />
      </MemoryRouter>
    );

    const cancelBtn = await screen.findByRole("button", {
      name: /cancel booking/i,
    });
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalled();
      expect(api.delete).toHaveBeenCalledWith("/bookings/booking-1");
      expect(
        screen.getByText("Booking cancelled successfully.")
      ).toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });

  it("cancels a CONFIRMED booking and shows refund-pending feedback", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    api.get
      .mockResolvedValueOnce({
        data: {
          data: {
            bookings: [
              {
                id: "booking-2",
                bookingReference: "EVT-1002",
                status: "CONFIRMED",
                totalAmountPaise: "150000",
                currency: "INR",
                createdAt: new Date().toISOString(),
                items: [],
              },
            ],
          },
        },
      })
      .mockResolvedValueOnce({
        data: { data: { bookings: [] } },
      });

    api.delete.mockResolvedValue({
      data: {
        success: true,
        data: { booking: { status: "CANCELLED", refundStatus: "PENDING" } },
      },
    });

    render(
      <MemoryRouter>
        <Bookings />
      </MemoryRouter>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: /cancel booking/i })
    );

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith("/bookings/booking-2");
      expect(
        screen.getByText(
          "Booking cancelled. Refund is pending manual processing."
        )
      ).toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });
});
