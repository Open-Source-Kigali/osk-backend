import { z } from "zod";

const focus = z.coerce.number().min(0).max(1);

export const createPhotoSchema = z.object({
  alt: z.string().trim().min(1, "Describe the photo").max(160),
  focusX: focus.default(0.5),
  focusY: focus.default(0.5),
});

export const updatePhotoSchema = z
  .object({
    alt: z.string().trim().min(1).max(160),
    focusX: focus,
    focusY: focus,
  })
  .partial();

export const reorderPhotosSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
});

export type CreatePhotoInput = z.infer<typeof createPhotoSchema>;
export type UpdatePhotoInput = z.infer<typeof updatePhotoSchema>;
export type ReorderPhotosInput = z.infer<typeof reorderPhotosSchema>;
