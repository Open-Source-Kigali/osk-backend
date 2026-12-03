import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../app";
import { UserRole } from "../generated/prisma/client";

vi.mock("../services/event.service");
vi.mock("../services/auth.service");
import eventService from "../services/event.service";
import authService from "../services/auth.service";

// Admin writes need a trusted Origin, a session cookie and a CSRF token.
const adminHeaders = {
  Origin: "http://localhost:5173",
  Cookie: "osk_session=test-session-token",
  "X-CSRF-Token": "test-csrf-token",
};

// Uploads are checked by file signature, so the fixture must be a real PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const mockEvent = {
  id: "1",
  title: "OSK Meetup",
  tagline: "Community event",
  imageUrl: "https://example.com/image.jpg",
  imagePublicId: "abc123",
  description: "An open-source meetup",
  category: "community",
  mode: "in-person",
  featured: true,
  capacity: 100,
  registered: 30,
  date: new Date(),
  endDate: null,
  timeLabel: "10:00 AM",
  location: "Kigali",
  speakers: ["Alice"],
  registerUrl: "https://example.com/register",
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authService.getSessionUser).mockResolvedValue({
    user: {
      id: "admin-1",
      name: "Admin",
      email: "admin@example.com",
      role: UserRole.ADMIN,
    },
    session: {
      id: "session-1",
      userId: "admin-1",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  vi.mocked(authService.verifyCsrfToken).mockResolvedValue(true);
});

describe("GET /api/events", () => {
  it("returns 200 and filters featured events when featured=true is provided", async () => {
    vi.mocked(eventService.findAllEvents).mockResolvedValue([mockEvent]);

    const res = await request(app).get("/api/events?featured=true");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(vi.mocked(eventService.findAllEvents)).toHaveBeenCalledWith(true);
  });

  it("returns 200 and fetches all events when featured is not provided", async () => {
    vi.mocked(eventService.findAllEvents).mockResolvedValue([mockEvent]);

    const res = await request(app).get("/api/events");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(vi.mocked(eventService.findAllEvents)).toHaveBeenCalledWith(
      undefined,
    );
  });
});

describe("POST /api/events", () => {
  it("preserves the image-file validation", async () => {
    const res = await request(app)
      .post("/api/events")
      .set(adminHeaders)
      .field("title", "OSK Meetup");

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Image file is required");
  });

  it("validates missing required fields with the event schema", async () => {
    const res = await request(app)
      .post("/api/events")
      .set(adminHeaders)
      .field("description", "An open-source meetup")
      .field("category", "community")
      .field("location", "Kigali")
      .field("date", "2026-06-01T10:00:00.000Z")
      .attach("file", PNG, {
        filename: "event.png",
        contentType: "image/png",
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain("title:");
    expect(res.body.message).not.toContain("Missing required field");
  });
});
