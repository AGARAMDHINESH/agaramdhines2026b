// ============================================================================
// AGARAM DHINES EDU GAMES — VERCEL SERVERLESS CATCH-ALL ADAPTER
// Routes all `/api/edu-games/*` requests on Vercel (via vercel.json rewrite)
// to the Express router, while `server.ts` serves local & AI Studio Preview.
// ============================================================================

import type { IncomingMessage, ServerResponse } from "http";
import express from "express";
import eduGamesRoutes from "../src/server/eduGamesRoutes";

const app = express();
app.disable("x-powered-by");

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
