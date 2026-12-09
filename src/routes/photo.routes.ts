import { Router } from "express";
import photoController from "../controllers/photo.controller";
import { requireAdminWrite } from "../middlewares/admin-auth.middleware";
import { upload } from "../middlewares/upload.middleware";
import { publicRateLimit } from "../middlewares/rate-limit.middleware";

const route = Router();

route.get("/", publicRateLimit, photoController.findAllPhotos);
route.post(
  "/",
  ...requireAdminWrite,
  upload.single("file"),
  photoController.addPhoto,
);
route.put("/order", ...requireAdminWrite, photoController.reorderPhotos);
route.patch("/:id", ...requireAdminWrite, photoController.updatePhoto);
route.delete("/:id", ...requireAdminWrite, photoController.deletePhoto);

export default route;
