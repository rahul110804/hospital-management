import { Router } from "express";
import { protect, allow } from "../middleware/auth.js";
import { idParam } from "../middleware/validateId.js";
import * as c from "../controllers/admin.controller.js";

const router = Router();
router.use(protect, allow("admin"));
router.param("id", idParam);

router.get("/stats", c.stats);
router.get("/audit-logs", c.listAudit);

// Organization and Branch management routes
router.route("/organizations").get(c.listOrganizations).post(c.createOrganization);
router.route("/branches").get(c.listBranches).post(c.createBranch);
router.post("/context", c.switchContext);

router.route("/doctors").get(c.listDoctors).post(c.createDoctor);
router.route("/doctors/:id").put(c.updateDoctor).delete(c.deleteDoctor);

router.route("/patients").get(c.listPatients).post(c.createPatient);
router.route("/patients/:id").put(c.updatePatient).delete(c.deletePatient);

router.route("/staff").get(c.listStaff).post(c.createStaff);
router.route("/staff/:id").put(c.updateStaff).delete(c.deleteStaff);

router.get("/appointments", c.listAppointments);
router.patch("/appointments/:id/status", c.setAppointmentStatus);

router.route("/invoices").get(c.listInvoices).post(c.createInvoice);
router.patch("/invoices/:id/pay", c.payInvoice);

// Clinical access grant management (delegation/handoff)
router.route("/clinical-access/grants").get(c.listAccessGrants).post(c.createAccessGrant);
router.delete("/clinical-access/grants/:id", c.revokeAccessGrant);

// Break-glass / emergency access review
router.get("/clinical-access/break-glass", c.listBreakGlassAccess);

export default router;
