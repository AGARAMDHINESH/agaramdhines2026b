// ============================================================================
// AGARAM DHINES EDU GAMES — VERCEL SERVERLESS ENTRYPOINT
// Resolves and dynamically imports the pre-bundled CJS handler
// (`_eduGamesBundle.cjs`) at runtime so Vercel's ESM bundler never inlines
// Express CommonJS internals into ESM (which triggers `Dynamic require of
// "path" is not supported`).
// ============================================================================

import type { IncomingMessage, ServerResponse } from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

type HandlerFn = (req: IncomingMessage, res: ServerResponse) => unknown;
let cachedHandler: HandlerFn | null = null;
let initError: { message: string; code?: string } | null = null;

const BUNDLE_FILENAME = ["_eduGamesBundle", "cjs"].join(".");

const resolveBundleUrl = (): string => {
  const candidates: string[] = [];

  try {
    if (typeof import.meta?.url === "string" && import.meta.url.startsWith("file:")) {
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      candidates.push(path.join(currentDir, BUNDLE_FILENAME));
    }
  } catch {
    // ignore invalid import.meta.url in non-ESM builds
  }

  try {
    if (typeof __dirname === "string" && __dirname) {
      candidates.push(path.join(__dirname, BUNDLE_FILENAME));
    }
  } catch {
    // ignore in strict ESM where __dirname is undefined
  }

  candidates.push(path.join(process.cwd(), "api", BUNDLE_FILENAME));
  candidates.push(path.join(process.cwd(), BUNDLE_FILENAME));

  const uniqueCandidates = Array.from(new Set(candidates));
  for (const candidate of uniqueCandidates) {
    if (fs.existsSync(candidate)) {
      return pathToFileURL(candidate).href;
    }
  }

  throw new Error(
    `Edu Games bundle not found (${BUNDLE_FILENAME}). Checked: ${uniqueCandidates.join(", ")}`
  );
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!cachedHandler && !initError) {
    try {
      const bundleUrl = resolveBundleUrl();
      const mod: any = await import(/* @vite-ignore */ bundleUrl);
      const resolved = mod?.default?.default || mod?.default || mod?.handler || mod;
      if (typeof resolved !== "function") {
        throw new Error(`Invalid bundled handler export type: ${typeof resolved}`);
      }
      cachedHandler = resolved;
    } catch (err: any) {
      console.error("[EduGames Vercel Loader Error]:", err);
      initError = {
        message: err?.message || "Failed to initialize Edu Games backend",
        code: err?.code,
      };
    }
  }

  if (initError || !cachedHandler) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        error: initError?.message || "Edu Games backend handler unavailable",
        code: initError?.code || "EDU_GAMES_INIT_ERROR",
      })
    );
    return;
  }

  try {
    return await cachedHandler(req, res);
  } catch (err: any) {
    console.error("[EduGames Vercel Handler Error]:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: err?.message || "Unexpected Edu Games server error",
        })
      );
    }
  }
}
