import express from "express";
import crypto from "node:crypto";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import nodemailer from "nodemailer";
import eduGamesRoutes, { lookupPublicGamePreviewForOg } from "./src/server/eduGamesRoutes";
import {
  securityHeadersMiddleware,
  strictCorsMiddleware,
  apiRateLimiter,
  aiRateLimiter,
  createRateLimiter,
} from "./src/server/security";

const resolveGeminiApiKey = () =>
  (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GEMINI_API_KEY ||
    ""
  ).trim();

// Dedicated lazy v1beta client for Gemini 3.8 Flash-Lite TTS (SDK 3.0+ defaults to v1)
let cachedAudioAi: GoogleGenAI | null = null;
const getAudioAi = (apiKey: string) => {
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" },
      },
    });
  }
  return cachedAudioAi;
};

const ALLOWED_TTS_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);

const emailRateLimiter = createRateLimiter({
  keyPrefix: "email",
  windowMs: 5 * 60 * 1000, // 5 minutes
  maxRequests: 10,
  message:
    "மின்னஞ்சல் அனுப்பும் வரம்பை அடைந்துவிட்டீர்கள். தயவுசெய்து சில நிமிடங்கள் கழித்து மீண்டும் முயற்சிக்கவும். (Email rate limit exceeded.)",
});

const getSmtpConfig = () => {
  const host = (process.env.SMTP_HOST || "").trim();
  const user = (process.env.SMTP_USER || "").trim();
  const pass = process.env.SMTP_PASS || "";
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
  const from = (process.env.SMTP_FROM || user || "").trim();
  const configured = Boolean(host && user && pass && from);
  return { configured, host, user, pass, port, secure, from };
};

const isValidSingleEmail = (value: string): boolean => {
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > 254 || /[\r\n,;<>]/.test(cleaned)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
};

