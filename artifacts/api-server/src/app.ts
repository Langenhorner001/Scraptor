import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import rateLimit from "express-rate-limit";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

const analysisRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "too_many_requests", message: "Too many analysis requests. Please wait before trying again." },
  skipFailedRequests: false,
});

app.use("/api/analyses", (req, res, next) => {
  if (req.method === "POST") {
    return analysisRateLimit(req, res, next);
  }
  return next();
});

app.use("/api", router);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "not_found", message: "Route not found" });
});

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const statusCode = (err as { status?: number; statusCode?: number })?.status ??
    (err as { status?: number; statusCode?: number })?.statusCode ?? 500;

  req.log?.error({ err }, "Unhandled error");

  if (res.headersSent) return;

  if (process.env.NODE_ENV === "production") {
    res.status(statusCode).json({ error: "internal_error", message: "An unexpected error occurred" });
  } else {
    const message = err instanceof Error ? err.message : String(err);
    res.status(statusCode).json({ error: "internal_error", message });
  }
});

export default app;
