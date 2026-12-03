import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../app";
import { UserRole } from "../generated/prisma/client";

vi.mock("../services/photo.service");
vi.mock("../services/auth.service");
vi.mock("../utils/cloudinary-upload");
import photoService from "../services/photo.service";
import authService from "../services/auth.service";
import { destroyImage, uploadBuffer } from "../utils/cloudinary-upload";

const adminHeaders = {
  Origin: "http://localhost:5173",
  Cookie: "osk_session=test-session-token",
  "X-CSRF-Token": "test-csrf-token",
};

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const ID = "4b6f2f0e-3a51-4d1c-9a43-0f1d8f7c2a10";
const photo = {
  id: ID,
  imageUrl: "https://example.com/p.jpg",
  alt: "Members at a meetup",
  focusX: 0.5,
  focusY: 0.4,
  position: 0,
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
      id: "s-1",
      userId: "admin-1",
      expiresAt: new Date(Date.now() + 3_600_000),
    },
  });
  vi.mocked(authService.verifyCsrfToken).mockResolvedValue(true);
});

describe("GET /api/photos", () => {
  it("lists photos publicly", async () => {
    vi.mocked(photoService.findAllPhotos).mockResolvedValue([photo]);
    const res = await request(app).get("/api/photos");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });
});

describe("POST /api/photos", () => {
  it("rejects anonymous uploads", async () => {
    const res = await request(app)
      .post("/api/photos")
      .set("Origin", "http://localhost:5173");
    expect(res.status).toBe(401);
  });

  it("requires an image", async () => {
    const res = await request(app)
      .post("/api/photos")
      .set(adminHeaders)
      .field("alt", "x");
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Image file is required");
  });

  it("requires alt text", async () => {
    const res = await request(app)
      .post("/api/photos")
      .set(adminHeaders)
      .attach("file", PNG, { filename: "p.png", contentType: "image/png" });
    expect(res.status).toBe(400);
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it("uploads and stores the photo", async () => {
    vi.mocked(uploadBuffer).mockResolvedValue({
      secure_url: "https://cdn/p.jpg",
      public_id: "pid",
    } as Awaited<ReturnType<typeof uploadBuffer>>);
    vi.mocked(photoService.addPhoto).mockResolvedValue(photo);
    const res = await request(app)
      .post("/api/photos")
      .set(adminHeaders)
      .field("alt", "Members at a meetup")
      .field("focusY", "0.4")
      .attach("file", PNG, { filename: "p.png", contentType: "image/png" });
    expect(res.status).toBe(201);
    expect(photoService.addPhoto).toHaveBeenCalledWith({
      alt: "Members at a meetup",
      focusX: 0.5,
      focusY: 0.4,
      imageUrl: "https://cdn/p.jpg",
      imagePublicId: "pid",
    });
  });

  it("removes the upload when saving fails", async () => {
    vi.mocked(uploadBuffer).mockResolvedValue({
      secure_url: "u",
      public_id: "pid",
    } as Awaited<ReturnType<typeof uploadBuffer>>);
    vi.mocked(photoService.addPhoto).mockRejectedValue(new Error("db down"));
    await request(app)
      .post("/api/photos")
      .set(adminHeaders)
      .field("alt", "x")
      .attach("file", PNG, { filename: "p.png", contentType: "image/png" });
    expect(destroyImage).toHaveBeenCalledWith("pid");
  });
});

describe("PATCH /api/photos/:id", () => {
  it("rejects a focus outside the image", async () => {
    vi.mocked(photoService.findPhotoByIdInternal).mockResolvedValue({
      ...photo,
      imagePublicId: "pid",
    });
    const res = await request(app)
      .patch(`/api/photos/${ID}`)
      .set(adminHeaders)
      .send({ focusX: 2 });
    expect(res.status).toBe(400);
  });

  it("returns 404 for an unknown photo", async () => {
    vi.mocked(photoService.findPhotoByIdInternal).mockResolvedValue(null);
    const res = await request(app)
      .patch(`/api/photos/${ID}`)
      .set(adminHeaders)
      .send({ alt: "y" });
    expect(res.status).toBe(404);
  });
});

describe("PUT /api/photos/order", () => {
  it("saves the new order", async () => {
    vi.mocked(photoService.reorderPhotos).mockResolvedValue([photo]);
    const res = await request(app)
      .put("/api/photos/order")
      .set(adminHeaders)
      .send({ ids: [ID] });
    expect(res.status).toBe(200);
    expect(photoService.reorderPhotos).toHaveBeenCalledWith([ID]);
  });
});

describe("DELETE /api/photos/:id", () => {
  it("deletes the row and the stored image", async () => {
    vi.mocked(photoService.findPhotoByIdInternal).mockResolvedValue({
      ...photo,
      imagePublicId: "pid",
    });
    const res = await request(app)
      .delete(`/api/photos/${ID}`)
      .set(adminHeaders);
    expect(res.status).toBe(204);
    expect(destroyImage).toHaveBeenCalledWith("pid");
  });
});
