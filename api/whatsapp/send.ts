import type { IncomingMessage, ServerResponse } from "node:http";

const DEFAULT_HTGWA_BASE = "https://metawa.htgbiz.com";

const sendJson = (res: ServerResponse, status: number, payload: unknown) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
};

const readJsonBody = (req: IncomingMessage): Promise<any> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 100_000) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });

const normalizeWaPhone = (raw: string): string | null => {
  const digits = String(raw || "").replace(/[^\d]/g, "");
  // Sri Lanka local 07XXXXXXXX -> 947XXXXXXXX
  const normalized =
    digits.length === 10 && digits.startsWith("07")
      ? `94${digits.slice(1)}`
      : digits.length === 9 && digits.startsWith("7")
      ? `94${digits}`
      : digits;
  if (!/^[1-9]\d{6,14}$/.test(normalized)) return null;
  return normalized;
};

const isSafeHttpsUrl = (url?: string): boolean => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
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
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return DEFAULT_HTGWA_BASE;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return DEFAULT_HTGWA_BASE;
  }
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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  if (!isSameOriginAllowed(req)) {
    return sendJson(res, 403, { error: "Origin not allowed" });
  }

  const apiKey = (process.env.HTGWA_API_KEY || "").trim();
  const baseUrl = getSafeBaseUrl();

  if (!apiKey) {
    return sendJson(res, 503, {
      success: false,
      notConfigured: true,
      error:
        "HTGWA Cloud API இன்னும் இணைக்கப்படவில்லை. Vercel → Settings → Environment Variables-இல் HTGWA_API_KEY சேர்த்து Redeploy செய்யவும்.",
    });
  }

  let body: any;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { success: false, error: "தவறான JSON தரவு." });
  }

  const to = normalizeWaPhone(String(body?.to || body?.phone || ""));
  if (!to) {
    return sendJson(res, 400, {
      success: false,
      error: "சரியான WhatsApp எண்ணை உள்ளிடவும் (எ.கா. 0771234567 அல்லது +94771234567).",
    });
  }

  const msgType = String(body?.type || "text").trim().toLowerCase();
  let endpointPath = "/api/v1/messages/send";
  let htgwaPayload: Record<string, unknown>;

  if (msgType === "template") {
    endpointPath = "/api/v1/messages/send-template";
    const templateName = String(body?.templateName || body?.name || "").trim();
    const languageCode = String(body?.languageCode || body?.language || "ta").trim();
    if (!/^[a-z0-9_]{1,512}$/i.test(templateName)) {
      return sendJson(res, 400, {
        success: false,
        error: "Template பெயரில் ஆங்கில எழுத்துகள், எண்கள் மற்றும் _ மட்டுமே இருக்கலாம்.",
      });
    }
    if (!/^[a-z]{2}(?:_[A-Z]{2})?$/.test(languageCode)) {
      return sendJson(res, 400, {
        success: false,
        error: "Template மொழி குறியீடு சரியில்லை (எ.கா. ta, en_US).",
      });
    }
    const rawParams = Array.isArray(body?.parameters) ? body.parameters.slice(0, 10) : [];
    const components =
      rawParams.length > 0
        ? [
            {
              type: "body",
              parameters: rawParams.map((p: unknown) => ({
                type: "text",
                text: String(p ?? "").slice(0, 500),
              })),
            },
          ]
        : [];
    htgwaPayload = {
      to,
      type: "template",
      template: {
        name: templateName,
        language: { code: languageCode },
        ...(components.length > 0 ? { components } : {}),
      },
    };
  } else if (msgType === "image" || msgType === "audio" || msgType === "document" || msgType === "video") {
    const mediaUrl = String(body?.mediaUrl || body?.url || "").trim();
    if (!isSafeHttpsUrl(mediaUrl)) {
      return sendJson(res, 400, {
        success: false,
        error: "Media இணைப்பு https:// முகவரியாக இருக்க வேண்டும்.",
      });
    }
    const caption = String(body?.caption || body?.text || "").trim().slice(0, 1024);
    const filename = String(body?.filename || "document.pdf").trim().slice(0, 80);
    if (msgType === "audio") {
      htgwaPayload = { to, type: "audio", audio: { link: mediaUrl } };
    } else if (msgType === "document") {
      htgwaPayload = {
        to,
        type: "document",
        document: { link: mediaUrl, filename, ...(caption ? { caption } : {}) },
      };
    } else if (msgType === "video") {
      htgwaPayload = {
        to,
        type: "video",
        video: { link: mediaUrl, ...(caption ? { caption } : {}) },
      };
    } else {
      htgwaPayload = {
        to,
        type: "image",
        image: { link: mediaUrl, ...(caption ? { caption } : {}) },
      };
    }
  } else if (msgType === "interactive") {
    const bodyText = String(body?.text || body?.body || "").trim().slice(0, 1024);
    const rawButtons = Array.isArray(body?.buttons) ? body.buttons.slice(0, 3) : [];
    const buttons = rawButtons
      .map((b: any, i: number) => ({
        type: "reply",
        reply: {
          id: String(b?.id || `btn_${i}`).slice(0, 64),
          title: String(b?.title || b?.label || "").trim().slice(0, 20),
        },
      }))
      .filter((b: any) => b.reply.title.length > 0);
    if (!bodyText || buttons.length === 0) {
      return sendJson(res, 400, {
        success: false,
        error: "Interactive செய்திக்கு உரை மற்றும் குறைந்தது ஒரு button அவசியம்.",
      });
    }
    htgwaPayload = {
      to,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: bodyText },
        action: { buttons },
      },
    };
  } else {
    const messageText = String(body?.text || body?.message || "").trim().slice(0, 4096);
    if (!messageText) {
      return sendJson(res, 400, { success: false, error: "செய்தி காலியாக உள்ளது." });
    }
    htgwaPayload = {
      to,
      type: "text",
      text: {
        body: messageText,
      },
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(`${baseUrl}${endpointPath}`, {
      method: "POST",
      headers: {
        "X-API-Key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(htgwaPayload),
      signal: controller.signal,
    });
    const data: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const apiMsg = String(
        data?.error?.message || data?.message || data?.error || `HTGWA API பிழை (HTTP ${resp.status})`
      );
      return sendJson(res, resp.status >= 400 && resp.status < 600 ? resp.status : 502, {
        success: false,
        error: apiMsg,
      });
    }
    const messageId =
      data?.messages?.[0]?.id || data?.messageId || data?.id || data?.data?.messageId || null;
    return sendJson(res, 200, {
      success: true,
      provider: "htgwa",
      to,
      messageId,
      status: "SENT",
    });
  } catch (err: any) {
    const timedOut = err?.name === "AbortError";
    return sendJson(res, 502, {
      success: false,
      error: timedOut
        ? "HTGWA சேவையகம் பதிலளிக்க அதிக நேரம் எடுத்தது. மீண்டும் முயற்சிக்கவும்."
        : "HTGWA Cloud API இணைப்பில் பிழை ஏற்பட்டது.",
    });
  } finally {
    clearTimeout(timer);
  }
}
