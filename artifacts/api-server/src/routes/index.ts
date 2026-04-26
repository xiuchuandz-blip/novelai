import { Router, type IRouter } from "express";
import healthRouter from "./health";
import novelaiRouter from "./novelai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(novelaiRouter);

export default router;
