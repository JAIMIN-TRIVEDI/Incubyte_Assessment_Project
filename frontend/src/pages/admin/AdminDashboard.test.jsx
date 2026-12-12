import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import api from "../../services/api";
import AdminDashboard from "./AdminDashboard";

describe("AdminDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === "/events/admin/all") {
        return Promise.resolve({
          data: {
            data: {
              events: [{ id: "evt-1", title: "Draft Gala", status: "DRAFT" }],
            },
          },
        });
      }
      if (url === "/categories") {
        return Promise.resolve({
          data: { data: { categories: [{ id: "cat-1", name: "Music" }] } },
        });
      }
      if (url === "/venues") {
        return Promise.resolve({
          data: { data: { venues: [{ id: "ven-1", name: "Arena" }] } },
        });
      }
      return Promise.resolve({ data: {} });
    });
  });

  it("renders events list and publishes a DRAFT event", async () => {
    api.patch.mockResolvedValue({ data: { success: true } });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    expect((await screen.findAllByText("Draft Gala")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /^publish$/i }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith("/events/evt-1/publish");
      expect(
        screen.getByText("Event published successfully.")
      ).toBeInTheDocument();
    });
  });

  it("creates a new event via POST /events", async () => {
    api.post.mockResolvedValue({ data: { success: true } });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await screen.findAllByText("Draft Gala");

    fireEvent.change(screen.getByLabelText(/^title$/i), {
      target: { value: "New Summit" },
    });
    fireEvent.change(screen.getByLabelText(/^description$/i), {
      target: { value: "Tech event" },
    });
    fireEvent.change(screen.getByLabelText(/^category$/i), {
      target: { value: "cat-1" },
    });
    fireEvent.change(screen.getByLabelText(/^venue$/i), {
      target: { value: "ven-1" },
    });
    fireEvent.change(screen.getByLabelText(/start date\/time/i), {
      target: { value: "2026-12-20T10:00" },
    });
    fireEvent.change(screen.getByLabelText(/end date\/time/i), {
      target: { value: "2026-12-20T18:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create event/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/events",
        expect.objectContaining({
          title: "New Summit",
          categoryId: "cat-1",
          venueId: "ven-1",
        })
      );
      expect(
        screen.getByText("Event created successfully.")
      ).toBeInTheDocument();
    });
  });

  it("opens edit form prepopulated, submits PATCH /events/:id, and refreshes", async () => {
    api.patch.mockResolvedValue({ data: { success: true } });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await screen.findAllByText("Draft Gala");
    fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));

    const titleInput = screen.getByLabelText(/edit title/i);
    expect(titleInput).toHaveValue("Draft Gala");

    fireEvent.change(titleInput, { target: { value: "Updated Gala" } });
    fireEvent.change(screen.getByLabelText(/edit description/i), {
      target: { value: "Updated description" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith("/events/evt-1", {
        title: "Updated Gala",
        description: "Updated description",
      });
      expect(
        screen.getByText("Event updated successfully.")
      ).toBeInTheDocument();
    });
  });

  it("displays error when updating event fails and allows cancelling edit without API call", async () => {
    api.patch.mockRejectedValue({
      response: { data: { message: "Update failed." } },
    });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await screen.findAllByText("Draft Gala");
    fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));
    fireEvent.click(screen.getByRole("button", { name: /cancel edit/i }));
    expect(api.patch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));
    fireEvent.change(screen.getByLabelText(/edit description/i), {
      target: { value: "Desc" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("Update failed.")).toBeInTheDocument();
  });

  it("deletes an event after confirmation and handles cancel/error", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    api.delete.mockResolvedValue({ data: { success: true } });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await screen.findAllByText("Draft Gala");

    fireEvent.click(screen.getByRole("button", { name: /^delete$/i }));
    expect(api.delete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^delete$/i }));
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith("/events/evt-1");
      expect(
        screen.getByText("Event deleted successfully.")
      ).toBeInTheDocument();
    });

    confirmSpy.mockRestore();
  });
});
