import { describe, expect, it } from "vitest";
import { buildCsvContent, escapeCsvCell } from "./csvExport";

describe("csvExport utility", () => {
  it("escapes commas, quotes, and newlines", () => {
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell("Line1\nLine2")).toBe('"Line1\nLine2"');
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell("Simple")).toBe("Simple");
  });

  it("builds valid CRLF CSV content", () => {
    const csv = buildCsvContent(["Name", "Note"], [["Alice", "VIP, Guest"]]);
    expect(csv).toBe('Name,Note\r\nAlice,"VIP, Guest"');
  });
});
