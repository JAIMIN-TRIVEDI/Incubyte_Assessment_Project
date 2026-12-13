import { describe, expect, it } from "vitest";
import {
  DEFAULT_COUNTRY,
  getCitiesByState,
  getIndianStates,
} from "./indianLocations";

describe("indianLocations utility", () => {
  it("defaults country to India", () => {
    expect(DEFAULT_COUNTRY).toBe("India");
  });

  it("returns all 28 Indian states and 8 Union Territories (36 total)", () => {
    const states = getIndianStates();
    expect(states).toHaveLength(36);
    const names = states.map((s) => s.name);
    expect(names).toContain("Gujarat");
    expect(names).toContain("Maharashtra");
    expect(names).toContain("Delhi");
    expect(names).toContain("Ladakh");
    expect(names).toContain("Jammu and Kashmir");
    expect(names).toContain("Andaman and Nicobar Islands");
  });

  it("filters cities based on the selected state", () => {
    const gujaratCities = getCitiesByState("Gujarat");
    expect(gujaratCities).toContain("Ahmedabad");
    expect(gujaratCities).toContain("Surat");
    expect(gujaratCities).not.toContain("Mumbai");

    const maharashtraCities = getCitiesByState("Maharashtra");
    expect(maharashtraCities).toContain("Mumbai");
    expect(maharashtraCities).toContain("Pune");
  });
});
