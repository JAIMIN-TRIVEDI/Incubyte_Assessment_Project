import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminActivityLog from "./AdminActivityLog";

const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  default: { get: mockGet },
}));

vi.mock("../../context/useAuth", () => ({
  useAuth: () => ({
    user: { id: "admin-1", name: "Admin User", role: "ADMIN" },
    logout: vi.fn(),
  }),
}));

describe("AdminActivityLog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders audit logs and filters by action", async () => {
    mockGet.mockResolvedValue({
      data: {
        data: {
          logs: [
            {
              id: "l1",
              action: "EVENT_PUBLISHED",
              entityType: "Event",
              entityId: "12345678-1234-1234-1234-123456789012",
              createdAt: "2026-12-13T10:00:00Z",
              admin: { name: "Admin", email: "admin@evently.test" },
            },
          ],
          pagination: { page: 1, totalPages: 2, total: 20 },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/admin/activity"]}>
        <AdminActivityLog />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("EVENT_PUBLISHED")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Filter by action"), {
      target: { value: "EVENT_CREATED" },
    });
    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith(expect.stringContaining("action=EVENT_CREATED"));
    });
  });
});
