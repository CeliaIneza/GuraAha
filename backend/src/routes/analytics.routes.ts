import { Router } from "express";
import { AnalyticsController } from "../controllers/analytics.controller";
import { optionalAuthenticate } from "../middleware/authenticate";

const router = Router();
const controller = new AnalyticsController();

router.post("/track", optionalAuthenticate, controller.track);

export default router;
