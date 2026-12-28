// ============================================================================
// AGARAM DHINES EDU GAMES — VERCEL EXPRESS ADAPTER SOURCE
// Bundled into `api/_eduGamesBundle.cjs` so Vercel executes it without
// extensionless ESM import or tsconfig path resolution issues.
// ============================================================================

import type { IncomingMessage, ServerResponse } from "http";
import express from "express";
import eduGamesRoutes from "../src/server/eduGamesRoutes";
import {
  securityHeadersMiddleware,
  strictCorsMiddleware,
  apiRateLimiter,
} from "../src/server/security";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(securityHeadersMiddleware);
app.use(strictCorsMiddleware);
app.use(apiRateLimiter);

const jsonParser = express.json({ limit: "25mb" });
app.use((req, res, next) => {
  if (Buffer.isBuffer(req.body)) {
    try {
      const text = req.body.toString("utf8").trim();
      if (text.startsWith("{") || text.startsWith("[")) {
        req.body = JSON.parse(text);
      }
    } catch {
      // Leave Buffer as-is if not JSON
    }
  } else if (typeof req.body === "string") {
    const trimmed = req.body.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        req.body = JSON.parse(trimmed);
      } catch {
        // Ignore invalid JSON string; handled downstream
      }
    }
  }
  if (req.body !== undefined) {
    return next();
  }
  return jsonParser(req, res, next);
});

app.use("/api/edu-games", eduGamesRoutes);

app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("[EduGames Vercel Express Error]:", err);
    if (!res.headersSent) {
      res.status(Number(err?.status) || 500).json({
        error: err?.message || "Internal server error",
      });
    }
  }
);

export const normalizeEduGamesUrl = (rawUrl?: string): string => {
  try {
    const parsed = new URL(rawUrl || "/api/edu-games", "http://localhost");
    const rewrittenSubPath = parsed.searchParams.get("__edu_path");
    if (rewrittenSubPath !== null) {
      parsed.searchParams.delete("__edu_path");
      const cleanSubPath = rewrittenSubPath.replace(/^\/+/, "");
      const targetPath = cleanSubPath
        ? `/api/edu-games/${cleanSubPath}`
        : "/api/edu-games";
      const qs = parsed.searchParams.toString();
      return qs ? `${targetPath}?${qs}` : targetPath;
    }
    if (!parsed.pathname.startsWith("/api/edu-games")) {
      const cleanPath = parsed.pathname.replace(/^\/+/, "");
      const targetPath = cleanPath
        ? `/api/edu-games/${cleanPath}`
        : "/api/edu-games";
      const qs = parsed.searchParams.toString();
      return qs ? `${targetPath}?${qs}` : targetPath;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return rawUrl && rawUrl.startsWith("/api/edu-games")
      ? rawUrl
      : `/api/edu-games${rawUrl?.startsWith("/") ? "" : "/"}${rawUrl || ""}`;
  }
};

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const normalizedUrl = normalizeEduGamesUrl(req.url);
  req.url = normalizedUrl;
  (req as express.Request).originalUrl = normalizedUrl;
  return app(req as express.Request, res as express.Response);
}
