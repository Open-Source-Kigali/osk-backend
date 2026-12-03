import { Router } from "express";
import visitController from "../controllers/visit.controller";
import { requireTrustedOrigin } from "../middlewares/origin.middleware";
import { publicRateLimit } from "../middlewares/rate-limit.middleware";

const router = Router();

router.post(
  "/",
  requireTrustedOrigin,
  publicRateLimit,
  visitController.recordVisit,
);

export default router;
