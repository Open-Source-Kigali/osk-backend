import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../config/prisma", () => ({
  prisma: { pageView: { create: vi.fn() } },
}));
import { prisma } from "../config/prisma";
import visitService, { isBot, referrerHost, visitorId } from "./visit.service";

beforeEach(() => vi.clearAllMocks());

describe("visit service", () => {
  it("rotates the visitor hash every day", () => {
    const a = visitorId("1.2.3.4", "ua", new Date("2026-12-01T10:00:00Z"));
    const b = visitorId("1.2.3.4", "ua", new Date("2026-12-01T22:00:00Z"));
    const c = visitorId("1.2.3.4", "ua", new Date("2026-12-02T10:00:00Z"));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain("1.2.3.4");
  });

  it("keeps only the referring host and drops self-referrals", () => {
    expect(referrerHost("https://www.google.com/search?q=osk")).toBe(
      "google.com",
    );
    expect(referrerHost("http://localhost:5173/projects")).toBeNull();
    expect(referrerHost("not a url")).toBeNull();
  });

  it("ignores bots and empty user agents", async () => {
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot("")).toBe(true);
    const stored = await visitService.recordVisit({
      path: "/",
      ip: "1.1.1.1",
      userAgent: "HeadlessChrome",
    });
    expect(stored).toBe(false);
    expect(prisma.pageView.create).not.toHaveBeenCalled();
  });

  it("strips query strings and stores no ip", async () => {
    await visitService.recordVisit({
      path: "/events?ref=x",
      ip: "1.1.1.1",
      userAgent: "Mozilla/5.0 (iPhone)",
    });
    const data = vi.mocked(prisma.pageView.create).mock.calls[0]?.[0]?.data;
    expect(data).toMatchObject({
      path: "/events",
      mobile: true,
      referrer: null,
    });
    expect(JSON.stringify(data)).not.toContain("1.1.1.1");
  });
});
