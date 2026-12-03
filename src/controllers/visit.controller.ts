import { NextFunction, Request, Response } from "express";
import visitService from "../services/visit.service";
import { visitSchema } from "../schemas/visit.schema";
import { parseRequestBody } from "../utils/validation";
import response from "../utils/response";

async function recordVisit(req: Request, res: Response, next: NextFunction) {
  const data = parseRequestBody(visitSchema, req.body, res);
  if (!data) return;
  try {
    await visitService.recordVisit({
      path: data.path,
      referrer: data.referrer,
      ip: req.ip ?? req.socket.remoteAddress ?? "",
      userAgent: req.get("user-agent") ?? "",
    });
    response.success(res, null, 204);
  } catch (err) {
    next(err);
  }
}

export default { recordVisit };
