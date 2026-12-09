// ============================================================================
// AGARAM DHINES EDU GAMES — VERCEL SERVERLESS CATCH-ALL ADAPTER
// Routes all `/api/edu-games/*` requests on Vercel to the Express router,
// while `server.ts` continues serving local development & AI Studio Preview.
// ============================================================================

import type { IncomingMessage, ServerResponse } from "http";
import express from "express";
import eduGamesRoutes from "../../src/server/eduGamesRoutes";

const app = express();
app.disable("x-powered-by");

const jsonParser = express.json({ limit: "25mb" });
app.use((req, res, next) => {
  if (typeof req.body === "string" && req.body.trim().startsWith("{")) {
    try {
      req.body = JSON.parse(req.body);
    } catch {
      // ignore invalid JSON string; handled downstream
    }
  }
  if (req.body !== undefined) {
    return next();
  }
  return jsonParser(req, res, next);
});

app.use("/api/edu-games", eduGamesRoutes);

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url && !req.url.startsWith("/api/edu-games")) {
    req.url = `/api/edu-games${req.url.startsWith("/") ? "" : "/"}${req.url}`;
  }
  return app(req as express.Request, res as express.Response);
}
