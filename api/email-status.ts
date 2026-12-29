import type { IncomingMessage, ServerResponse } from "http";

const getSmtpConfigured = () => {
  const host = (process.env.SMTP_HOST || "").trim();
  const user = (process.env.SMTP_USER || "").trim();
  const pass = process.env.SMTP_PASS || "";
  const from = (process.env.SMTP_FROM || user || "").trim();
  const configured = Boolean(host && user && pass && from);
  const fromDomain = configured && from.includes("@") ? from.split("@")[1] : null;
  return { configured, fromDomain };
};

export default function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method && req.method !== "GET") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  res.statusCode = 200;
  res.end(JSON.stringify(getSmtpConfigured()));
}
