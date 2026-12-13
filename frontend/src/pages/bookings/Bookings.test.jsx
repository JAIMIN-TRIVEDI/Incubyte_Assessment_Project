import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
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

  it("cancels a PENDING booking after modal confirmation and refreshes bookings", async () => {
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

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /yes, cancel/i }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith("/bookings/booking-1");
      expect(
        screen.getByText("Booking cancelled successfully.")
      ).toBeInTheDocument();
    });
  });

  it("closes modal on Keep Booking without calling delete API", async () => {
    api.get.mockResolvedValue({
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
              items: [],
            },
          ],
        },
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
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /keep booking/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it("cancels a CONFIRMED booking and shows refund-pending feedback", async () => {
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
    fireEvent.click(screen.getByRole("button", { name: /yes, cancel/i }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith("/bookings/booking-2");
      expect(
        screen.getByText(
          "Booking cancelled. Refund is pending manual processing."
        )
      ).toBeInTheDocument();
    });
  });
});
