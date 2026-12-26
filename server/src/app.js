import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { csrfGuard } from "./middleware/csrf.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { notFound, errorHandler } from "./middleware/errors.js";
import { addLegacyIds } from "./utils/present.js";
import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import patientRoutes from "./routes/patient.routes.js";
import doctorRoutes from "./routes/doctor.routes.js";
import scanRoutes from "./routes/scan.routes.js";

const app = express();
if (env.isProd) app.set("trust proxy", 1);
app.set("json replacer", addLegacyIds); // temporary, see present.js

app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
app.use(morgan(env.isProd ? "combined" : "dev"));

app.get("/api/health", (_, res) => res.json({ ok: true }));

app.use("/api", apiLimiter, csrfGuard);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/patient", patientRoutes);
app.use("/api/doctor", doctorRoutes);
app.use("/api/doctor", scanRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;