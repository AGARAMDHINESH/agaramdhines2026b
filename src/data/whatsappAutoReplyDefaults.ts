import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, isFirebaseConfigured } from "../lib/firebase";
import { WaAutoReplyRule } from "../types/whatsappAutomation";

export const ACADEMY_GREETING_VOICE_URL =
  "https://app-agaramdhines-lk.vercel.app/assets/agaram-greeting.mp3";

export const AUTO_REPLIES_STORAGE_KEY = "agaram_wa_auto_replies_v1";

const nowIso = () => new Date().toISOString();

export const DEFAULT_AUTO_REPLY_RULES: WaAutoReplyRule[] = [
  {
    id: "welcome_menu",
    title: "வரவேற்பு Menu (தரம் தேர்வு)",
    badge: "MENU",
    category: "menu",
    triggerKeywords: ["hi", "hello", "hey", "start", "menu", "வணக்கம்", "மெனு", "ஹலோ"],
    isWelcomeMenu: true,
    isActive: true,
    order: 1,
    messageText:
      "வணக்கம்! AGARAM DHINES ONLINE ACADEMY-க்கு அன்புடன் வரவேற்கிறோம் 🙏\n\nஉங்கள் தரத்தைத் தேர்வு செய்து எண்ணை (அல்லது தரம் பெயரை) அனுப்பவும்:\n\n6️⃣ தரம் 6 — `6` அல்லது `Grade 6`\n7️⃣ தரம் 7 — `7` அல்லது `Grade 7`\n8️⃣ தரம் 8 — `8` அல்லது `Grade 8`\n9️⃣ தரம் 9 — `9` அல்லது `Grade 9`\n🔟 தரம் 10 — `10` அல்லது `Grade 10`\n1️⃣1️⃣ தரம் 11 — `11` அல்லது `Grade 11`\n1️⃣2️⃣ தரம் 12/13 (A/L) — `12` அல்லது `AL`\n\n💳 கட்டணம் செலுத்தும் முறைகள் — `payment` அல்லது `கட்டணம்`\n📞 நேரடித் தொடர்பு — `contact`",
    voiceUrl: ACADEMY_GREETING_VOICE_URL,
    voiceLabel: "அகரம் வணக்கம் குரல்",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_g6", label: "Grade 6", targetRuleId: "grade_6" },
      { id: "btn_g10", label: "Grade 10", targetRuleId: "grade_10" },
      { id: "btn_pay", label: "Payment Method", targetRuleId: "payment_methods" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "grade_6",
    title: "தரம் 6 (Grade 6) தமிழ் வகுப்பு",
    badge: "G6",
    category: "grade",
    triggerKeywords: ["6", "grade 6", "g6", "தரம் 6", "ஆறாம் தரம்", "six"],
    isActive: true,
    order: 2,
    messageText:
      "📚 *தரம் 6 (Grade 6) — நேரலை தமிழ் Zoom வகுப்பு*\n\n✅ அடிப்படை இலக்கணம், கட்டுரை, வாசிப்பு & பயிற்சிகள்\n✅ PDF குறிப்புகள் & பதிவு வீடியோக்கள் (YouTube / LMS)\n✅ தனிப்பட்ட கவனம் & மாதாந்தப் பரீட்சைகள்\n\n👉 வகுப்பு நேரம் மற்றும் மாதாந்த கட்டண விபரங்களை நீங்கள் இங்கே திருத்திச் சேமிக்கலாம்.\n\nகட்டணம் செலுத்தும் முறையை அறிய *Payment Method* button-ஐ அழுத்தவும்.",
    voiceUrl: ACADEMY_GREETING_VOICE_URL,
    voiceLabel: "Grade 6 விளக்கக் குரல் (மாற்றலாம்)",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_g6_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_g6_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
      { id: "btn_g6_contact", label: "தொடர்புக்கு", targetRuleId: "contact_admin" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "grade_7",
    title: "தரம் 7 (Grade 7) தமிழ் வகுப்பு",
    badge: "G7",
    category: "grade",
    triggerKeywords: ["7", "grade 7", "g7", "தரம் 7", "ஏழாம் தரம்", "seven"],
    isActive: true,
    order: 3,
    messageText:
      "📚 *தரம் 7 (Grade 7) — நேரலை தமிழ் Zoom வகுப்பு*\n\n✅ பாடநூல் முழு விளக்கம், இலக்கணம் & எழுத்துப் பயிற்சிகள்\n✅ PDF குறிப்புகள் & பதிவு வீடியோக்கள்\n\n👉 வகுப்பு நேரம் மற்றும் கட்டண விபரத்தை இங்கே சேர்க்கவும்.",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_g7_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_g7_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "grade_8",
    title: "தரம் 8 (Grade 8) தமிழ் வகுப்பு",
    badge: "G8",
    category: "grade",
    triggerKeywords: ["8", "grade 8", "g8", "தரம் 8", "எட்டாம் தரம்", "eight"],
    isActive: true,
    order: 4,
    messageText:
      "📚 *தரம் 8 (Grade 8) — நேரலை தமிழ் Zoom வகுப்பு*\n\n✅ மொழித்திறன், இலக்கணம் & மாதாந்தப் பரீட்சைகள்\n✅ PDF குறிப்புகள் & LMS அணுகல்\n\n👉 வகுப்பு நேரம் மற்றும் கட்டண விபரத்தை இங்கே சேர்க்கவும்.",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_g8_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_g8_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "grade_9",
    title: "தரம் 9 (Grade 9) தமிழ் வகுப்பு",
    badge: "G9",
    category: "grade",
    triggerKeywords: ["9", "grade 9", "g9", "தரம் 9", "ஒன்பதாம் தரம்", "nine"],
    isActive: true,
    order: 5,
    messageText:
      "📚 *தரம் 9 (Grade 9) — நேரலை தமிழ் Zoom வகுப்பு*\n\n✅ O/L அடித்தளம், ஆழமான இலக்கணப் பயிற்சி & வினாத்தாள் பயிற்சி\n\n👉 வகுப்பு நேரம் மற்றும் கட்டண விபரத்தை இங்கே சேர்க்கவும்.",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_g9_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_g9_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "grade_10",
    title: "தரம் 10 (O/L) தமிழ் வகுப்பு",
    badge: "G10",
    category: "grade",
    triggerKeywords: ["10", "grade 10", "g10", "தரம் 10", "பத்தாம் தரம்", "ten"],
    isActive: true,
    order: 6,
    messageText:
      "🎓 *தரம் 10 (க.பொ.த சாதாரண தரம்) — தமிழ் Zoom வகுப்பு*\n\n✅ முழுமையான O/L பாடத்திட்டம் + கடந்த கால வினாத்தாள்கள்\n✅ PDF குறிப்புகள், பதிவு வீடியோக்கள் & AI தமிழ் ஆசான் உதவி\n\n👉 வகுப்பு நேரம் மற்றும் கட்டண விபரத்தை இங்கே சேர்க்கவும்.",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_g10_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_g10_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "grade_11",
    title: "தரம் 11 (O/L) இறுதி ஆண்டு",
    badge: "G11",
    category: "grade",
    triggerKeywords: ["11", "grade 11", "g11", "தரம் 11", "eleven", "ol", "o/l"],
    isActive: true,
    order: 7,
    messageText:
      "🏆 *தரம் 11 (O/L இறுதி ஆண்டு) — தமிழ் Zoom வகுப்பு*\n\n✅ Model Paper & Past Paper சிறப்பு விவாதம்\n✅ கட்டுரை, சுருக்கம் & இலக்கணத்தில் A சித்தி வழிகாட்டல்\n\n👉 வகுப்பு நேரம் மற்றும் கட்டண விபரத்தை இங்கே சேர்க்கவும்.",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_g11_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_g11_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "grade_12_13",
    title: "தரம் 12 & 13 (A/L தமிழ்)",
    badge: "A/L",
    category: "grade",
    triggerKeywords: ["12", "13", "grade 12", "grade 13", "al", "a/l", "உயர்தரம்", "தரம் 12", "தரம் 13"],
    isActive: true,
    order: 8,
    messageText:
      "🌟 *தரம் 12 & 13 (க.பொ.த உயர்தரம்) — தமிழ் Zoom வகுப்பு*\n\n✅ இலக்கியம், இலக்கணம், திறனாய்வு & கடந்த கால வினாத்தாள் ஆய்வு\n\n👉 வகுப்பு நேரம் மற்றும் கட்டண விபரத்தை இங்கே சேர்க்கவும்.",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_al_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_al_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "payment_methods",
    title: "கட்டணம் செலுத்தும் முறைகள் (Payment)",
    badge: "PAY",
    category: "payment",
    triggerKeywords: ["payment", "pay", "fee", "fees", "bank", "account", "கட்டணம்", "பணம்", "வங்கி"],
    isActive: true,
    order: 9,
    messageText:
      "💳 *AGARAM DHINES ONLINE ACADEMY — கட்டணம் செலுத்தும் முறைகள்*\n\n🏦 *வங்கி பரிமாற்றம் (Bank Transfer):*\n• வங்கி பெயர்: [இங்கே சேர்க்கவும்]\n• கணக்கு பெயர்: [இங்கே சேர்க்கவும்]\n• கணக்கு எண்: [இங்கே சேர்க்கவும்]\n• கிளை: [இங்கே சேர்க்கவும்]\n\n✅ பணம் செலுத்திய பிறகு:\n1. Bank Slip / Screenshot-ஐ இந்த எண்ணிற்கு அனுப்பவும்.\n2. மாணவரின் **பெயர் மற்றும் தரம்** எழுதி அனுப்பவும்.\n\nநன்றி! 🙏",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_pay_menu", label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" },
      { id: "btn_pay_contact", label: "தொடர்புக்கு", targetRuleId: "contact_admin" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "contact_admin",
    title: "நேரடித் தொடர்பு & உதவியாளர்",
    badge: "HELP",
    category: "general",
    triggerKeywords: ["contact", "help", "call", "number", "admin", "தொடர்பு", "உதவி"],
    isActive: true,
    order: 10,
    messageText:
      "📞 *AGARAM DHINES ONLINE ACADEMY — தொடர்பு விபரங்கள்*\n\n• இயக்குனர்: D. Dhineskumar\n• WhatsApp / அழைப்பு: 0778054232\n• இணையதளம்: https://www.agaramdhines.lk\n• LMS Portal: https://app-agaramdhines-lk.vercel.app/\n\nஎந்த சந்தேகத்திற்கும் எங்களுக்குச் செய்தி அனுப்பலாம்!",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [{ id: "btn_help_menu", label: "முதன்மை Menu", targetRuleId: "welcome_menu" }],
    updatedAt: nowIso(),
  },
  {
    id: "class_times",
    title: "வகுப்பு நேரம் (Class Times)",
    badge: "TIME",
    category: "general",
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
    isActive: true,
    order: 11,
    messageText:
      "🕒 *AGARAM DHINES ONLINE ACADEMY — வகுப்பு நேர அட்டவணை*\n\nநேரலை தமிழ் Zoom வகுப்புகள் மாலை நேரங்களில் நடைபெறும். உங்கள் தரத்தை (6–12) அனுப்பினால் அந்தத் தரத்தின் வகுப்பு விபரங்களைத் தருகிறோம்.\n\nLMS: https://app-agaramdhines-lk.vercel.app/",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_time_menu", label: "தரம் தேர்வு", targetRuleId: "welcome_menu" },
      { id: "btn_time_join", label: "வகுப்பில் சேர", targetRuleId: "joining_classes" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "joining_classes",
    title: "வகுப்பில் சேர (Joining Classes)",
    badge: "JOIN",
    category: "general",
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
    isActive: true,
    order: 12,
    messageText:
      "📝 *வகுப்பில் இணைவது மிகவும் எளிது!*\n\n1. மாணவரின் பெயர் மற்றும் தரம் (Grade 6–13) அனுப்பவும்.\n2. மாதாந்த கட்டணத்தை வங்கிப் பரிமாற்றம் செய்து ரசீதை அனுப்பவும் (`fees` என அனுப்பினால் வங்கி விபரம் வரும்).\n3. நிர்வாகம் சரிபார்த்ததும் Zoom & LMS அணுகல் வழங்கப்படும்.\n\nதொடர்புக்கு: 0778054232",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_join_pay", label: "Payment Method", targetRuleId: "payment_methods" },
      { id: "btn_join_teacher", label: "ஆசிரியருடன் பேச", targetRuleId: "talk_to_teacher" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "new_student_enquiry",
    title: "புதிய மாணவர் விபரம் (New Student)",
    badge: "NEW",
    category: "general",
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
    isActive: true,
    order: 13,
    messageText:
      "🌟 *புதிய மாணவர்களுக்கு நல்வரவு!*\n\nதயவுசெய்து மாணவரின்:\n1. முழுப் பெயர்\n2. தரம் (Grade 6–13)\n3. மாவட்டம் / பாடசாலை\nஆகியவற்றை இங்கே அனுப்பவும். எமது நிர்வாகம் விரைவில் உங்களைத் தொடர்பு கொள்ளும்.\n\nஉதவிக்கு: 0778054232",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [
      { id: "btn_new_menu", label: "தரங்கள்", targetRuleId: "welcome_menu" },
      { id: "btn_new_pay", label: "கட்டணம்", targetRuleId: "payment_methods" },
    ],
    updatedAt: nowIso(),
  },
  {
    id: "absence_notice",
    title: "விடுமுறை / வர இயலாமை (Absence)",
    badge: "LEAVE",
    category: "general",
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
    isActive: true,
    order: 14,
    messageText:
      "📋 வகுப்பிற்கு வர இயலாமை தகவல் பெறப்பட்டது.\n\nமாணவரின் பெயர் மற்றும் தரத்தை அனுப்பி வையுங்கள்; ஆசிரியர் கவனித்துக் கொள்வார். பதிவு செய்யப்பட்ட வகுப்பு வீடியோ & குறிப்புகள் LMS-இல் கிடைக்கும்:\nhttps://app-agaramdhines-lk.vercel.app/",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [{ id: "btn_abs_menu", label: "முதன்மை Menu", targetRuleId: "welcome_menu" }],
    updatedAt: nowIso(),
  },
  {
    id: "talk_to_teacher",
    title: "ஆசிரியருடன் பேச (Talk to Teacher)",
    badge: "SIR",
    category: "general",
    triggerKeywords: [
      "teacher",
      "sir",
      "dhines",
      "talk",
      "call",
      "speak",
      "ஆசிரியர்",
      "சார்",
      "பேச",
    ],
    isActive: true,
    order: 15,
    messageText:
      "📞 *ஆசிரியருடன் தொடர்பு கொள்ள*\n\n• இயக்குனர்: D. Dhineskumar\n• WhatsApp / அழைப்பு: 0778054232\n• இணையதளம்: https://www.agaramdhines.lk\n\nஉங்கள் கேள்வியை இங்கே எழுதி வையுங்கள்; ஆசிரியர் விரைவில் பதிலளிப்பார்.",
    voiceUrl: "",
    voiceLabel: "",
    photoUrls: [],
    catalogs: [],
    buttons: [{ id: "btn_sir_menu", label: "முதன்மை Menu", targetRuleId: "welcome_menu" }],
    updatedAt: nowIso(),
  },
];

export function matchAutoReplyRule(
  rules: WaAutoReplyRule[],
  rawInput: string,
  buttonTargetRuleId?: string
): WaAutoReplyRule | null {
  const active = rules.filter((r) => r.isActive).sort((a, b) => a.order - b.order);
  if (buttonTargetRuleId) {
    const byId = active.find((r) => r.id === buttonTargetRuleId);
    if (byId) return byId;
  }

  const q = rawInput.trim().toLowerCase();
  if (!q) return null;

  // 1. Exact ID or exact keyword match (prevents "6" matching "16")
  const exactMatch = active.find(
    (r) =>
      r.id.toLowerCase() === q ||
      r.title.toLowerCase() === q ||
      r.triggerKeywords.some((k) => k.trim().toLowerCase() === q)
  );
  if (exactMatch) return exactMatch;

  // 2. Substring match for longer keywords (len >= 3)
  const wordMatch = active.find((r) =>
    r.triggerKeywords.some((k) => {
      const kw = k.trim().toLowerCase();
      return kw.length >= 3 && q.includes(kw);
    })
  );
  if (wordMatch) return wordMatch;

  // 3. Welcome menu fallback
  return active.find((r) => r.isWelcomeMenu) || null;
}

export async function loadAutoReplyRules(): Promise<WaAutoReplyRule[]> {
  let local: WaAutoReplyRule[] | null = null;
  try {
    const raw = localStorage.getItem(AUTO_REPLIES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) local = parsed;
    }
  } catch {}

  if (isFirebaseConfigured) {
    try {
      const snap = await Promise.race([
        getDoc(doc(db, "singletons", "whatsapp_auto_replies")),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);
      if (snap && snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data?.rules) && data.rules.length > 0) {
          try {
            localStorage.setItem(AUTO_REPLIES_STORAGE_KEY, JSON.stringify(data.rules));
          } catch {}
          return data.rules as WaAutoReplyRule[];
        }
      }
    } catch {}
  }

  return local || DEFAULT_AUTO_REPLY_RULES;
}

export async function saveAutoReplyRules(rules: WaAutoReplyRule[]): Promise<{ cloudSaved: boolean }> {
  try {
    localStorage.setItem(AUTO_REPLIES_STORAGE_KEY, JSON.stringify(rules));
  } catch {}

  if (!isFirebaseConfigured) return { cloudSaved: false };

  try {
    // Strip large inline data: URIs only if Firestore doc would overflow (>850KB)
    const serialized = JSON.stringify(rules);
    if (serialized.length > 850_000) {
      return { cloudSaved: false };
    }
    await setDoc(
      doc(db, "singletons", "whatsapp_auto_replies"),
      {
        rules,
        updatedAt: Date.now(),
      },
      { merge: true }
    );
    return { cloudSaved: true };
  } catch {
    return { cloudSaved: false };
  }
}
