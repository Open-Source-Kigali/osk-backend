import { prisma } from "../config/prisma";
import { Prisma } from "../generated/prisma/client";

async function findAllPhotos() {
  return prisma.photo.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    omit: { imagePublicId: true },
  });
}

async function findPhotoByIdInternal(id: string) {
  return prisma.photo.findUnique({ where: { id } });
}

async function addPhoto(data: Omit<Prisma.PhotoCreateInput, "position">) {
  const last = await prisma.photo.aggregate({ _max: { position: true } });
  return prisma.photo.create({
    data: { ...data, position: (last._max.position ?? -1) + 1 },
    omit: { imagePublicId: true },
  });
}

async function updatePhoto(id: string, data: Prisma.PhotoUpdateInput) {
  return prisma.photo.update({
    where: { id },
    data,
    omit: { imagePublicId: true },
  });
}

async function reorderPhotos(ids: string[]) {
  await prisma.$transaction(
    ids.map((id, position) =>
      prisma.photo.update({ where: { id }, data: { position } }),
    ),
  );
  return findAllPhotos();
}

async function deletePhoto(id: string) {
  return prisma.photo.delete({ where: { id } });
}

export default {
  findAllPhotos,
  findPhotoByIdInternal,
  addPhoto,
  updatePhoto,
  reorderPhotos,
  deletePhoto,
};
