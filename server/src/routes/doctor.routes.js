import { Router } from "express";
import { protect, allow } from "../middleware/auth.js";
import { idParam } from "../middleware/validateId.js";
import * as c from "../controllers/doctor.controller.js";

const router = Router();
router.use(protect, allow("doctor"));
router.param("id", idParam);

router.get("/stats", c.stats);
router.get("/appointments", c.listAppointments);
router.patch("/appointments/:id/status", c.setAppointmentStatus);
router.get("/patients", c.myPatients);
router.route("/prescriptions").get(c.listPrescriptions).post(c.createPrescription);

export default router;