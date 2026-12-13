import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../context/useAuth", () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
  }),
}));

vi.mock("../services/api", () => ({
  default: {
    get: vi.fn(),
  },
}));

import api from "../services/api";
import Home from "./Home";

describe("Home Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders published events from the API", async () => {
    api.get.mockResolvedValue({
      data: {
        data: {
          events: [
            {
              id: "evt-1",
              title: "Incubyte Tech Conf",
              description: "Annual engineering summit",
              startAt: new Date(Date.now() + 86400000).toISOString(),
              venue: { name: "Main Hall", city: "Bengaluru" },
              category: { name: "Conference" },
              ticketTypes: [{ id: "tt-1", pricePaise: "50000" }],
            },
          ],
        },
      },
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(
      (await screen.findAllByText("Incubyte Tech Conf")).length
    ).toBeGreaterThan(0);
  });

  it("shows error state when loading events fails", async () => {
    api.get.mockRejectedValue({
      response: { data: { message: "Failed to load events." } },
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(await screen.findByText(/unable to load events/i)).toBeInTheDocument();
  });

  it("applies date and price filters and clears them", async () => {
    api.get.mockResolvedValue({
      data: { data: { events: [], categories: [] } },
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    await screen.findByRole("heading", { name: /explore events/i });

    fireEvent.change(screen.getByLabelText(/start date/i), {
      target: { value: "2026-12-20" },
    });
    fireEvent.change(screen.getByLabelText(/min price/i), {
      target: { value: "500" },
    });
    fireEvent.click(screen.getByRole("button", { name: /apply filters/i }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith("/events", {
        params: { startDate: "2026-12-20", minPrice: "500" },
      });
    });

    fireEvent.click(
      screen.getAllByRole("button", { name: /clear filters/i })[0]
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith("/events", { params: {} });
    });
  });
});
