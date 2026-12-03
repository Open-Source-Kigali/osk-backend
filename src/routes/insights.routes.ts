import { Router } from "express";
import insightsController from "../controllers/insights.controller";
import { requireAdminRead } from "../middlewares/admin-auth.middleware";

const router = Router();

router.get("/", ...requireAdminRead, insightsController.getInsights);

export default router;