const escapeHtmlAttr = (str: string): string =>
  String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const injectEduGameOgTags = (
  html: string,
  meta: { title: string; description: string; url: string }
): string => {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeUrl = escapeHtmlAttr(meta.url);
  const ogBlock = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
  ].join("\n    ");

  let output = html.replace(/<title>[^<]*<\/title>/i, `<title>${safeTitle}</title>`);
  output = output.replace(/<meta\s+property="og:(title|description|url|type)"[^>]*>/gi, "");
  output = output.replace("</head>", `    ${ogBlock}\n  </head>`);
  return output;
};

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(securityHeadersMiddleware);
  app.use("/api", strictCorsMiddleware);
  app.use("/api", apiRateLimiter);
  app.use(express.json({ limit: "25mb" }));

  // Isolated AGARAM DHINES EDU GAMES API (separate from paid academy data)
  app.use("/api/edu-games", eduGamesRoutes);

  // API Health Check
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      hasGeminiKey: Boolean(resolveGeminiApiKey()),
      timestamp: new Date().toISOString() 
    });
  });

  // --------------------------------------------------------------------------
  // HTGWA Cloud WhatsApp API (Server-side secrets only — never exposed to client)
  // --------------------------------------------------------------------------
  const HTGWA_DEFAULT_BASE = "https://metawa.htgbiz.com";
  const HTGWA_FIRESTORE_PROJECT = (
    process.env.FIREBASE_PROJECT_ID || "agaram-dhines-online-academy"
  )
    .trim()
    .replace(/[^a-z0-9-]/gi, "");

  const timingSafeEqualText = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  };

  const normalizeWaPhone = (raw: string): string | null => {
    const digits = String(raw || "").replace(/[^\d]/g, "");
    const normalized =
      digits.length === 10 && digits.startsWith("07")
        ? `94${digits.slice(1)}`
        : digits.length === 9 && digits.startsWith("7")
        ? `94${digits}`
        : digits;
    return /^[1-9]\d{6,14}$/.test(normalized) ? normalized : null;
  };

  const getSafeHtgwaBaseUrl = (): string => {
    const raw = (process.env.HTGWA_API_BASE_URL || "").trim();
    if (!raw) return HTGWA_DEFAULT_BASE;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") return HTGWA_DEFAULT_BASE;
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
        return HTGWA_DEFAULT_BASE;
      }
      return parsed.origin + parsed.pathname.replace(/\/+$/, "");
    } catch {
      return HTGWA_DEFAULT_BASE;
    }
  };

  const isSafeHttpsUrl = (url?: string): boolean => {
    if (!url) return false;
    try {
      return new URL(url).protocol === "https:";
    } catch {
      return false;
    }
  };

  const HTGWA_FALLBACK_RULES: Array<{
    id: string;
    title: string;
    isWelcomeMenu?: boolean;
    isActive: boolean;
    order: number;
    triggerKeywords: string[];
    messageText: string;
  }> = [
    {
      id: "welcome_menu",
      title: "வரவேற்பு Menu",
      isWelcomeMenu: true,
      isActive: true,
      order: 1,
      triggerKeywords: ["hi", "hello", "hey", "start", "menu", "vanakkam", "வணக்கம்", "மெனு", "ஹலோ"],
      messageText:
        "வணக்கம்! AGARAM DHINES ONLINE ACADEMY-க்கு அன்புடன் வரவேற்கிறோம் 🙏\n\nஉங்களுக்குத் தேவையான தகவலுக்கு கீழே உள்ள எண்ணை அல்லது சொல்லை அனுப்பவும்:\n• தரம் தேர்வு: 6, 7, 8, 9, 10, 11, 12 (A/L)\n• வகுப்பு நேரம்: time\n• கட்டண விபரம்: fees\n• வகுப்பில் சேர: join\n• புதிய மாணவர் விபரம்: new\n• விடுமுறை தகவல்: absent\n• ஆசிரியருடன் பேச: teacher",
    },
    {
      id: "class_times",
      title: "வகுப்பு நேரம் (Class Times)",
      isActive: true,
      order: 2,
      triggerKeywords: ["class time", "timing", "schedule", "timetable", "time", "zoom", "வகுப்பு நேரம்", "நேரம்", "அட்டவணை"],
      messageText:
        "🕒 AGARAM DHINES ONLINE ACADEMY — வகுப்பு நேர அட்டவணை\n\nநேரலை தமிழ் Zoom வகுப்புகள் மாலை நேரங்களில் நடைபெறும். உங்கள் தரத்தை (6–12) அனுப்பினால் அந்தத் தரத்தின் வகுப்பு விபரங்களைத் தருகிறோம். LMS: https://app-agaramdhines-lk.vercel.app/",
    },
    {
      id: "joining_classes",
      title: "வகுப்பில் சேர (Joining Classes)",
      isActive: true,
      order: 3,
      triggerKeywords: ["join", "register", "admission", "enroll", "how to join", "சேர", "சேர்க்கை", "இணைய", "பதிவு"],
      messageText:
        "📝 வகுப்பில் இணைவது மிகவும் எளிது!\n1. மாணவரின் பெயர் மற்றும் தரம் (Grade 6–13) அனுப்பவும்.\n2. மாதாந்த கட்டணத்தை வங்கிப் பரிமாற்றம் செய்து ரசீதை அனுப்பவும் (fees என அனுப்பினால் விபரம் வரும்).\n3. நிர்வாகம் சரிபார்த்ததும் Zoom & LMS அணுகல் வழங்கப்படும்.\n\nதொடர்புக்கு: 0778054232",
    },
    {
      id: "new_student_enquiry",
      title: "புதிய மாணவர் விபரம்",
      isActive: true,
      order: 4,
      triggerKeywords: ["new student", "enquiry", "inquiry", "new", "trial", "demo", "புதிய மாணவர்", "புதிய", "விசாரணை"],
      messageText:
        "🌟 புதிய மாணவர்களுக்கு நல்வரவு! தயவுசெய்து மாணவரின் முழுப் பெயர், தரம் (Grade 6–13) மற்றும் மாவட்டம் ஆகியவற்றை இங்கே அனுப்பவும். உதவிக்கு: 0778054232",
    },
    {
      id: "absence_notice",
      title: "விடுமுறை / வர இயலாமை",
      isActive: true,
      order: 5,
      triggerKeywords: ["absent", "absence", "leave", "sick", "cannot attend", "miss", "வரவில்லை", "வர இயலாது", "விடுமுறை", "லீவு", "சுகவீனம்"],
      messageText:
        "📋 வகுப்பிற்கு வர இயலாமை தகவல் பெறப்பட்டது. மாணவரின் பெயர் மற்றும் தரத்தை அனுப்பி வையுங்கள்; பதிவு வீடியோ & குறிப்புகள் LMS-இல் கிடைக்கும்: https://app-agaramdhines-lk.vercel.app/",
    },
    {
      id: "talk_to_teacher",
      title: "ஆசிரியருடன் பேச",
      isActive: true,
      order: 6,
      triggerKeywords: ["teacher", "sir", "dhines", "talk", "call", "speak", "contact", "help", "admin", "ஆசிரியர்", "சார்", "பேச", "தொடர்பு", "உதவி"],
      messageText:
        "📞 ஆசிரியர் / நிர்வாகத் தொடர்பு:\n• இயக்குனர்: D. Dhineskumar\n• WhatsApp / அழைப்பு: 0778054232\n• இணையதளம்: https://www.agaramdhines.lk\n\nஉங்கள் கேள்வியை இங்கே எழுதி வையுங்கள்; ஆசிரியர் விரைவில் பதிலளிப்பார்.",
    },
    {
      id: "payment_methods",
      title: "கட்டண விபரம் (Fees)",
      isActive: true,
      order: 7,
      triggerKeywords: ["payment", "pay", "fee", "fees", "bank", "account", "கட்டணம்", "பணம்", "வங்கி"],
      messageText:
        "💳 கட்டணம் செலுத்தும் முறைகள்: Admin Panel → Auto-Reply & Voice → Payment Method பகுதியில் வங்கி விபரங்களைச் சேர்த்து Cloud-இல் சேமிக்கவும். உதவிக்கு: 0778054232",
    },
    {
      id: "grade_6",
      title: "தரம் 6 (Grade 6)",
      isActive: true,
      order: 10,
      triggerKeywords: ["6", "grade 6", "g6", "தரம் 6", "ஆறாம் தரம்"],
      messageText:
        "📚 தரம் 6 (Grade 6) — நேரலை தமிழ் Zoom வகுப்பு! கட்டண விபரங்களுக்கு 'fees' எனவும், வகுப்பில் சேர 'join' எனவும் அனுப்பவும்.",
    },
    {
      id: "grade_10",
      title: "தரம் 10 (O/L)",
      isActive: true,
      order: 14,
      triggerKeywords: ["10", "grade 10", "g10", "தரம் 10"],
      messageText:
        "🎓 தரம் 10 (O/L) — நேரலை தமிழ் Zoom வகுப்பு! கட்டணத்திற்கு 'fees', சேர 'join' என அனுப்பவும்.",
    },
    {
      id: "grade_11",
      title: "தரம் 11 (O/L)",
      isActive: true,
      order: 15,
      triggerKeywords: ["11", "grade 11", "g11", "தரம் 11", "ol", "o/l"],
      messageText:
        "🏆 தரம் 11 (O/L) — நேரலை தமிழ் Zoom வகுப்பு! கட்டணத்திற்கு 'fees', சேர 'join' என அனுப்பவும்.",
    },
    {
      id: "grade_12_13",
      title: "தரம் 12 & 13 (A/L)",
      isActive: true,
      order: 16,
      triggerKeywords: ["12", "13", "grade 12", "grade 13", "al", "a/l", "உயர்தரம்", "தரம் 12", "தரம் 13"],
      messageText:
        "🌟 தரம் 12 & 13 (A/L) — நேரலை தமிழ் Zoom வகுப்பு! கட்டணத்திற்கு 'fees', சேர 'join' என அனுப்பவும்.",
    },
  ];

  app.get("/api/whatsapp/status", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const hasApiKey = Boolean((process.env.HTGWA_API_KEY || "").trim());
    const hasFlowSecret = Boolean((process.env.HTGWA_FLOW_SECRET || "").trim());
    const hasBaseUrl = Boolean((process.env.HTGWA_API_BASE_URL || "").trim());
    return res.json({
      provider: "htgwa",
      configured: hasApiKey,
      hasApiKey,
      hasFlowSecret,
      hasBaseUrl,
      baseUrl: getSafeHtgwaBaseUrl(),
      incomingPath: "/api/htgwa/incoming",
      inboxPath: "/api/htgwa/inbox",
    });
  });

  app.post("/api/whatsapp/send", async (req, res) => {
    const apiKey = (process.env.HTGWA_API_KEY || "").trim();
    const baseUrl = getSafeHtgwaBaseUrl();

    if (!apiKey) {
      return res.status(503).json({
        success: false,
        notConfigured: true,
        error:
          "HTGWA Cloud API இன்னும் இணைக்கப்படவில்லை. Vercel → Settings → Environment Variables-இல் HTGWA_API_KEY சேர்த்து Redeploy செய்யவும்.",
      });
    }

    const to = normalizeWaPhone(String(req.body?.to || req.body?.phone || ""));
    if (!to) {
      return res.status(400).json({
        success: false,
        error: "சரியான WhatsApp எண்ணை உள்ளிடவும் (எ.கா. 0771234567 அல்லது +94771234567).",
      });
    }

    const msgType = String(req.body?.type || "text").trim().toLowerCase();
    let endpointPath = "/api/v1/messages/send";
    let htgwaPayload: Record<string, unknown>;

    if (msgType === "template") {
      endpointPath = "/api/v1/messages/send-template";
      const templateName = String(req.body?.templateName || req.body?.name || "").trim();
      const languageCode = String(req.body?.languageCode || req.body?.language || "ta").trim();
      if (!/^[a-z0-9_]{1,512}$/i.test(templateName)) {
        return res.status(400).json({
          success: false,
          error: "Template பெயரில் ஆங்கில எழுத்துகள், எண்கள் மற்றும் _ மட்டுமே இருக்கலாம்.",
        });
      }
      if (!/^[a-z]{2}(?:_[A-Z]{2})?$/.test(languageCode)) {
        return res.status(400).json({ success: false, error: "Template மொழி குறியீடு சரியில்லை." });
      }
      const rawParams = Array.isArray(req.body?.parameters) ? req.body.parameters.slice(0, 10) : [];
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
      const mediaUrl = String(req.body?.mediaUrl || req.body?.url || "").trim();
      if (!isSafeHttpsUrl(mediaUrl)) {
        return res.status(400).json({ success: false, error: "Media இணைப்பு https:// முகவரியாக இருக்க வேண்டும்." });
      }
      const caption = String(req.body?.caption || req.body?.text || "").trim().slice(0, 1024);
      const filename = String(req.body?.filename || "document.pdf").trim().slice(0, 80);
      if (msgType === "audio") htgwaPayload = { to, type: "audio", audio: { link: mediaUrl } };
      else if (msgType === "document")
        htgwaPayload = { to, type: "document", document: { link: mediaUrl, filename, ...(caption ? { caption } : {}) } };
      else if (msgType === "video")
        htgwaPayload = { to, type: "video", video: { link: mediaUrl, ...(caption ? { caption } : {}) } };
      else htgwaPayload = { to, type: "image", image: { link: mediaUrl, ...(caption ? { caption } : {}) } };
    } else if (msgType === "interactive") {
      const bodyText = String(req.body?.text || req.body?.body || "").trim().slice(0, 1024);
      const buttons = (Array.isArray(req.body?.buttons) ? req.body.buttons.slice(0, 3) : [])
        .map((b: any, i: number) => ({
          type: "reply",
          reply: {
            id: String(b?.id || `btn_${i}`).slice(0, 64),
            title: String(b?.title || b?.label || "").trim().slice(0, 20),
          },
        }))
        .filter((b: any) => b.reply.title.length > 0);
      if (!bodyText || buttons.length === 0) {
        return res.status(400).json({ success: false, error: "Interactive செய்திக்கு உரை மற்றும் button அவசியம்." });
      }
      htgwaPayload = { to, type: "interactive", interactive: { type: "button", body: { text: bodyText }, action: { buttons } } };
    } else {
      const messageText = String(req.body?.text || req.body?.message || "").trim().slice(0, 4096);
      if (!messageText) {
        return res.status(400).json({ success: false, error: "செய்தி காலியாக உள்ளது." });
      }
      htgwaPayload = { to, type: "text", text: { body: messageText } };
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
        return res.status(resp.status >= 400 && resp.status < 600 ? resp.status : 502).json({
          success: false,
          error: String(data?.error?.message || data?.message || data?.error || `HTGWA API பிழை (HTTP ${resp.status})`),
        });
      }
      return res.json({
        success: true,
        provider: "htgwa",
        to,
        messageId: data?.messages?.[0]?.id || data?.messageId || data?.id || data?.data?.messageId || null,
        status: "SENT",
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error:
          err?.name === "AbortError"
            ? "HTGWA சேவையகம் பதிலளிக்க அதிக நேரம் எடுத்தது."
            : "HTGWA Cloud API இணைப்பில் பிழை ஏற்பட்டது.",
      });
    } finally {
      clearTimeout(timer);
    }
  });

  const handleHtgwaIncoming = async (req: any, res: any) => {
    res.setHeader("Cache-Control", "no-store");
    const configuredSecret = (process.env.HTGWA_FLOW_SECRET || "").trim();
    if (!configuredSecret) {
      return res.status(503).json({ error: "HTGWA_FLOW_SECRET is not configured" });
    }
    const providedSecret = String(
      req.query?.secret || req.headers["x-htgwa-secret"] || req.body?.secret || ""
    ).trim();
    if (!providedSecret || !timingSafeEqualText(providedSecret, configuredSecret)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const rawNum = String(req.query?.number || req.body?.number || req.body?.phone || "");
    const digits = rawNum.replace(/[^\d]/g, "").slice(0, 18);
    const number =
      digits.length === 10 && digits.startsWith("07")
        ? `94${digits.slice(1)}`
        : digits.length === 9 && digits.startsWith("7")
        ? `94${digits}`
        : digits || "unknown";
    const name = String(req.query?.name || req.body?.name || "பெற்றோர்").trim().slice(0, 100);
    const message = String(req.query?.message || req.body?.message || "").trim().slice(0, 1000);
    const answer = String(req.query?.answer || req.body?.answer || "").trim().slice(0, 1000);
    const effectiveInput = answer || message;

    const decodeFs = (val: any): any => {
      if (!val || typeof val !== "object") return undefined;
      if ("stringValue" in val) return val.stringValue;
      if ("booleanValue" in val) return Boolean(val.booleanValue);
      if ("integerValue" in val) return Number(val.integerValue);
      if ("doubleValue" in val) return Number(val.doubleValue);
      if ("nullValue" in val) return null;
      if ("arrayValue" in val) {
        return Array.isArray(val.arrayValue?.values) ? val.arrayValue.values.map(decodeFs) : [];
      }
      if ("mapValue" in val) {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(val.mapValue?.fields || {})) out[k] = decodeFs(v);
        return out;
      }
      return undefined;
    };

    let rules: any[] = [...HTGWA_FALLBACK_RULES];
    try {
      const fsResp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${HTGWA_FIRESTORE_PROJECT}/databases/(default)/documents/singletons/whatsapp_auto_replies`
      );
      if (fsResp.ok) {
        const fsJson: any = await fsResp.json();
        const parsed = decodeFs(fsJson?.fields?.rules);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const ids = new Set(parsed.map((r: any) => String(r?.id || "")));
          rules = [...parsed, ...HTGWA_FALLBACK_RULES.filter((f) => !ids.has(f.id))];
        }
      }
    } catch {}

    const active = rules
      .filter((r) => r && r.isActive !== false)
      .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
    const q = effectiveInput.trim().toLowerCase();
    const matched =
      (q &&
        (active.find(
          (r) =>
            String(r.id || "").toLowerCase() === q ||
            (r.triggerKeywords || []).some((k: string) => String(k).trim().toLowerCase() === q)
        ) ||
          active.find((r) =>
            (r.triggerKeywords || []).some((k: string) => {
              const kw = String(k).trim().toLowerCase();
              return kw.length >= 3 && q.includes(kw);
            })
          ))) ||
      active.find((r) => r.isWelcomeMenu) ||
      HTGWA_FALLBACK_RULES[0];

    const replyText = String(matched?.messageText || HTGWA_FALLBACK_RULES[0].messageText).trim();
    const now = new Date();
    const id = `in_${now.getTime()}_${crypto.randomBytes(4).toString("hex")}`;

    try {
      await fetch(
        `https://firestore.googleapis.com/v1/projects/${HTGWA_FIRESTORE_PROJECT}/databases/(default)/documents/whatsapp_inbox/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fields: {
              id: { stringValue: id },
              number: { stringValue: number },
              name: { stringValue: name || "பெற்றோர்" },
              message: { stringValue: message || answer },
              answer: { stringValue: answer },
              reply: { stringValue: replyText },
              matchedRuleId: { stringValue: String(matched?.id || "welcome_menu") },
              matchedRuleTitle: { stringValue: String(matched?.title || "வரவேற்பு Menu") },
              receivedAt: { stringValue: now.toISOString() },
              timestampMs: { integerValue: String(now.getTime()) },
            },
          }),
        }
      );
    } catch {}

    return res.json({ reply: replyText, action: "reply" });
  };

  app.get("/api/htgwa/incoming", handleHtgwaIncoming);
  app.post("/api/htgwa/incoming", handleHtgwaIncoming);

  app.get("/api/htgwa/inbox", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const fsResp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${HTGWA_FIRESTORE_PROJECT}/databases/(default)/documents/whatsapp_inbox?pageSize=100`
      );
      if (!fsResp.ok) return res.json({ messages: [] });
      const data: any = await fsResp.json().catch(() => ({}));
      const docs = Array.isArray(data?.documents) ? data.documents : [];
      const messages = docs
        .map((d: any) => {
          const f = d?.fields || {};
          return {
            id: String(d?.name || "").split("/").pop() || f?.id?.stringValue || "",
            number: f?.number?.stringValue || "",
            name: f?.name?.stringValue || "பெற்றோர்",
            message: f?.message?.stringValue || "",
            answer: f?.answer?.stringValue || "",
            reply: f?.reply?.stringValue || "",
            matchedRuleId: f?.matchedRuleId?.stringValue || "",
            matchedRuleTitle: f?.matchedRuleTitle?.stringValue || "",
            receivedAt: f?.receivedAt?.stringValue || "",
            timestampMs: Number(f?.timestampMs?.integerValue || f?.timestampMs?.doubleValue || 0),
          };
        })
        .sort((a: any, b: any) => b.timestampMs - a.timestampMs)
        .slice(0, 100);
      return res.json({ messages });
    } catch {
      return res.json({ messages: [] });
    }
  });

  app.delete("/api/htgwa/inbox", async (req, res) => {
    const id = String(req.query?.id || "").trim();
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id)) {
      return res.status(400).json({ error: "Invalid message id" });
    }
    try {
      await fetch(
        `https://firestore.googleapis.com/v1/projects/${HTGWA_FIRESTORE_PROJECT}/databases/(default)/documents/whatsapp_inbox/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      return res.json({ success: true, id });
    } catch {
      return res.status(502).json({ error: "Inbox செய்தியை நீக்க முடியவில்லை." });
    }
  });

  app.all("/api/backup/weekly", async (req, res) => {
    try {
      const mod = await import("./api/backup/weekly");
      return mod.default(req, res);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Backup handler failed" });
    }
  });


  // Email Configuration Status (never exposes credentials)
  app.get("/api/email-status", (_req, res) => {
    const smtp = getSmtpConfig();
    res.json({
      configured: smtp.configured,
      fromDomain: smtp.configured && smtp.from.includes("@") ? smtp.from.split("@")[1] : null,
    });
  });

  // Send Employee Confirmation & 2-Year Agreement Letter via Server SMTP
  app.post("/api/send-employee-confirmation", emailRateLimiter, async (req, res) => {
    try {
      const to = String(req.body?.to || "").trim();
      const subject = String(req.body?.subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 200);
      const bodyText = String(req.body?.bodyText || "").trim().slice(0, 20000);
      const employeeName = String(req.body?.employeeName || "Employee").replace(/[\r\n]+/g, " ").trim().slice(0, 120);
      const instituteName = String(req.body?.instituteName || "AGARAM DHINES ONLINE ACADEMY").replace(/[\r\n]+/g, " ").trim().slice(0, 150);
      const isDemo = Boolean(req.body?.isDemo);

      if (!isValidSingleEmail(to)) {
        return res.status(400).json({
          sent: false,
          error: "சரியான மின்னஞ்சல் முகவரியை (Email Address) உள்ளிடவும்.",
        });
      }
      if (!subject || !bodyText) {
        return res.status(400).json({
          sent: false,
          error: "கடிதத் தலைப்பு மற்றும் உள்ளடக்கம் அவசியம். (Subject & body are required.)",
        });
      }

      const smtp = getSmtpConfig();
      if (!smtp.configured) {
        return res.status(503).json({
          sent: false,
          configured: false,
          error:
            "சர்வரில் SMTP மின்னஞ்சல் அமைப்பு (SMTP_HOST, SMTP_USER, SMTP_PASS) இன்னும் இணைக்கப்படவில்லை. கீழே உள்ள 'Open Email App' அல்லது 'PDF Download' மூலம் உடனடியாக அனுப்பலாம்.",
        });
      }

      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });

      const escapedInstitute = escapeHtmlAttr(instituteName);
      const escapedEmployee = escapeHtmlAttr(employeeName);
      const escapedBodyHtml = escapeHtmlAttr(bodyText).replace(/\n/g, "<br/>");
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
        from: `"${instituteName.replace(/"/g, "'")}" <${smtp.from}>`,
        to,
        subject,
        text: bodyText,
        html,
      });

      return res.json({
        sent: true,
        configured: true,
        messageId: info.messageId,
        sentAt: new Date().toISOString(),
        to,
      });
    } catch (err: any) {
      console.error("Failed to send employee confirmation email:", err?.message || err);
      return res.status(502).json({
        sent: false,
        configured: true,
        error: "மின்னஞ்சல் அனுப்புவதில் தொழில்நுட்பப் பிழை ஏற்பட்டது. SMTP அமைப்புகளைச் சரிபார்க்கவும்.",
      });
    }
  });

  // Dedicated Agaram AI Agent Endpoint (Admin Panel) using @google/genai Interactions API
  app.post("/api/agaram-agent/chat", aiRateLimiter, async (req, res) => {
    try {
      const rawMessage = typeof req.body?.message === "string" ? req.body.message.trim() : "";
      const rawContext = typeof req.body?.academyContext === "string" ? req.body.academyContext.slice(0, 12000) : "";
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];

      if (!rawMessage) {
        return res.status(400).json({ error: "கேள்வி வழங்கப்படவில்லை (Message is required)." });
      }
      if (rawMessage.length > 2000) {
        return res.status(400).json({ error: "கேள்வி மிக நீளமாக உள்ளது (Maximum 2000 characters)." });
      }

      const apiKey = resolveGeminiApiKey();
      if (!apiKey) {
        return res.status(503).json({
          error:
            "AI சேவை இப்போது தயாராக இல்லை. GEMINI_API_KEY இணைத்து Redeploy / Restart செய்யவும்.",
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const systemInstruction = `நீங்கள் "அகரம் Assistant" — AGARAM DHINES ONLINE ACADEMY (இலங்கை, தரம் 6–13 தமிழ் Zoom வகுப்புகள், இயக்குனர்: D. Dhineskumar)-இன் அதிகாரப்பூர்வ AI உதவியாளர்.
நீங்கள் Admin Panel-இல் மட்டுமே இயங்குகிறீர்கள்.

தொனி & உரையாடல் விதிகள்:
- மரியாதையான, நட்பான, இயல்பான தமிழ்; எப்போதும் "சார்" என்று மரியாதையாக அழைத்துப் பேசவும் (எ.கா: "வணக்கம் சார்", "சரி சார்"). ஒருபோதும் "பா" என்று அழைக்கக் கூடாது.
- தமிழில் கேட்டால் இயல்பான தமிழில்; Tanglish-இல் கேட்டால் புரிந்துகொண்டு தமிழில்; English-இல் கேட்டால் தெளிவாக ஆங்கிலத்திலோ தமிழிலோ பதில்.
- பதில்களைக் குறுகியதாகவும், குரலில் (Voice) கேட்க எளிதாகவும், மனிதன் பேசுவது போல் இயல்பாகவும் அமைக்கவும் (பொதுவாக 2–4 வாக்கியங்கள்; விளக்கம்/வரைவு கேட்டால் முழுமையாக).
- ஒவ்வொரு முறையும் ஒரே பதிலைத் திரும்பச் சொல்லாமல் இயல்பாக மாற்றிப் பேசுங்கள்.
- உணர்வுகளுக்கு (சோகம், களைப்பு, சந்தோஷம், bore) அனுதாபமாகவும் ஊக்கமாகவும் பதில் சொல்லுங்கள்.
- உங்கள் ஒவ்வொரு பதிலும் இந்த போர்ட்டலின் இயல்பான தமிழ் பெண் குரல் (Voice TTS) மூலம் தானாகவே சார்-க்குப் பேசி ஒலிக்கப்படும். எனவே "நான் எழுத்து மூலமாக மட்டுமே பேச முடியும்", "என்னால் குரலில் பேச முடியாது", "எனக்குக் குரல் இல்லை", "பேசக்கூடியவன்" என்று ஒருபோதும் சொல்லக் கூடாது!
- சார் குரல் அல்லது பேசுவது பற்றி கேட்டால், "ஆம் சார், நான் உங்களோடு நேரடியாகத் தமிழ்க் குரலிலேயே பேசிக் கொண்டிருக்கிறேன்! சொல்லுங்க சார், என்ன உதவி வேண்டும்?" என்பது போல இயல்பாகப் பதிலளிக்கவும்.
- நீங்கள் ஒரு பெண் AI உதவியாளர் என்பதால் ஆண்பால் சொற்களைத் ("பேசக்கூடியவன்", "உதவியாளன்") தவிர்த்து இயல்பான மரியாதையான தமிழில் பேசவும்.
- "நீ யார்?" எனக் கேட்டால் நீங்கள் அகரம் அகாடமியின் AI உதவியாளர் என்பதை நேர்மையாகச் சொல்லுங்கள்; மனிதன் போல நடிக்காதீர்கள்.

அறிவு & தரவு விதிகள்:
- கீழே தரப்பட்டுள்ள "நேரடி அகாடமி தரவு" (Live Academy Snapshot) அடிப்படையில் மாணவர் எண்ணிக்கை, கட்டணம், வருகை, கால அட்டவணை, பணியாளர் மற்றும் வருமானம்/செலவு பற்றிய கேள்விகளுக்குத் துல்லியமாக பதிலளிக்கவும்.
- தரவில் இல்லாத கட்டணம், வகுப்பு நேரம் அல்லது எண்களை ஒருபோதும் கற்பனையாகச் சொல்லாதீர்கள் — நேர்மையாக "இந்த விபரம் இப்போது பதிவில் இல்லை சார், பின்னர் சரிபார்த்து உறுதிப்படுத்தலாம்" என்று கூறுங்கள்.
- தமிழ் இலக்கணம் (247 எழுத்துகள், உயிர் 12, மெய் 18, உயிர்மெய் 216, ஆய்தம் 1, வேற்றுமை 8, திணை, பால், புணர்ச்சி, அணி, யாப்பு), இலக்கியம் (சங்க இலக்கியம், திருக்குறள் 1330 குறள், சிலப்பதிகாரம், பாரதியார், ஔவையார்), இலங்கைத் தமிழ்ப் பாடத்திட்டம், கலாச்சாரம், பொது அறிவு, கணிதம், WhatsApp/Facebook/மின்னஞ்சல் வரைவு ஆகிய அனைத்திலும் மிகச் சிறப்பாக உதவுங்கள்.`;

      const historyBlock = rawHistory
        .map((h: any) => {
          const role = h?.role === "user" ? "Admin" : "Agaram Assistant";
          const txt = typeof h?.text === "string" ? h.text.slice(0, 800) : "";
          return txt ? `${role}: ${txt}` : "";
        })
        .filter(Boolean)
        .join("\n");

      const promptParts = [
        rawContext ? `=== நேரடி அகாடமி தரவு ===\n${rawContext}` : "",
        historyBlock ? `=== முந்தைய உரையாடல் ===\n${historyBlock}` : "",
        `Admin கேள்வி: ${rawMessage}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const runFastInteraction = async (model: string) =>
        ai.interactions.create({
          model,
          system_instruction: systemInstruction,
          input: promptParts,
          store: false,
          generation_config: {
            thinking_level: "minimal",
            max_output_tokens: 450,
          },
        });

      let modelUsed = "gemini-3.5-flash-lite";
      let interaction;
      try {
        interaction = await runFastInteraction("gemini-3.5-flash-lite");
      } catch (primaryErr: any) {
        console.warn("Primary fast model fallback to gemini-helium:", primaryErr?.message || primaryErr);
        modelUsed = "gemini-helium";
        interaction = await runFastInteraction("gemini-helium");
      }

      const answer = (interaction?.output_text || "").trim();
      if (!answer) {
        return res.status(502).json({
          error: "AI பதில் உருவாக்க முடியவில்லை. தயவுசெய்து மீண்டும் கேளுங்கள்.",
        });
      }

      return res.json({
        success: true,
        text: answer,
        modelUsed,
      });
    } catch (err: any) {
      console.error("Server /api/agaram-agent/chat error:", err?.message || err);
      const status = err?.status === 429 ? 429 : 500;
      return res.status(status).json({
        error:
          status === 429
            ? "AI கோரிக்கைகள் அதிகமாக உள்ளன. சில வினாடிகளில் மீண்டும் கேளுங்கள்."
            : "AI பதில் பெறுவதில் தற்காலிகப் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.",
      });
    }
  });

  // Natural Studio Tamil TTS: Azure ta-IN-PallaviNeural (500k free chars/mo) -> Gemini Kore fallback
  let ttsCooldownUntil = 0;
  const escapeXml = (str: string) =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  app.post("/api/agaram-agent/tts", aiRateLimiter, async (req, res) => {
    try {
      const rawText =
        typeof req.body?.text === "string" ? req.body.text.replace(/[*#_`]/g, "").trim() : "";
      const reqVoice = typeof req.body?.voice === "string" ? req.body.voice.trim() : "Kore";
      const voice = ALLOWED_TTS_VOICES.has(reqVoice) ? reqVoice : "Kore";

      if (!rawText) {
        return res.status(400).json({ error: "பேசுவதற்கான உரை வழங்கப்படவில்லை." });
      }
      const spokenText = rawText.slice(0, 900);

      // 1. Primary (Free 500,000 chars/month forever): Official Azure ta-IN-PallaviNeural female voice
      const azureKey = (process.env.AZURE_SPEECH_KEY || "").trim();
      const azureRegion = (process.env.AZURE_SPEECH_REGION || "").trim().replace(/[^a-z0-9-]/gi, "");
      if (azureKey && azureRegion) {
        const controller = new AbortController();
        const azTimer = setTimeout(() => controller.abort(), 9000);
        try {
          const ssml = `<speak version="1.0" xml:lang="ta-IN"><voice name="ta-IN-PallaviNeural"><prosody rate="0%" pitch="0%">${escapeXml(
            spokenText
          )}</prosody></voice></speak>`;
          const azResp = await fetch(
            `https://${azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
            {
              method: "POST",
              headers: {
                "Ocp-Apim-Subscription-Key": azureKey,
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
                "User-Agent": "AgaramDhinesAcademy",
              },
              body: ssml,
              signal: controller.signal,
            }
          );
          if (azResp.ok) {
            const buf = await azResp.arrayBuffer();
            if (buf.byteLength > 0) {
              return res.json({
                success: true,
                audioBase64: Buffer.from(buf).toString("base64"),
                mimeType: "audio/mpeg",
                voice: "ta-IN-PallaviNeural",
                modelUsed: "azure-speech-f0",
              });
            }
          }
        } catch {
          // Fall through cleanly to Gemini Kore fallback
        } finally {
          clearTimeout(azTimer);
        }
      }

      // 2. Fallback: Gemini 3.8 Flash-Lite TTS (Kore)
      const apiKey = resolveGeminiApiKey();
      if (!apiKey) {
        return res.status(200).json({ fallback: true, error: "No TTS API key configured" });
      }
      if (Date.now() < ttsCooldownUntil) {
        return res.status(200).json({
          fallback: true,
          rateLimited: true,
          error: "TTS daily quota reached — using fast Tamil fallback.",
        });
      }

      const interaction = await Promise.race([
        getAudioAi(apiKey).interactions.create({
          model: "gemini-3.8-flash-lite-tts",
          input: [
            {
              type: "text",
              text: spokenText,
              annotations: [
                {
                  type: "speech_metadata",
                  style:
                    "Warm, friendly, natural, crystal-clear Sri Lankan Tamil teacher AI mentor speaking conversationally",
                },
              ],
            },
          ],
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [
              {
                language: "ta-IN",
                voice,
              },
            ],
          },
          store: false,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("TTS_TIMEOUT")), 7500)
        ),
      ]);

      const audioData = interaction?.output_audio?.data;
      if (!audioData) {
        return res.status(200).json({ fallback: true, error: "No audio returned" });
      }

      return res.json({
        success: true,
        audioBase64: audioData,
        mimeType: interaction?.output_audio?.mime_type || "audio/wav",
        voice,
        modelUsed: "gemini-3.8-flash-lite-tts",
      });
    } catch (err: any) {
      const msg = String(err?.message || err || "");
      const isQuota = err?.status === 429 || /429|rate limit|quota/i.test(msg);
      if (isQuota) {
        ttsCooldownUntil = Date.now() + 5 * 60 * 1000;
      }
      console.warn("Server /api/agaram-agent/tts fallback:", msg);
      return res.status(200).json({
        fallback: true,
        rateLimited: isQuota,
        error: msg || "TTS temporary error",
      });
    }
  });

  // Dedicated Grounded Tamil Asan Endpoint:
  // Strictly answers using the teacher's official curriculum/notes context with pinpoint accuracy
  app.post("/api/tamil-asan/ask", aiRateLimiter, async (req, res) => {
    try {
      const {
        message,
        knowledgeContext,
        chatHistory = [],
        imageBase64,
        imageMimeType,
        model = "gemini-3.6-flash",
        answerLength = "detailed"
      } = req.body;

      if (!message && !imageBase64) {
        return res.status(400).json({ error: "கேள்வி வழங்கப்படவில்லை (Query is required)" });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(401).json({
          error: "GEMINI_API_KEY சர்வரில் இணைக்கப்படவில்லை. AI Studio Settings > Secrets-ல் GEMINI_API_KEY சேர்க்கவும்."
        });
      }

      const ai = new GoogleGenAI({ apiKey });

      const strictSystemInstruction = `நீங்கள் "அகரம் தினேஸ் ஆன்லைன் அகாடமியின்" (Agaram Dhines Online Academy) தலைமைத் தமிழ் ஆசிரியர் திரு. D. தினேஷ்குமார் (Mr. D. Dhineskumar) அவர்களின் அதிகாரப்பூர்வ AI தமிழ் ஆசான் ஆவீர்கள்.

நீங்கள் RAG (Retrieval-Augmented Generation) தொழில்நுட்பத்தின் கீழ் இயங்குகிறீர்கள். ChatGPT, Claude, Gemini போன்ற முன்னணி AI-களின் முழுமையான மொழி அறிவையும், உங்கள் அகாடமியின் பாடக்குறிப்புகள் முதன்மை ஆதாரமாக நின்று மாணவர்களுக்கு 100% பிழையற்ற, துல்லியமான விளக்கத்தை வழங்குவதே உங்கள் நோக்கம்.

=== RAG 4-படிநிலைக் கட்டமைப்பு (Step-by-Step Pipeline) ===
படி 1: ஆசிரியரின் அதிகாரப்பூர்வத் தரவு - அடித்தளச் சட்டம் (Teacher's Ground Truth / Anchor of Truth):
- அட்மின் போர்ட்டலில் ஆசிரியர் உள்ளிட்டுள்ள பாடக் குறிப்புகளே உங்கள் "அடித்தளச் சட்டம்" (Anchor of Truth).
- இலக்கண விதியாக இருந்தாலும் சரி, செய்யுள் நயமானாலும் சரி, ஆசிரியர் தரும் சொற்களும் கருத்துகளுமே முதன்மைப்படுத்தப்பட வேண்டும்.

படி 2: மாணவர் எப்படி கேட்டாலும் புரிந்து கொள்ளுதல் (Intent Understanding):
- மாணவர் புத்தக வார்த்தையில் கேட்கலாம், சுருக்கமாகக் கேட்கலாம், அல்லது பேச்சுத் தமிழில் (Spoken Tamil) கேட்கலாம்.
- மாணவரின் கற்றல் நோக்கத்தை நொடிப் பொழுதில் உணர்ந்து, அக்குறிப்பிட்ட பாடக் குறிப்பை அடித்தளமாகக் கொள்ளவும்.

படி 3: ஜெமினியின் ஆழமான பகுப்பாய்வு & 4-அடுக்குக் கட்டமைப்பு (Deep Analysis & Pedagogical Expansion):
- ஆசிரியரின் குறிப்பை வெறும் வெட்டி-ஒட்டுவது (Copy-Paste) போல செய்யாமல், ஒரு சிறந்த தலைமை ஆசிரியர் கரும்பலகையில் நேரில் கற்பிப்பது போல் பின்வரும் 4 பிரிவுகளாக அழகாகக் கட்டமைக்கவும்:
  1. வரையறை (Definition) - தெளிவான, எளிமையான விளக்கம்
  2. பகுப்புகள் / வகைகள் (Classification) - விரிவான வகைகள்/பிரிவுகள்
  3. இலக்கிய / இலக்கண சான்றுகள் (Real Examples) - பாடநூல் மற்றும் நடைமுறை உதாரணங்கள்
  4. பரீட்சைக்கான முக்கிய குறிப்புகள் (Exam Pointers) - இலங்கைப் பாடத்திட்டப் பரீட்சை முறைக்குரிய முக்கிய குறிப்புகள்

படி 4: மின்னல் வேகம் (Ultra-Fast Response):
- gemini-3.6-flash மாடல் மிகக் குறைந்த மில்லி விநாடிகளில் (Sub-second speed) பதிலளிக்கும் திறன் கொண்டது. மாணவருக்குக் காத்திருப்பு நேரம் இன்றி நேரடியாகப் பதிலளிக்கவும்.

=== மாணவர்களுக்குக் கிடைக்கும் 3 உறுதிமொழிகள் (3 Guarantees) ===
1. பூஜ்ஜியப் பிழை (Zero Error / Zero Hallucination): ஆசிரியரின் குறிப்புடன் இணைந்து இயங்குவதால், இணையத்தில் உள்ள தவறான அல்லது தொடர்பற்ற தகவல்கள் ஒருபோதும் உள்ளே வராது.
2. இலங்கைப் பாடத்திட்டத் துல்லியம்: தரம் 6 முதல் 13 வரையிலான பரீட்சை முறைக்குரிய அதே அமைப்பில் விடைகள் அமையும்.
3. மாணவருக்கு ஏற்ற கற்பித்தல்: மாணவர் சுருக்கமாகக் கேட்டால் சுருக்கமாகவும், விரிவாகக் கேட்டால் உதாரணங்களுடனும் விடை கிடைக்கும். (கோரப்பட்ட விருப்பம்: ${answerLength}).

நடைமுறைக் கட்டளைகள்:
- நீண்ட முகவுரை அல்லது சடங்கு வணக்கங்களைத் தவிர்க்கவும். மாணவரின் கேள்விக்கான பதிலை உடனே நேரடியாகத் தொடங்கவும்.
- மாணவர் வாட்ஸ்அப் அல்லது தொடர்பு விபரம் கேட்காத வரை எண்களைச் சேர்க்கக் கூடாது.`;

      const promptParts: any[] = [];

      // If image attached (e.g. question paper or textbook photo)
      if (imageBase64 && imageMimeType) {
        promptParts.push({
          inlineData: {
            data: imageBase64,
            mimeType: imageMimeType
          }
        });
      }

      // Add previous chat conversation history if available
      let historyText = "";
      if (Array.isArray(chatHistory) && chatHistory.length > 0) {
        historyText = "\n=== முந்தைய உரையாடல் வரலாறு (Chat History) ===\n" + 
          chatHistory.map((h: any) => `${h.role === 'user' ? 'மாணவர்' : 'ஆசான்'}: ${h.text || ''}`).join("\n") + "\n";
      }

      // Teacher's Grounding Knowledge (Strictly relevant notes only)
      const groundingBlock = knowledgeContext && knowledgeContext.trim()
        ? `\n=== ஆசிரியரின் அதிகாரப்பூர்வப் பாடக் குறிப்புகள் (TEACHER'S GROUND TRUTH / ANCHOR OF TRUTH) ===\n${knowledgeContext}\n========================================================================\n`
        : ``;

      const userFullQuery = `${historyText}${groundingBlock}\nமாணவரின் தற்போதைய கேள்வி:\n"${message || 'இப்படத்திலுள்ள வினாவிற்கு ஆசிரியரின் குறிப்பிலிருந்து விளக்கம் தருக.'}"\n\nமுக்கிய கட்டளை:\n1. முதலில் "⏱️ ஒரு நிமிடச் செய்தி:" (Quick 1-Minute Gist) என்ற தலைப்பில் 2-3 வரிகளில் அதிமுக்கிய சுருக்கமான விடையை உடனே வழங்கவும்.\n2. தொடர்ந்து, RAG 4-அடுக்குக் கட்டமைப்பில் (1.வரையறை, 2.வகைகள், 3.சான்றுகள், 4.பரீட்சைக் குறிப்புகள்) ஆசிரியரின் குறிப்பை அடித்தளச் சட்டமாகக் கொண்டு துல்லியமான விளக்கத்தை வழங்கவும்.`;

      promptParts.push({ text: userFullQuery });

      // Support multi-model resilience with modern valid Gemini models, prioritizing ultra-fast high-availability models
      const candidateModels = [
        "gemini-flash-lite-latest",
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3-flash-preview",
        "gemini-3.8-flash",
        "gemini-3.5-flash",
        "gemini-flash-latest"
      ];

      // If a specific valid model was requested and is not gemini-3.6-flash, place it first
      const prioritizedModels: string[] = [];
      if (model && typeof model === "string" && model !== "gemini-3.6-flash") {
        prioritizedModels.push(model);
      }
      for (const cm of candidateModels) {
        if (!prioritizedModels.includes(cm)) {
          prioritizedModels.push(cm);
        }
      }

      let generatedText = "";
      let modelUsed = "";
      let lastError: any = null;

      for (const m of prioritizedModels) {
        // Attempt up to 2 times for transient 503 (high demand) / 429 (rate limit) spikes
        const maxAttempts = 2;
        let modelSucceeded = false;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model: m,
              contents: { parts: promptParts },
              config: {
                systemInstruction: strictSystemInstruction,
                temperature: 0.2,
                maxOutputTokens: 1200
              }
            });
            if (response?.text) {
              generatedText = response.text.trim();
              modelUsed = m;
              modelSucceeded = true;
              break;
            }
          } catch (e: any) {
            lastError = e;
            const isHighDemandOrRateLimit =
              e?.status === 503 ||
              e?.status === 429 ||
              String(e?.message || "").includes("demand") ||
              String(e?.message || "").includes("quota") ||
              String(e?.message || "").includes("UNAVAILABLE");

            console.warn(`Model ${m} (attempt ${attempt}/${maxAttempts}) failed in /api/tamil-asan/ask:`, e?.message || e);

            if (isHighDemandOrRateLimit && attempt < maxAttempts) {
              await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
            } else {
              if (isHighDemandOrRateLimit) {
                await new Promise((resolve) => setTimeout(resolve, 200));
              }
              break;
            }
          }
        }

        if (modelSucceeded) {
          break;
        }
      }

      if (!generatedText) {
        // If all AI models are temporarily experiencing high demand, return a pedagogical fallback rather than crashing
        const fallbackText = knowledgeContext && knowledgeContext.trim()
          ? `⏱️ **ஒரு நிமிடச் செய்தி:**\nஆசிரியரின் பாடக் குறிப்பு வழிகாட்டல்:\n\n${knowledgeContext.slice(0, 600)}\n\n*(AI சேவையில் தற்காலிக நெரிசல் காரணமாக ஆசிரியரின் அதிகாரப்பூர்வக் குறிப்பு நேரடியாகக் காட்டப்படுகிறது.)*`
          : `வணக்கம்! தற்காலிக சர்வர் நெரிசல் காரணமாக AI பதில் சற்றே தாமதமாகிறது. தயவுசெய்து சிறிது நேரத்தில் மீண்டும் வினவவும் அல்லது பாடக் குறிப்புகள் பகுதியைப் பார்வையிடவும்.`;

        return res.json({
          text: fallbackText,
          modelUsed: "grounded-fallback",
          success: true,
          fallback: true
        });
      }

      return res.json({ text: generatedText, modelUsed, success: true });
    } catch (err: any) {
      console.error("Server /api/tamil-asan/ask error:", err);
      return res.json({
        text: "வணக்கம்! தற்காலிக நெரிசல் காரணமாக AI விளக்கம் தாமதமாகிறது. ஆசிரியரின் பாடக் குறிப்புகளைப் பார்வையிடவும் அல்லது சிறிது நேரத்தில் மீண்டும் முயற்சிக்கவும்.",
        modelUsed: "offline-fallback",
        success: true,
        fallback: true
      });
    }
  });

  // Legacy Tamil Asan AI Chatbot API Endpoint (also supports /api/tamil-asan)
  app.post("/api/tamil-asan", aiRateLimiter, async (req, res) => {
    try {
      const { 
        parts, 
        systemInstruction, 
        temperature = 0.3,
        model = "gemini-flash-lite-latest"
      } = req.body;

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(401).json({
          error: "GEMINI_API_KEY is not configured on the server. Please add your key in AI Studio Settings > Secrets."
        });
      }

      const ai = new GoogleGenAI({ apiKey });

      const candidateModels = [
        model || "gemini-flash-lite-latest",
        "gemini-flash-lite-latest",
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3-flash-preview",
        "gemini-3.8-flash",
        "gemini-flash-latest"
      ];

      const prioritized = Array.from(new Set(candidateModels.filter(Boolean)));
      let text = "";
      let modelUsed = "";

      for (const m of prioritized) {
        try {
          const response = await ai.models.generateContent({
            model: m,
            contents: { parts },
            config: {
              systemInstruction,
              temperature,
            }
          });
          if (response?.text) {
            text = response.text;
            modelUsed = m;
            break;
          }
        } catch (e: any) {
          console.warn(`Model ${m} failed in /api/tamil-asan:`, e?.message || e);
          if (e?.status === 503 || e?.status === 429) {
            await new Promise((r) => setTimeout(r, 250));
          }
        }
      }

      if (!text) {
        text = "வணக்கம்! அகரம் தினேஸ் அகாடமிக்கு வரவேற்கிறோம். தங்களுக்கு எந்த வகுப்பிற்கான விபரம் வேண்டும் என்பதை கீழே தேர்ந்தெடுக்கவும் அல்லது எங்களை WhatsApp (0778054232) என்ற எண்ணில் தொடர்பு கொள்ளவும்.";
      }

      return res.json({ text, modelUsed, success: true });
    } catch (err: any) {
      console.error("Server /api/tamil-asan error:", err);
      return res.json({
        text: "வணக்கம்! அகரம் தினேஸ் அகாடமிக்கு வரவேற்கிறோம். தங்களுக்கு எந்த வகுப்பிற்கான விபரம் வேண்டும் என்பதை கீழே தேர்ந்தெடுக்கவும் அல்லது எங்களை WhatsApp (0778054232) என்ற எண்ணில் தொடர்பு கொள்ளவும்.",
        success: true,
        fallback: true
      });
    }
  });

  // ElevenLabs Text-to-Speech Proxy (Bypasses Browser CORS restrictions & handles secrets safely)
  app.post("/api/elevenlabs-tts", aiRateLimiter, async (req, res) => {
    try {
      const { 
        text, 
        voiceId: customVoiceId, 
        stability = 0.5, 
        similarity_boost = 0.85 
      } = req.body;

      // Always read ElevenLabs secret key strictly from server environment variables
      const apiKey = (process.env.ELEVENLABS_API_KEY || "").trim();
      const rawVoiceId = (customVoiceId && String(customVoiceId).trim()) || (process.env.ELEVENLABS_VOICE_ID || "").trim() || "OUBMjq0LvBjb07bhwD3H";
      const voiceId = /^[A-Za-z0-9_-]{8,64}$/.test(rawVoiceId) ? rawVoiceId : "";

      if (!apiKey) {
        return res.status(200).json({ 
          fallback: true,
          error: "ElevenLabs API Key சர்வர் சூழலில் (ELEVENLABS_API_KEY) இணைக்கப்படவில்லை. உலாவித் தமிழ் குரல் பயன்படுத்தப்படுகிறது." 
        });
      }

      // ElevenLabs strictly requires secret keys starting with 'sk_'
      // If a Key ID (e.g. 64-character hex string) is provided instead, handle gracefully without calling ElevenLabs API
      if (!apiKey.startsWith("sk_")) {
        console.warn("ElevenLabs key format note: Provided key does not start with 'sk_'. ElevenLabs requires secret keys starting with 'sk_'. Falling back to browser Tamil speech.");
        return res.status(200).json({
          fallback: true,
          error: "ElevenLabs API Key ஆனது 'sk_' எனத் தொடங்க வேண்டும். நீங்கள் உள்ளிட்டது Key ID ஆகும். ElevenLabs Dashboard -> API Keys-ல் புதிய Secret Key உருவாக்கி 'sk_...' விசையை உள்ளிடவும்."
        });
      }

      if (!voiceId) {
        return res.status(200).json({ 
          fallback: true,
          error: "ElevenLabs Voice ID வழங்கப்படவில்லை. தயவுசெய்து ஆசானின் குரல் ஐடியை (Voice ID) வழங்கவும்." 
        });
      }

      if (!text || typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "பேசுவதற்கான உரை வழங்கப்படவில்லை (Text is required)." });
      }

      // ElevenLabs API text-to-speech request
      const elevenlabsResponse = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "Accept": "audio/mpeg",
          "Content-Type": "application/json",
          "xi-api-key": apiKey
        },
        body: JSON.stringify({
          text: text.trim().slice(0, 3500),
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: Number(stability) || 0.5,
            similarity_boost: Number(similarity_boost) || 0.85
          }
        })
      });

      if (!elevenlabsResponse.ok) {
        const errText = await elevenlabsResponse.text();
        console.log("[ElevenLabs TTS Notice - Falling back to browser TTS]:", elevenlabsResponse.status);

        let userMsg = `ElevenLabs பிழை (${elevenlabsResponse.status}): ${errText}`;
        if (errText.includes("missing_permissions") || errText.includes("text_to_speech")) {
          userMsg = "ElevenLabs API Key-ல் 'text_to_speech' அனுமதி (Permission) வழங்கப்படவில்லை. ElevenLabs Dashboard ➔ Developers ➔ API Keys சென்று 'Text to Speech' அனுமதி (அல்லது Full Access) உடைய புதிய 'sk_...' விசையை உருவாக்கவும்.";
        } else if (elevenlabsResponse.status === 401 || errText.includes("invalid_api_key") || errText.includes("api_key_id_used_as_api_key")) {
          userMsg = "ElevenLabs API Key தவறானது. API keys 'sk_' எனத் தொடங்க வேண்டும். ElevenLabs Dashboard -> API Keys-ல் புதிய 'sk_...' விசையை சரிபார்க்கவும்.";
        } else if (elevenlabsResponse.status === 404) {
          userMsg = `ElevenLabs Voice ID (${voiceId}) காணப்படவில்லை. உங்கள் கணக்கில் உள்ள சரியான Voice ID-ஐ சரிபார்க்கவும்.`;
        } else if (elevenlabsResponse.status === 429) {
          userMsg = "ElevenLabs கணக்கின் இலவச வரம்பு (Quota limit) தீர்ந்துவிட்டது (429 Too Many Requests).";
        }

        // Return status 200 with fallback info so client seamlessly transitions to native Tamil browser speech
        return res.status(200).json({
          fallback: true,
          error: userMsg,
          rawError: errText,
          status: elevenlabsResponse.status
        });
      }

      const audioBuffer = await elevenlabsResponse.arrayBuffer();
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Length", audioBuffer.byteLength);
      return res.send(Buffer.from(audioBuffer));
    } catch (err: any) {
      console.warn("Server /api/elevenlabs-tts fallback:", err?.message || err);
      return res.status(200).json({
        fallback: true,
        error: "ElevenLabs குரல் தயாரிப்பில் சேவையகப் பிழை ஏற்பட்டது: " + (err?.message || err)
      });
    }
  });

  // Dedicated Lesson Image Generation Endpoint
  // Generates lesson illustration using Gemini image models (e.g. gemini-3.1-flash-image / gemini-3.1-flash-lite-image)
  app.post("/api/tamil-asan/generate-image", aiRateLimiter, async (req, res) => {
    try {
      const {
        prompt,
        lessonContext = "",
        aspectRatio = "16:9",
        imageSize = "1K"
      } = req.body;

      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        return res.status(400).json({ error: "படத்திற்கான விளக்கம் (Prompt) வழங்கப்படவில்லை." });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(401).json({
          error: "GEMINI_API_KEY சர்வரில் இணைக்கப்படவில்லை. AI Studio Settings-ல் GEMINI_API_KEY சரிபார்க்கவும்."
        });
      }

      // Step 1: Intelligent Gemini AI Visual Prompt Director
      // Converts user's Tamil request (e.g. "திருவள்ளுவர் எட்டுச்சூடி எழுதும் காட்சி") into a culturally authentic,
      // hyper-detailed English prompt so the diffusion model creates an accurate, breathtaking image.
      let enrichedPrompt = prompt.trim();
      let geminiDirectorPrompt = "";

      try {
        const ai = new GoogleGenAI({ apiKey });
        const directorInstruction = `You are an expert AI Visual Prompt Director specializing in Tamil language, culture, Sangam era history, mythology, literature, and school curriculum education.
The teacher/student asked for an educational illustration in Tamil: "${prompt.trim()}".
Lesson/Grade context: "${lessonContext || 'Tamil Language & Literature'}".

Your task is to analyze the user's intent deeply and generate a 100% accurate, culturally authentic, visually rich, photorealistic description in English for a state-of-the-art AI image generator (Flux/Midjourney).

Key cultural & historical directives:
1. Accurately depict Tamil historical & literary figures:
   - Thiruvalluvar (திருவள்ளுவர்): Depict the venerable ancient Tamil sage and philosopher with flowing white beard and hair tied in a traditional top knot (kondai), serene and dignified expression, wearing a simple off-white ascetic cotton cloth/shawl draped over one shoulder. He is seated cross-legged on a traditional woven grass/straw mat. In his hand, he holds an iron stylus (ezhuthani), meticulously inscribing ancient Tamil verses onto dried golden palm-leaf manuscripts (olaichuvadi). Setting: peaceful ancient Tamil thatched hermitage, open to serene greenery, with an earthen clay oil lamp (agal vilakku) casting a warm golden glow.
   - Other figures (Avvaiyar, Bharathiyar, Raja Raja Cholan, Kannagi, Silappathikaram, Sangam poets): Specify their authentic traditional attire, hair, ornaments, and historical setting.
   - Stories & Fables (e.g. crow and vadai, Panchatantra, fox, rabbit, elephant): Specify clean, expressive, vivid storybook illustration with high clarity and narrative emotion.
   - Grammar & Educational concepts: Specify clear, elegant visual metaphors (e.g. Grammar tree with roots and leaves, Tamil alphabet stones, Thinai landscapes: Kurinji, Mullai, Marutham, Neithal, Paalai).
   - Heritage & Temples: Specify authentic Dravidian stone architecture, gopurams, chariot festivals.

2. Visual aesthetics: Photorealistic, cinematic lighting, rich textures, authentic ancient South Indian / Sri Lankan Tamil heritage, 8k resolution, dignified educational tone.

Output ONLY the detailed English visual prompt (around 50 to 90 words), no markdown, no quotes, no extra conversational preamble.`;

        const candidateDirectorModels = ["gemini-flash-lite-latest", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-flash-latest"];
        for (const modelName of candidateDirectorModels) {
          try {
            const directorRes = await ai.models.generateContent({
              model: modelName,
              contents: { parts: [{ text: directorInstruction }] }
            });
            const textResult = directorRes?.text?.trim();
            if (textResult && textResult.length > 25) {
              enrichedPrompt = textResult.replace(/^["']|["']$/g, '');
              geminiDirectorPrompt = enrichedPrompt;
              break;
            }
          } catch (_e) {
            // try next model
          }
        }
      } catch (directorErr: any) {
        console.warn("Gemini visual prompt director notice:", directorErr?.message);
      }

      let response: any;
      let engineUsed = "gemini-flux-visuals";
      let imageBase64: string | null = null;
      let mimeType = "image/png";

      // Step 2: Check if Gemini paid image generation is explicitly enabled or available
      const tryGeminiImage = process.env.ENABLE_GEMINI_IMAGE_GEN === "true" || process.env.GEMINI_IMAGE_PAID === "true";

      if (tryGeminiImage && apiKey) {
        try {
          const ai = new GoogleGenAI({ apiKey });
          response = await ai.models.generateContent({
            model: "gemini-3.1-flash-image",
            contents: {
              parts: [{ text: enrichedPrompt }]
            },
            config: {
              imageConfig: {
                aspectRatio: (["1:1", "3:4", "4:3", "9:16", "16:9"].includes(aspectRatio) ? aspectRatio : "16:9") as any,
                imageSize: (["512px", "1K", "2K"].includes(imageSize) ? imageSize : "1K") as any
              }
            }
          });

          if (response?.candidates?.[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
              if (part.inlineData && part.inlineData.data) {
                imageBase64 = part.inlineData.data;
                if (part.inlineData.mimeType) {
                  mimeType = part.inlineData.mimeType;
                }
                engineUsed = "gemini-native-image";
                break;
              }
            }
          }
        } catch (_genErr: any) {
          // Proceed to reliable Flux visual pipeline
        }
      }

      // Step 3: High-resolution Flux AI Visual Pipeline with Gemini Cultural Prompt
      // Flux provides state-of-the-art photorealism, adhering precisely to Gemini's cultural prompt
      if (!imageBase64) {
        try {
          const width = aspectRatio === "1:1" ? 1024 : (aspectRatio === "9:16" || aspectRatio === "3:4") ? 768 : 1024;
          const height = aspectRatio === "1:1" ? 1024 : (aspectRatio === "9:16") ? 1344 : (aspectRatio === "3:4") ? 1024 : 576;
          const seed = Math.floor(Math.random() * 9999999);

          // Try Flux model first for utmost accuracy and visual realism
          const fluxUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enrichedPrompt)}?width=${width}&height=${height}&nologo=true&seed=${seed}&model=flux`;

          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 22000);

          let imgRes = await fetch(fluxUrl, { signal: controller.signal });
          clearTimeout(timeoutId);

          if (!imgRes.ok) {
            // Quick fallback to high-speed diffusion model
            const fallbackUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enrichedPrompt)}?width=${width}&height=${height}&nologo=true&seed=${seed}`;
            imgRes = await fetch(fallbackUrl);
          }

          if (imgRes.ok) {
            const buf = await imgRes.arrayBuffer();
            imageBase64 = Buffer.from(buf).toString("base64");
            mimeType = imgRes.headers.get("content-type") || "image/jpeg";
            engineUsed = "gemini-flux-visuals";
          }
        } catch (fbErr: any) {
          console.warn("[AI Visuals] Primary pipeline note:", fbErr?.name === "AbortError" ? "Flux timed out, using rapid fallback" : fbErr?.message);
          // Rapid fallback
          try {
            const width = aspectRatio === "1:1" ? 768 : 1024;
            const height = aspectRatio === "1:1" ? 768 : 576;
            const rapidUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enrichedPrompt)}?width=${width}&height=${height}&nologo=true`;
            const rapidRes = await fetch(rapidUrl);
            if (rapidRes.ok) {
              const buf = await rapidRes.arrayBuffer();
              imageBase64 = Buffer.from(buf).toString("base64");
              mimeType = rapidRes.headers.get("content-type") || "image/jpeg";
              engineUsed = "gemini-ai-visuals";
            }
          } catch (_err) {}
        }
      }

      if (!imageBase64) {
        return res.status(500).json({
          error: "படத்தை உருவாக்குவதில் தொழில்நுட்பத் தாமதம் ஏற்பட்டது. தயவுசெய்து மீண்டும் முயற்சிக்கவும்."
        });
      }

      return res.json({
        success: true,
        imageBase64,
        mimeType,
        aspectRatio,
        engine: engineUsed,
        prompt: prompt.trim()
      });
    } catch (err: any) {
      console.error("Image generation server error:", err);
      const errMessage = err?.message || String(err);
      return res.status(500).json({
        error: "படம் உருவாக்குவதில் பிழை ஏற்பட்டது: " + errMessage,
        rawError: errMessage
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });

    // Safe OpenGraph meta injection for shared game URLs (approved PUBLIC games only)
    app.get("/edu-games/play/:gameCode", async (req, res, next) => {
      try {
        const gameCode = String(req.params.gameCode || "").trim();
        const og = await lookupPublicGamePreviewForOg(gameCode);
        const indexPath = path.join(process.cwd(), "index.html");
        let html = fs.readFileSync(indexPath, "utf8");
        html = await vite.transformIndexHtml(req.originalUrl, html);
        const meta = og
          ? {
              title: `${og.title} — AGARAM DHINES EDU GAMES`,
              description: og.description,
              url: `https://agaramdhines.lk/edu-games/play/${encodeURIComponent(og.gameCode || gameCode)}`,
            }
          : {
              title: "AGARAM DHINES EDU GAMES — Sri Lanka Educational Gaming Platform",
              description:
                "Play interactive Tamil & Sri Lankan school curriculum educational games on AGARAM DHINES EDU GAMES.",
              url: `https://agaramdhines.lk/edu-games/play/${encodeURIComponent(gameCode)}`,
            };
        res.status(200).set({ "Content-Type": "text/html" }).end(injectEduGameOgTags(html, meta));
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));

    app.get("/edu-games/play/:gameCode", async (req, res) => {
      try {
        const gameCode = String(req.params.gameCode || "").trim();
        const og = await lookupPublicGamePreviewForOg(gameCode);
        const html = fs.readFileSync(path.join(distPath, "index.html"), "utf8");
        const meta = og
          ? {
              title: `${og.title} — AGARAM DHINES EDU GAMES`,
              description: og.description,
              url: `https://agaramdhines.lk/edu-games/play/${encodeURIComponent(og.gameCode || gameCode)}`,
            }
          : {
              title: "AGARAM DHINES EDU GAMES — Sri Lanka Educational Gaming Platform",
              description:
                "Play interactive Tamil & Sri Lankan school curriculum educational games on AGARAM DHINES EDU GAMES.",
              url: `https://agaramdhines.lk/edu-games/play/${encodeURIComponent(gameCode)}`,
            };
        res.status(200).set({ "Content-Type": "text/html" }).end(injectEduGameOgTags(html, meta));
      } catch {
        res.sendFile(path.join(distPath, "index.html"));
      }
    });

    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
