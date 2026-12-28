import { Router } from "express";
import { protect, allow, requireTenant } from "../middleware/auth.js";
import { idParam } from "../middleware/validateId.js";
import * as c from "../controllers/patient.controller.js";

const router = Router();
router.use(protect, allow("patient"), requireTenant);
router.param("id", idParam);

router.get("/stats", c.stats);
router.get("/doctors", c.listDoctors);
router.get("/doctors/:id/slots", c.doctorSlots);
router.route("/appointments").get(c.myAppointments).post(c.bookAppointment);
router.patch("/appointments/:id/cancel", c.cancelAppointment);
router.get("/prescriptions", c.myPrescriptions);
router.get("/invoices", c.myInvoices);

export default router;