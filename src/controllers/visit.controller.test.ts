import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../app";

vi.mock("../services/visit.service");
import visitService from "../services/visit.service";

const ORIGIN = "http://localhost:5173";

beforeEach(() => vi.resetAllMocks());

describe("POST /api/visits", () => {
  it("records a visit and returns 204", async () => {
    vi.mocked(visitService.recordVisit).mockResolvedValue(true);

    const res = await request(app)
      .post("/api/visits")
      .set("Origin", ORIGIN)
      .set("User-Agent", "Mozilla/5.0")
      .send({ path: "/projects", referrer: "https://google.com/search" });

    expect(res.status).toBe(204);
    expect(visitService.recordVisit).toHaveBeenCalledWith(
      expect.objectContaining({
        path: "/projects",
        referrer: "https://google.com/search",
        userAgent: "Mozilla/5.0",
      }),
    );
  });

  it("rejects paths that are not site paths", async () => {
    const res = await request(app)
      .post("/api/visits")
      .set("Origin", ORIGIN)
      .send({ path: "https://evil.example" });

    expect(res.status).toBe(400);
    expect(visitService.recordVisit).not.toHaveBeenCalled();
  });

  it("rejects untrusted origins", async () => {
    const res = await request(app)
      .post("/api/visits")
      .set("Origin", "https://evil.example")
      .send({ path: "/" });

    expect(res.status).toBe(403);
    expect(visitService.recordVisit).not.toHaveBeenCalled();
  });
});
