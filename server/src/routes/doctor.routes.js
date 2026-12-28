import { Router } from "express";
import { protect, allow, requireTenant } from "../middleware/auth.js";
import { idParam } from "../middleware/validateId.js";
import * as c from "../controllers/doctor.controller.js";
import { clinicalAccess } from "../middleware/clinicalAccess.js";

const router = Router();
router.use(protect, allow("doctor"), requireTenant);
router.param("id", idParam);

router.get("/stats", c.stats);
router.get("/appointments", c.listAppointments);
router.patch("/appointments/:id/status", c.setAppointmentStatus);
router.get("/patients", c.myPatients);
router.route("/prescriptions").get(c.listPrescriptions).post(clinicalAccess, c.createPrescription);

export default router;