import { NextFunction, Request, Response } from "express";
import insightsService from "../services/insights.service";
import response from "../utils/response";

async function getInsights(_req: Request, res: Response, next: NextFunction) {
  try {
    response.success(
      res,
      await insightsService.getInsights(),
      200,
      "Insights fetched successfully",
    );
  } catch (err) {
    next(err);
  }
}

export default { getInsights };
