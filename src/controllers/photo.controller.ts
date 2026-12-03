import { Request, Response, NextFunction } from "express";
import photoService from "../services/photo.service";
import response from "../utils/response";
import { destroyImage, uploadBuffer } from "../utils/cloudinary-upload";
import { parseRequestBody } from "../utils/validation";
import {
  createPhotoSchema,
  reorderPhotosSchema,
  updatePhotoSchema,
  CreatePhotoInput,
  ReorderPhotosInput,
  UpdatePhotoInput,
} from "../schemas/photo.schema";

const FOLDER = "open-source-kigali/photos";

async function findAllPhotos(_req: Request, res: Response, next: NextFunction) {
  try {
    const photos = await photoService.findAllPhotos();
    response.success(res, photos, 200, "Photos retrieved successfully");
  } catch (err) {
    next(err);
  }
}

async function addPhoto(req: Request, res: Response, next: NextFunction) {
  if (!req.file) return response.failure(res, "Image file is required", 400);

  let publicId: string | undefined;
  try {
    const data = parseRequestBody<CreatePhotoInput>(
      createPhotoSchema,
      req.body,
      res,
    );
    if (!data) return;

    const uploaded = await uploadBuffer(req.file.buffer, FOLDER);
    publicId = uploaded.public_id;
    const photo = await photoService.addPhoto({
      ...data,
      imageUrl: uploaded.secure_url,
      imagePublicId: uploaded.public_id,
    });
    response.success(res, photo, 201, "Photo added successfully");
  } catch (err) {
    if (publicId) await destroyImage(publicId);
    next(err);
  }
}

async function updatePhoto(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
) {
  try {
    const existing = await photoService.findPhotoByIdInternal(req.params.id);
    if (!existing) return response.failure(res, "Photo not found", 404);

    const data = parseRequestBody<UpdatePhotoInput>(
      updatePhotoSchema,
      req.body,
      res,
    );
    if (!data) return;

    const photo = await photoService.updatePhoto(req.params.id, data);
    response.success(res, photo, 200, "Photo updated successfully");
  } catch (err) {
    next(err);
  }
}

async function reorderPhotos(req: Request, res: Response, next: NextFunction) {
  try {
    const data = parseRequestBody<ReorderPhotosInput>(
      reorderPhotosSchema,
      req.body,
      res,
    );
    if (!data) return;

    const photos = await photoService.reorderPhotos(data.ids);
    response.success(res, photos, 200, "Photos reordered successfully");
  } catch (err) {
    next(err);
  }
}

async function deletePhoto(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
) {
  try {
    const existing = await photoService.findPhotoByIdInternal(req.params.id);
    if (!existing) return response.failure(res, "Photo not found", 404);

    await photoService.deletePhoto(req.params.id);
    await destroyImage(existing.imagePublicId);
    response.success(res, null, 204, "Photo deleted successfully");
  } catch (err) {
    next(err);
  }
}

export default {
  findAllPhotos,
  addPhoto,
  updatePhoto,
  reorderPhotos,
  deletePhoto,
};
