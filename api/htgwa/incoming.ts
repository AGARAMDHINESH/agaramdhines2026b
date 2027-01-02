import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

interface WaRule {
  id: string;
  title?: string;
  triggerKeywords?: string[];
  isWelcomeMenu?: boolean;
  isActive?: boolean;
  order?: number;
  messageText?: string;
}

const FIRESTORE_PROJECT_ID = (
  process.env.FIREBASE_PROJECT_ID || "agaram-dhines-online-academy"
)
  .trim()
  .replace(/[^a-z0-9-]/gi, "");

const BUILTIN_ACADEMY_RULES: WaRule[] = [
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
    triggerKeywords: [
      "class time",
      "timing",
      "schedule",
      "timetable",
      "time",
      "zoom",
      "வகுப்பு நேரம்",
      "நேரம்",
      "அட்டவணை",
    ],
    messageText:
      "🕒 AGARAM DHINES ONLINE ACADEMY — வகுப்பு நேர அட்டவணை\n\nநேரலை தமிழ் Zoom வகுப்புகள் மாலை நேரங்களில் நடைபெறும். உங்கள் தரத்தை (எ.கா. 6, 7, 8, 9, 10, 11, 12) அனுப்பினால் அந்தத் தரத்தின் வகுப்பு விபரங்களைத் தருகிறோம். LMS: https://app-agaramdhines-lk.vercel.app/",
  },
  {
    id: "joining_classes",
    title: "வகுப்பில் சேர (Joining Classes)",
    isActive: true,
    order: 3,
    triggerKeywords: [
      "join",
      "register",
      "admission",
      "enroll",
      "how to join",
      "சேர",
      "சேர்க்கை",
      "இணைய",
      "பதிவு",
    ],
    messageText:
      "📝 வகுப்பில் இணைவது மிகவும் எளிது!\n1. மாணவரின் பெயர் மற்றும் தரம் (Grade 6–13) அனுப்பவும்.\n2. மாதாந்த கட்டணத்தை வங்கிப் பரிமாற்றம் செய்து ரசீதை அனுப்பவும் (fees என அனுப்பினால் விபரம் வரும்).\n3. நிர்வாகம் சரிபார்த்ததும் Zoom & LMS அணுகல் வழங்கப்படும்.\n\nதொடர்புக்கு: 0778054232",
  },
  {
    id: "new_student_enquiry",
    title: "புதிய மாணவர் விபரம்",
    isActive: true,
    order: 4,
    triggerKeywords: [
      "new student",
      "enquiry",
      "inquiry",
      "new",
      "trial",
      "demo",
      "புதிய மாணவர்",
      "புதிய",
      "விசாரணை",
    ],
    messageText:
      "🌟 புதிய மாணவர்களுக்கு நல்வரவு! தயவுசெய்து மாணவரின்:\n1. முழுப் பெயர்\n2. தரம் (Grade 6–13)\n3. மாவட்டம் / பாடசாலை\nஆகியவற்றை இங்கே அனுப்பவும். எமது நிர்வாகம் விரைவில் உங்களைத் தொடர்பு கொள்ளும். உதவிக்கு: 0778054232",
  },
  {
    id: "absence_notice",
    title: "விடுமுறை / வர இயலாமை",
    isActive: true,
    order: 5,
    triggerKeywords: [
      "absent",
      "absence",
      "leave",
      "sick",
      "cannot attend",
      "miss",
      "வரவில்லை",
      "வர இயலாது",
      "விடுமுறை",
      "லீவு",
      "சுகவீனம்",
    ],
    messageText:
      "📋 வகுப்பிற்கு வர இயலாமை தகவல் பெறப்பட்டது. மாணவரின் பெயர் மற்றும் தரத்தை அனுப்பி வையுங்கள்; ஆசிரியர் கவனித்துக் கொள்வார். பதிவு செய்யப்பட்ட வகுப்பு வீடியோ & குறிப்புகள் LMS-இல் கிடைக்கும்: https://app-agaramdhines-lk.vercel.app/",
  },
  {
    id: "talk_to_teacher",
    title: "ஆசிரியருடன் பேச",
    isActive: true,
    order: 6,
    triggerKeywords: [
      "teacher",
      "sir",
      "dhines",
      "talk",
      "call",
      "speak",
      "contact",
      "help",
      "admin",
      "ஆசிரியர்",
      "சார்",
      "பேச",
      "தொடர்பு",
      "உதவி",
    ],
    messageText:
      "📞 ஆசிரியர் / நிர்வாகத் தொடர்பு:\n• இயக்குனர்: D. Dhineskumar\n• WhatsApp / அழைப்பு: 0778054232\n• இணையதளம்: https://www.agaramdhines.lk\n\nஉங்கள் கேள்வியை இங்கே எழுதி வையுங்கள்; ஆசிரியர் விரைவில் உங்களுக்குப் பதிலளிப்பார்.",
  },
  {
    id: "payment_methods",
    title: "கட்டண விபரம் (Fees)",
    isActive: true,
    order: 7,
    triggerKeywords: ["payment", "pay", "fee", "fees", "bank", "account", "கட்டணம்", "பணம்", "வங்கி"],
    messageText:
      "💳 கட்டணம் செலுத்தும் முறைகள்: Admin Panel → வாட்ஸ்அப் ஆட்டோமேஷன் → Auto-Reply & Voice → Payment Method பகுதியில் உங்கள் வங்கி விபரங்களைச் சேர்த்து Cloud-இல் சேமிக்கவும். உதவிக்கு: 0778054232",
  },
  {
    id: "grade_6",
    title: "தரம் 6 (Grade 6)",
    isActive: true,
    order: 10,
    triggerKeywords: ["6", "grade 6", "g6", "தரம் 6", "ஆறாம் தரம்"],
    messageText:
      "📚 தரம் 6 (Grade 6) — நேரலை தமிழ் Zoom வகுப்பு!\nஇலக்கணம், கட்டுரை, PDF குறிப்புகள் & பதிவு வீடியோக்கள். கட்டண விபரங்களுக்கு 'fees' எனவும், வகுப்பில் சேர 'join' எனவும் அனுப்பவும்.",
  },
  {
    id: "grade_7",
    title: "தரம் 7 (Grade 7)",
    isActive: true,
    order: 11,
    triggerKeywords: ["7", "grade 7", "g7", "தரம் 7", "ஏழாம் தரம்"],
    messageText:
      "📚 தரம் 7 (Grade 7) — நேரலை தமிழ் Zoom வகுப்பு!\nகட்டண விபரங்களுக்கு 'fees' எனவும், வகுப்பில் சேர 'join' எனவும் அனுப்பவும்.",
  },
  {
    id: "grade_8",
    title: "தரம் 8 (Grade 8)",
    isActive: true,
    order: 12,
    triggerKeywords: ["8", "grade 8", "g8", "தரம் 8", "எட்டாம் தரம்"],
    messageText:
      "📚 தரம் 8 (Grade 8) — நேரலை தமிழ் Zoom வகுப்பு!\nகட்டண விபரங்களுக்கு 'fees' எனவும், வகுப்பில் சேர 'join' எனவும் அனுப்பவும்.",
  },
  {
    id: "grade_9",
    title: "தரம் 9 (Grade 9)",
    isActive: true,
    order: 13,
    triggerKeywords: ["9", "grade 9", "g9", "தரம் 9", "ஒன்பதாம் தரம்"],
    messageText:
      "📚 தரம் 9 (Grade 9) — நேரலை தமிழ் Zoom வகுப்பு!\nகட்டண விபரங்களுக்கு 'fees' எனவும், வகுப்பில் சேர 'join' எனவும் அனுப்பவும்.",
  },
  {
    id: "grade_10",
    title: "தரம் 10 (Grade 10 / O/L)",
    isActive: true,
    order: 14,
    triggerKeywords: ["10", "grade 10", "g10", "தரம் 10"],
    messageText:
      "🎓 தரம் 10 (O/L) — நேரலை தமிழ் Zoom வகுப்பு!\nகடந்த கால வினாத்தாள்கள் & PDF குறிப்புகள். கட்டணத்திற்கு 'fees', சேர 'join' என அனுப்பவும்.",
  },
  {
    id: "grade_11",
    title: "தரம் 11 (Grade 11 / O/L)",
    isActive: true,
    order: 15,
    triggerKeywords: ["11", "grade 11", "g11", "தரம் 11", "ol", "o/l"],
    messageText:
      "🏆 தரம் 11 (O/L இறுதி ஆண்டு) — நேரலை தமிழ் Zoom வகுப்பு!\nModel Paper & Past Paper சிறப்பு விவாதம். கட்டணத்திற்கு 'fees', சேர 'join' என அனுப்பவும்.",
  },
  {
    id: "grade_12_13",
    title: "தரம் 12 & 13 (A/L)",
    isActive: true,
    order: 16,
    triggerKeywords: ["12", "13", "grade 12", "grade 13", "al", "a/l", "உயர்தரம்", "தரம் 12", "தரம் 13"],
    messageText:
      "🌟 தரம் 12 & 13 (A/L தமிழ்) — நேரலை Zoom வகுப்பு!\nஇலக்கியம், இலக்கணம் & திறனாய்வு. கட்டணத்திற்கு 'fees', சேர 'join' என அனுப்பவும்.",
  },
];

