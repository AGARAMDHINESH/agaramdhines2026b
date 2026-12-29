import type { IncomingMessage, ServerResponse } from "http";
import nodemailer from "nodemailer";

const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

const getClientIp = (req: IncomingMessage): string => {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim().slice(0, 64);
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return String(xff[0]).split(",")[0].trim().slice(0, 64);
  }
  return String(req.socket?.remoteAddress || "unknown").slice(0, 64);
};

const isRateLimited = (ip: string): boolean => {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now >= v.resetAt) rateBuckets.delete(k);
    }
  }
  let bucket = rateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  return bucket.count > RATE_MAX_REQUESTS;
};

const escapeHtml = (str: string): string =>
  String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const isValidSingleEmail = (value: string): boolean => {
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > 254 || /[\r\n,;<>]/.test(cleaned)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
};

const readJsonBody = async (req: IncomingMessage & { body?: any }): Promise<any> => {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }
  if (typeof req.body === "string") {
    return JSON.parse(req.body || "{}");
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1024 * 1024) {
      throw new Error("Payload too large");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
};

const sendJson = (res: ServerResponse, statusCode: number, payload: Record<string, any>) => {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
};

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { sent: false, error: "Method not allowed" });
    return;
  }

  if (isRateLimited(getClientIp(req))) {
    sendJson(res, 429, {
      sent: false,
      error:
        "மின்னஞ்சல் அனுப்பும் வரம்பை அடைந்துவிட்டீர்கள். தயவுசெய்து சில நிமிடங்கள் கழித்து மீண்டும் முயற்சிக்கவும்.",
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const to = String(body?.to || "").trim();
    const subject = String(body?.subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 200);
    const bodyText = String(body?.bodyText || "").trim().slice(0, 20000);
    const employeeName = String(body?.employeeName || "Employee").replace(/[\r\n]+/g, " ").trim().slice(0, 120);
    const instituteName = String(body?.instituteName || "AGARAM DHINES ONLINE ACADEMY").replace(/[\r\n]+/g, " ").trim().slice(0, 150);
    const isDemo = Boolean(body?.isDemo);

    if (!isValidSingleEmail(to)) {
      sendJson(res, 400, {
        sent: false,
        error: "சரியான மின்னஞ்சல் முகவரியை (Email Address) உள்ளிடவும்.",
      });
      return;
    }

    if (!subject || !bodyText) {
      sendJson(res, 400, {
        sent: false,
        error: "கடிதத் தலைப்பு மற்றும் உள்ளடக்கம் அவசியம். (Subject & body are required.)",
      });
      return;
    }

    const host = (process.env.SMTP_HOST || "").trim();
    const user = (process.env.SMTP_USER || "").trim();
    const pass = process.env.SMTP_PASS || "";
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
    const from = (process.env.SMTP_FROM || user || "").trim();

    if (!host || !user || !pass || !from) {
      sendJson(res, 503, {
        sent: false,
        configured: false,
        error:
          "Vercel Environment Variables-இல் SMTP_HOST, SMTP_USER, SMTP_PASS இன்னும் இணைக்கப்படவில்லை. அவற்றைச் சேர்த்து Redeploy செய்யவும்.",
      });
      return;
    }

    const createTransport =
      (nodemailer as any)?.createTransport ||
      (nodemailer as any)?.default?.createTransport;
    if (typeof createTransport !== "function") {
      sendJson(res, 500, {
        sent: false,
        configured: true,
        error: "SMTP module initialization failed on server.",
      });
      return;
    }

    const transporter = createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const escapedInstitute = escapeHtml(instituteName);
    const escapedEmployee = escapeHtml(employeeName);
    const escapedBodyHtml = escapeHtml(bodyText).replace(/\n/g, "<br/>");
    const demoBanner = isDemo
      ? `<div style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:10px 14px;border-radius:8px;font-size:12px;font-weight:bold;margin-bottom:16px;">DEMO / மாதிரி ஒப்பந்தக் கடிதம் — இது சோதனைக்காக அனுப்பப்பட்ட மாதிரிப் பிரதி மட்டுமே.</div>`
      : "";

    const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#1e3a8a,#312e81);color:#ffffff;padding:24px 28px;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#fde68a;font-weight:bold;">Official Joining Confirmation &amp; Agreement</div>
        <h1 style="margin:6px 0 0;font-size:22px;">${escapedInstitute}</h1>
      </div>
      <div style="padding:28px;">
        ${demoBanner}
        <p style="font-size:13px;color:#475569;margin-top:0;">To: <strong>${escapedEmployee}</strong></p>
        <div style="font-size:14px;line-height:1.75;color:#1e293b;white-space:normal;">${escapedBodyHtml}</div>
      </div>
      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 28px;font-size:11px;color:#64748b;text-align:center;">
        ${escapedInstitute} • Official Staff Communication
      </div>
    </div>
  </body>
</html>`;

    const info = await transporter.sendMail({
      from: `"${instituteName.replace(/"/g, "'")}" <${from}>`,
      to,
      subject,
      text: bodyText,
      html,
    });

    sendJson(res, 200, {
      sent: true,
      configured: true,
      messageId: info.messageId,
      sentAt: new Date().toISOString(),
      to,
    });
  } catch (err: any) {
    console.error("Vercel /api/send-employee-confirmation error:", err?.message || err);
    sendJson(res, 502, {
      sent: false,
      configured: true,
      error:
        "மின்னஞ்சல் அனுப்புவதில் தொழில்நுட்பப் பிழை ஏற்பட்டது. Vercel Environment Variables-இல் SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM மதிப்புகளைச் சரிபார்க்கவும்.",
    });
  }
}
