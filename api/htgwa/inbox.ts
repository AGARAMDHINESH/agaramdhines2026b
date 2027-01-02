import type { IncomingMessage, ServerResponse } from "node:http";

const FIRESTORE_PROJECT_ID = (
  process.env.FIREBASE_PROJECT_ID || "agaram-dhines-online-academy"
)
  .trim()
  .replace(/[^a-z0-9-]/gi, "");

const sendJson = (res: ServerResponse, status: number, payload: unknown) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
};

const isSameOriginAllowed = (req: IncomingMessage): boolean => {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "")
    .toString()
    .split(",")[0]
    .trim()
    .toLowerCase();
  try {
    const parsed = new URL(origin);
    if (parsed.host.toLowerCase() === host) return true;
    if (parsed.protocol === "https:" && parsed.hostname.endsWith(".run.app")) return true;
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "app-agaramdhines-lk.vercel.app" ||
        parsed.hostname === "agaramdhines.lk" ||
        parsed.hostname.endsWith(".agaramdhines.lk"))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

function strVal(field: any, fallback = ""): string {
  return typeof field?.stringValue === "string" ? field.stringValue : fallback;
}

function intVal(field: any): number {
  const n = Number(field?.integerValue ?? field?.doubleValue ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!isSameOriginAllowed(req)) {
    return sendJson(res, 403, { error: "Origin not allowed" });
  }

  const url = new URL(req.url || "/", "https://localhost");

  if (req.method === "GET") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const fsUrl = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/whatsapp_inbox?pageSize=100`;
      const resp = await fetch(fsUrl, { signal: controller.signal });
      if (!resp.ok) {
        return sendJson(res, 200, { messages: [] });
      }
      const data: any = await resp.json().catch(() => ({}));
      const docs = Array.isArray(data?.documents) ? data.documents : [];
      const messages = docs
        .map((doc: any) => {
          const f = doc?.fields || {};
          const docId = String(doc?.name || "").split("/").pop() || strVal(f.id);
          return {
            id: docId,
            number: strVal(f.number),
            name: strVal(f.name, "பெற்றோர்"),
            message: strVal(f.message),
            answer: strVal(f.answer),
            reply: strVal(f.reply),
            matchedRuleId: strVal(f.matchedRuleId),
            matchedRuleTitle: strVal(f.matchedRuleTitle),
            receivedAt: strVal(f.receivedAt),
            timestampMs: intVal(f.timestampMs),
          };
        })
        .sort((a: any, b: any) => b.timestampMs - a.timestampMs)
        .slice(0, 100);

      return sendJson(res, 200, { messages });
    } catch {
      return sendJson(res, 200, { messages: [] });
    } finally {
      clearTimeout(timer);
    }
  }

  if (req.method === "DELETE") {
    const id = String(url.searchParams.get("id") || "").trim();
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id)) {
      return sendJson(res, 400, { error: "Invalid message id" });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const fsUrl = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/whatsapp_inbox/${encodeURIComponent(id)}`;
      const resp = await fetch(fsUrl, { method: "DELETE", signal: controller.signal });
      if (!resp.ok && resp.status !== 404) {
        return sendJson(res, 502, { error: "Inbox செய்தியை நீக்க முடியவில்லை." });
      }
      return sendJson(res, 200, { success: true, id });
    } catch {
      return sendJson(res, 502, { error: "Inbox செய்தியை நீக்க முடியவில்லை." });
    } finally {
      clearTimeout(timer);
    }
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}
