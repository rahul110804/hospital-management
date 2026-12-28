import { Router } from "express";
import { protect, allow, requireTenant } from "../middleware/auth.js";
import { idParam } from "../middleware/validateId.js";
import { uploadRxImage } from "../middleware/upload.js";
import * as c from "../controllers/scan.controller.js";
import { clinicalAccess } from "../middleware/clinicalAccess.js";

const router = Router();
router.use(protect, allow("doctor"), requireTenant);
router.param("id", idParam);

router.post("/scan", uploadRxImage, clinicalAccess, c.scanPrescription);
router.post("/scan/:id/review", c.reviewScan);

export default router;
