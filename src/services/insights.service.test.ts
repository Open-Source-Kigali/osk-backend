import { describe, it, expect } from "vitest";
import { fillDays } from "./insights.service";

describe("fillDays", () => {
  it("returns one entry per day with zeros for days without visits", () => {
    const today = new Date("2026-12-03T00:00:00Z");
    const days = fillDays(
      [{ day: new Date("2026-12-02T00:00:00Z"), visits: 5, visitors: 3 }],
      3,
      today,
    );
    expect(days).toEqual([
      { date: "2026-12-01", visits: 0, visitors: 0 },
      { date: "2026-12-02", visits: 5, visitors: 3 },
      { date: "2026-12-03", visits: 0, visitors: 0 },
    ]);
  });
});
