import { render, screen } from "@testing-library/react";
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

    expect(await screen.findByText("Incubyte Tech Conf")).toBeInTheDocument();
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
});
