import type { IncomingMessage, ServerResponse } from "node:http";

const DEFAULT_HTGWA_BASE = "https://metawa.htgbiz.com";

const sendJson = (res: ServerResponse, status: number, payload: unknown) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
};

const getSafeBaseUrl = (): string => {
  const raw = (process.env.HTGWA_API_BASE_URL || "").trim();
  if (!raw) return DEFAULT_HTGWA_BASE;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return DEFAULT_HTGWA_BASE;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.")
    ) {
      return DEFAULT_HTGWA_BASE;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return DEFAULT_HTGWA_BASE;
  }
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const hasApiKey = Boolean((process.env.HTGWA_API_KEY || "").trim());
  const hasFlowSecret = Boolean((process.env.HTGWA_FLOW_SECRET || "").trim());
  const hasBaseUrl = Boolean((process.env.HTGWA_API_BASE_URL || "").trim());
  const baseUrl = getSafeBaseUrl();

  return sendJson(res, 200, {
    provider: "htgwa",
    configured: hasApiKey,
    hasApiKey,
    hasFlowSecret,
    hasBaseUrl,
    baseUrl,
    incomingPath: "/api/htgwa/incoming",
    inboxPath: "/api/htgwa/inbox",
  });
}
