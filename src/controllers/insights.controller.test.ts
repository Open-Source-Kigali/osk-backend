import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../app";

vi.mock("../services/insights.service", () => ({
  default: { getInsights: vi.fn() },
}));
vi.mock("../services/auth.service", () => ({
  default: {
    getSessionUser: vi.fn(),
    getCsrfToken: vi.fn(),
    verifyCsrfToken: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
  },
}));
import insightsService from "../services/insights.service";
import authService from "../services/auth.service";

const adminUser = {
  id: "admin-1",
  email: "admin@example.com",
  name: "Admin",
  role: "ADMIN" as const,
};

beforeEach(() => vi.clearAllMocks());

describe("GET /api/admin/insights", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/api/admin/insights");
    expect(res.status).toBe(401);
    expect(insightsService.getInsights).not.toHaveBeenCalled();
  });

  it("returns insights for an admin", async () => {
    vi.mocked(authService.getSessionUser).mockResolvedValue({
      user: adminUser,
      session: {
        id: "sess-1",
        userId: adminUser.id,
        expiresAt: new Date(Date.now() + 60_000),
      },
    } as never);
    const data = { traffic: { last30: 12 } };
    vi.mocked(insightsService.getInsights).mockResolvedValue(data as never);

    const res = await request(app)
      .get("/api/admin/insights")
      .set("Cookie", "osk_session=token");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(data);
  });
});