let cachedRules: WaRule[] | null = null;
let cachedAt = 0;

const sendJson = (res: ServerResponse, status: number, payload: unknown) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
};

const timingSafeEqualText = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const readBodySafe = (req: IncomingMessage): Promise<Record<string, string>> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 50_000) {
        req.destroy();
        resolve({});
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      const contentType = String(req.headers["content-type"] || "").toLowerCase();
      if (contentType.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams(raw);
        const out: Record<string, string> = {};
        params.forEach((v, k) => {
          out[k] = v;
        });
        return resolve(out);
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const out: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === "string" || typeof v === "number") {
              out[k] = String(v);
            }
          }
          return resolve(out);
        }
      } catch {}
      resolve({});
    });
    req.on("error", () => resolve({}));
  });

function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== "object") return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    const items = val.arrayValue?.values;
    return Array.isArray(items) ? items.map(decodeFirestoreValue) : [];
  }
  if ("mapValue" in val) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchAutoReplyRules(): Promise<WaRule[]> {
  if (cachedRules && Date.now() - cachedAt < 30_000) {
    return cachedRules;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/singletons/whatsapp_auto_replies`;
    const resp = await fetch(url, { signal: controller.signal });
    if (resp.ok) {
      const json: any = await resp.json();
      const rawRules = decodeFirestoreValue(json?.fields?.rules);
      if (Array.isArray(rawRules) && rawRules.length > 0) {
        const merged = [...rawRules];
        const existingIds = new Set(merged.map((r: any) => String(r?.id || "")));
        for (const fallback of BUILTIN_ACADEMY_RULES) {
          if (!existingIds.has(fallback.id)) merged.push(fallback);
        }
        cachedRules = merged;
        cachedAt = Date.now();
        return merged;
      }
    }
  } catch {
    // Use built-in academy rules fallback
  } finally {
    clearTimeout(timer);
  }
  return cachedRules || BUILTIN_ACADEMY_RULES;
}

function matchAcademyRule(rules: WaRule[], text: string): WaRule | null {
  const active = rules
    .filter((r) => r && r.isActive !== false)
    .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
  const q = text.trim().toLowerCase();
  if (!q) return active.find((r) => r.isWelcomeMenu) || BUILTIN_ACADEMY_RULES[0];

  // Exact ID or keyword match first (so "6" matches grade 6, not "16")
  const exact = active.find(
    (r) =>
      String(r.id || "").toLowerCase() === q ||
      (r.triggerKeywords || []).some((k) => String(k).trim().toLowerCase() === q)
  );
  if (exact) return exact;

  // Substring match for longer keywords (len >= 3)
  const partial = active.find((r) =>
    (r.triggerKeywords || []).some((k) => {
      const kw = String(k).trim().toLowerCase();
      return kw.length >= 3 && q.includes(kw);
    })
  );
  if (partial) return partial;

  return active.find((r) => r.isWelcomeMenu) || BUILTIN_ACADEMY_RULES[0];
}

function sanitizeNumber(raw: string): string {
  const digits = String(raw || "").replace(/[^\d]/g, "").slice(0, 18);
  if (digits.length === 10 && digits.startsWith("07")) return `94${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith("7")) return `94${digits}`;
  return digits || "unknown";
}

async function saveInboxMessage(entry: {
  id: string;
  number: string;
  name: string;
  message: string;
  answer: string;
  reply: string;
  matchedRuleId: string;
  matchedRuleTitle: string;
  receivedAt: string;
  timestampMs: number;
}): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT_ID}/databases/(default)/documents/whatsapp_inbox/${encodeURIComponent(entry.id)}`;
    await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          id: { stringValue: entry.id },
          number: { stringValue: entry.number },
          name: { stringValue: entry.name },
          message: { stringValue: entry.message },
          answer: { stringValue: entry.answer },
          reply: { stringValue: entry.reply },
          matchedRuleId: { stringValue: entry.matchedRuleId },
          matchedRuleTitle: { stringValue: entry.matchedRuleTitle },
          receivedAt: { stringValue: entry.receivedAt },
          timestampMs: { integerValue: String(entry.timestampMs) },
        },
      }),
      signal: controller.signal,
    });
  } catch {
    // Non-fatal: still return reply JSON to HTGWA flow
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET" && req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const configuredSecret = (process.env.HTGWA_FLOW_SECRET || "").trim();
  if (!configuredSecret) {
    return sendJson(res, 503, { error: "HTGWA_FLOW_SECRET is not configured" });
  }

  const url = new URL(req.url || "/", "https://localhost");
  const body = req.method === "POST" ? await readBodySafe(req) : {};

  const providedSecret = String(
    url.searchParams.get("secret") ||
      req.headers["x-htgwa-secret"] ||
      body.secret ||
      ""
  ).trim();

  if (!providedSecret || !timingSafeEqualText(providedSecret, configuredSecret)) {
    return sendJson(res, 401, { error: "Unauthorized" });
  }

  const number = sanitizeNumber(
    url.searchParams.get("number") || body.number || body.phone || ""
  );
  const name = String(url.searchParams.get("name") || body.name || "பெற்றோர்")
    .trim()
    .slice(0, 100);
  const rawMessage = String(
    url.searchParams.get("message") || body.message || ""
  )
    .trim()
    .slice(0, 1000);
  const rawAnswer = String(
    url.searchParams.get("answer") || body.answer || ""
  )
    .trim()
    .slice(0, 1000);

  // If the flow asked a question, prefer `answer` when present
  const effectiveInput = rawAnswer || rawMessage;

  const rules = await fetchAutoReplyRules();
  const matched = matchAcademyRule(rules, effectiveInput);
  const replyText = String(
    matched?.messageText || BUILTIN_ACADEMY_RULES[0].messageText
  ).trim();

  const now = new Date();
  const id = `in_${now.getTime()}_${crypto.randomBytes(4).toString("hex")}`;

  await saveInboxMessage({
    id,
    number,
    name: name || "பெற்றோர்",
    message: rawMessage || rawAnswer,
    answer: rawAnswer,
    reply: replyText,
    matchedRuleId: matched?.id || "welcome_menu",
    matchedRuleTitle: matched?.title || "வரவேற்பு Menu",
    receivedAt: now.toISOString(),
    timestampMs: now.getTime(),
  });

  return sendJson(res, 200, {
    reply: replyText,
    action: "reply",
  });
}
