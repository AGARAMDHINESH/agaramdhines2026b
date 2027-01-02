import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  Calendar,
  DollarSign,
  CheckCircle2,
  Download,
  Upload,
  Copy,
  Printer,
  RefreshCw,
  Trash2,
  Search,
  ExternalLink,
  Phone,
  PhoneCall,
  HelpCircle,
  MessageSquare,
  FileSpreadsheet,
  Sparkles,
  Check,
  AlertCircle,
  Volume2,
  VolumeX,
  BarChart3,
  Clock,
  Settings,
} from "lucide-react";
import AgaramHologramStage, {
  StageChatMessage,
  StageMode,
} from "../../components/AgaramHologramStage";
import {
  AgentLinksConfig,
  DEFAULT_AGENT_LINKS,
  ParsedLmsStudent,
  ParsedZoomParticipant,
  isLowDuration,
  lmsMatchStatus,
  localKbFallback,
  matchStudentInList,
  parseLmsStudents,
  parseZoomParticipants,
} from "../../data/agaramAgentKnowledge";
import {
  getAdminSettings,
  getAnnouncements,
  getAttendance,
  getFees,
  getIncomeExpense,
  getStaffs,
  getStudents,
  getTimeTable,
  getZoomLinks,
  saveAttendance,
  addStudentsBatch,
  updateStudentsBatch,
} from "../../lib/db";

type AgentTab =
  | "home"
  | "timetable"
  | "students"
  | "fees"
  | "attendance"
  | "messages"
  | "reports"
  | "call"
  | "settings"
  | "help";

interface EnquiryEntry {
  id: string;
  name: string;
  phone: string;
  grade: string;
  note: string;
  createdAt: string;
}

interface CampaignCard {
  id: string;
  name: string;
  phone: string;
  amount: number;
  status: "ringing" | "talking" | "done" | "noans";
  elapsed: number;
}

const DEFAULT_GREETING =
  "வணக்கம் சார்! கீழே இருக்குற mic button-ஐ தட்டிட்டு தமிழில் பேசுங்க — நான் கேட்டுப் பதில் சொல்வேன்.";

const TABS: Array<{ id: AgentTab; label: string }> = [
  { id: "home", label: "முகப்பு" },
  { id: "timetable", label: "கால அட்டவணை" },
  { id: "students", label: "மாணவர்" },
  { id: "fees", label: "கட்டணம்" },
  { id: "attendance", label: "வருகை" },
  { id: "messages", label: "செய்தி" },
  { id: "reports", label: "அறிக்கை" },
  { id: "call", label: "அழைப்பு" },
  { id: "settings", label: "அமைப்பு" },
  { id: "help", label: "விளக்கம்" },
];

const WEEK_DAYS_TA = ["ஞா", "தி", "செ", "பு", "வி", "வெ", "சா"];
const WEEK_DAYS_EN = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const LINKS_STORAGE_KEY = "agaram_agent_links_v16";
const LOCKED_TTS_VOICE = "Kore";
const ENQUIRIES_STORAGE_KEY = "agaram_agent_enquiries_v16";
const CALL_CHECKLIST_KEY = "agaram_agent_call_checklist_v16";

function voiceScore(v: SpeechSynthesisVoice): number {
  let s = 0;
  const name = v.name || "";
  const lang = v.lang || "";
  if (/^ta[-_]/i.test(lang) || /^ta$/i.test(lang)) s += 100;
  if (/tamil/i.test(name)) s += 60;
  if (/valluvar|pallavi|kural|selvi|anbu/i.test(name)) s += 40;
  if (/natural|neural|online/i.test(name)) s += 10;
  if (v.localService) s += 3;
  return s;
}

function isTamilVoice(v: SpeechSynthesisVoice): boolean {
  return voiceScore(v) >= 60;
}

function pickBestTamilVoice(
  list: SpeechSynthesisVoice[],
  preferredURI?: string
): SpeechSynthesisVoice | null {
  if (preferredURI) {
    const saved = list.find((v) => v.voiceURI === preferredURI);
    if (saved && isTamilVoice(saved)) return saved;
  }
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = 0;
  for (const v of list) {
    const sc = voiceScore(v);
    if (sc > bestScore) {
      bestScore = sc;
      best = v;
    }
  }
  return bestScore >= 60 ? best : null;
}

const CALL_CHECKLIST_STEPS = [
  { id: "c1", title: "1. Pending மாணவர் பட்டியல் சரிபாருங்க", desc: "கட்டணம் செலுத்தாத மாணவர்கள் மற்றும் பெற்றோர் எண்களை உறுதிப்படுத்துங்க." },
  { id: "c2", title: "2. பேசும் script தயார் செய்யுங்க", desc: "மரியாதையான தமிழ் வாழ்த்து, வகுப்பு விபரம், கட்டணத் தேதி." },
  { id: "c3", title: "3. Campaign Preview-இல் ஒத்திகை பாருங்க", desc: "கீழே உள்ள Preview மூலம் 1/5/10 அழைப்புகள் எப்படி ஓடும்னு பாருங்க." },
  { id: "c4", title: "4. நேரடி தொலைபேசி சேவை இணைப்பு (விருப்பம்)", desc: "உண்மையான phone call-களுக்கு Twilio / Exotel போன்ற telephony சேவை தேவை." },
];

const HELP_STEPS = [
  { n: 1, title: "குரலில் பேசுங்க (Continuous Voice)", body: "மேலே உள்ள hologram முகத்தின் கீழே இருக்கும் சின்ன mic button-ஐ தட்டுங்க. தமிழில் பேசுங்க — நான் கேட்டுப் பதில் சொல்லிட்டு மீண்டும் தானாகக் கேட்பேன்." },
  { n: 2, title: "தமிழ் குரல் & என் குரல் வணக்கம்", body: "வலது மேல் மூலையில் உள்ள ⚙ gear button-ஐ தட்டினால் 'என் குரலில் வணக்கம்' (உங்கள் பதிவு செய்யப்பட்ட குரல்) மற்றும் தமிழ் voice தேர்வு கிடைக்கும்." },
  { n: 3, title: "மாணவர் CSV Import", body: "மாணவர் tab-இல் LMS CSV file-ஐ upload செய்து preview பார்த்து ஒரே click-இல் நேரடி தரவுத்தளத்தில் சேர்க்கலாம். Sample CSV-ம் download செய்யலாம்." },
  { n: 4, title: "Zoom Attendance CSV Import", body: "வருகை tab-இல் Zoom participants CSV file-ஐ upload செய்தால் host பெயரைத் தானாகத் தவிர்த்து, மாணவர்களைப் பொருத்தி குறைந்த நேரம் இருந்தோரைக் காட்டும்." },
  { n: 5, title: "WhatsApp / Facebook செய்தி Draft", body: "செய்தி tab-இல் வகுப்பு நினைவூட்டல், YouTube பதிவு, விடுமுறை, வீட்டுப்பாடம், Facebook/Website post draft-களைத் தயாரித்து copy செய்யலாம்." },
  { n: 6, title: "Call Agent Preview", body: "அழைப்பு tab-இல் enquiry log, pending பட்டியல் மற்றும் 1/5/10 simultaneous call campaign preview உள்ளது. இது ஒத்திகை மட்டுமே — உண்மையான அழைப்பு செய்யாது." },
  { n: 7, title: "Backup & PWA App Install", body: "அமைப்பு tab-இல் links திருத்தவும், JSON backup எடுக்கவும், தொலைபேசியில் App-ஆக install செய்யவும் முடியும்." },
];

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getStudentName(s: any): string {
  return String(s?.name || s?.fullName || s?.studentName || "மாணவர்");
}

function getStudentPhone(s: any): string {
  return String(s?.phone || s?.mobile || s?.whatsapp || s?.parentPhone || "").trim();
}

function getStudentGrade(s: any): string {
  return String(s?.grade || s?.className || s?.class || "").trim();
}

export default function AgaramAIAgent() {
  const [activeTab, setActiveTab] = useState<AgentTab>("home");
  const [messages, setMessages] = useState<StageChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: DEFAULT_GREETING,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [mode, setMode] = useState<StageMode>("idle");
  const [transcript, setTranscript] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [greetingPlaying, setGreetingPlaying] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // PWA install prompt
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  // Live Academy Data
  const [dataLoading, setDataLoading] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [fees, setFees] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [zoomLinks, setZoomLinks] = useState<any[]>([]);
  const [staffs, setStaffs] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [incomeExpense, setIncomeExpense] = useState<any[]>([]);
  const [adminSettings, setAdminSettings] = useState<any>(null);

  // Editable Academy Links
  const [links, setLinks] = useState<AgentLinksConfig>(() => {
    try {
      const saved = localStorage.getItem(LINKS_STORAGE_KEY);
      if (saved) return { ...DEFAULT_AGENT_LINKS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_AGENT_LINKS;
  });

  // Students filter + LMS CSV Import
  const [studentQuery, setStudentQuery] = useState("");
  const [lmsPreview, setLmsPreview] = useState<
    Array<ParsedLmsStudent & { status: "new" | "update" | "duplicate"; matchId?: string }>
  >([]);
  const [lmsSkipped, setLmsSkipped] = useState(0);
  const [lmsError, setLmsError] = useState("");
  const [lmsImporting, setLmsImporting] = useState(false);

  // Zoom Attendance CSV Import
  const [attDate, setAttDate] = useState(getTodayIso());
  const [attClassFilter, setAttClassFilter] = useState("");
  const [attExpectedMin, setAttExpectedMin] = useState(60);
  const [zoomRows, setZoomRows] = useState<
    Array<{
      p: ParsedZoomParticipant;
      match: any | null;
      lowStay: boolean;
    }>
  >([]);
  const [zoomSkippedHost, setZoomSkippedHost] = useState(0);
  const [zoomError, setZoomError] = useState("");
  const [zoomSaving, setZoomSaving] = useState(false);

  // Messages / Post Draft Generator
  const [draftType, setDraftType] = useState<
    "reminder" | "youtube" | "cancelled" | "homework" | "facebook" | "website"
  >("reminder");
  const [draftClassName, setDraftClassName] = useState("தரம் 10 தமிழ்");
  const [draftDetail, setDraftDetail] = useState("");
  const [draftOutput, setDraftOutput] = useState("");

  // Call Agent state
  const [callChecklist, setCallChecklist] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CALL_CHECKLIST_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [enquiries, setEnquiries] = useState<EnquiryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(ENQUIRIES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [enqName, setEnqName] = useState("");
  const [enqPhone, setEnqPhone] = useState("");
  const [enqGrade, setEnqGrade] = useState("தரம் 10");
  const [enqNote, setEnqNote] = useState("");
  const [campaignSize, setCampaignSize] = useState<1 | 5 | 10>(5);
  const [campaignRunning, setCampaignRunning] = useState(false);
  const [campaignCards, setCampaignCards] = useState<CampaignCard[]>([]);

  // Refs for continuous hands-free voice loop
  const recognitionRef = useRef<any>(null);
  const greetingAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const ttsCooldownUntilRef = useRef(0);
  const ttsQuotaNotifiedRef = useRef(false);
  const silenceTimerRef = useRef<number | null>(null);
  const liveActiveRef = useRef(false);
  const isMutedRef = useRef(false);
  const autoSpeakRef = useRef(true);
  const isBusyRef = useRef(false);
  const messagesRef = useRef(messages);
  const campaignTimerRef = useRef<number | null>(null);

  useEffect(() => {
    liveActiveRef.current = liveActive;
  }, [liveActive]);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Load PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Warm up browser voices list silently for offline Tamil-only fallback
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.getVoices();
    } catch {}
  }, []);

  // Load live academy data
  const loadAcademyData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [st, fe, at, tt, zl, sf, an, ie, adm] = await Promise.all([
        getStudents(),
        getFees(),
        getAttendance(),
        getTimeTable(),
        getZoomLinks(),
        getStaffs(),
        getAnnouncements(),
        getIncomeExpense(),
        getAdminSettings(),
      ]);
      setStudents(Array.isArray(st) ? st : []);
      setFees(Array.isArray(fe) ? fe : []);
      setAttendance(Array.isArray(at) ? at : []);
      setTimetable(Array.isArray(tt) ? tt : []);
      setZoomLinks(Array.isArray(zl) ? zl : []);
      setStaffs(Array.isArray(sf) ? sf : []);
      setAnnouncements(Array.isArray(an) ? an : []);
      setIncomeExpense(Array.isArray(ie) ? ie : []);
      setAdminSettings(adm || null);
    } catch {
      showToast("தரவு ஏற்றுவதில் தற்காலிகப் பிழை.");
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAcademyData();
  }, [loadAcademyData]);

  // Derived Academy Stats
  const stats = useMemo(() => {
    const totalStudents = students.length;
    const paidFees = fees.filter(
      (f) => String(f?.status || "").toLowerCase() === "paid" || f?.paid === true
    );
    const pendingFees = fees.filter(
      (f) => String(f?.status || "").toLowerCase() !== "paid" && f?.paid !== true
    );
    const totalPaidAmount = paidFees.reduce((sum, f) => sum + (Number(f?.amount) || 0), 0);
    const totalPendingAmount = pendingFees.reduce((sum, f) => sum + (Number(f?.amount) || 0), 0);

    const today = getTodayIso();
    const todayAtt = attendance.filter((a) => String(a?.date || "").slice(0, 10) === today);
    const todayPresent = todayAtt.filter((a) =>
      ["present", "late"].includes(String(a?.status || "").toLowerCase()) || a?.isPresent
    ).length;

    const todayDayEn = WEEK_DAYS_EN[new Date().getDay()];
    const todayClasses = timetable.filter((t) =>
      String(t?.day || t?.weekDay || "").toLowerCase().includes(todayDayEn.slice(0, 3))
    );

    const weeklyCounts = WEEK_DAYS_EN.map((day) =>
      timetable.filter((t) => String(t?.day || t?.weekDay || "").toLowerCase().includes(day.slice(0, 3))).length
    );

    return {
      totalStudents,
      paidCount: paidFees.length,
      pendingCount: pendingFees.length,
      pendingFees,
      paidFees,
      totalPaidAmount,
      totalPendingAmount,
      todayAttCount: todayAtt.length,
      todayPresent,
      todayClasses,
      weeklyCounts,
    };
  }, [students, fees, attendance, timetable]);

  // Build concise live academy context for Gemini
  const academyContext = useMemo(() => {
    const lines = [
      `நிறுவனம்: ${adminSettings?.instituteName || "AGARAM DHINES ONLINE ACADEMY"}`,
      `இன்று: ${new Date().toLocaleDateString("en-GB")} (${WEEK_DAYS_TA[new Date().getDay()]})`,
      `மொத்த மாணவர்கள்: ${stats.totalStudents}`,
      `பணியாளர்கள்: ${staffs.length}`,
      `கட்டணம் செலுத்தியவை: ${stats.paidCount} (மொத்தம் LKR ${stats.totalPaidAmount.toLocaleString()})`,
      `நிலுவை கட்டணங்கள்: ${stats.pendingCount} (மொத்தம் LKR ${stats.totalPendingAmount.toLocaleString()})`,
      `இன்றைய வருகை பதிவுகள்: ${stats.todayAttCount} (வந்தோர்: ${stats.todayPresent})`,
      `கால அட்டவணை வகுப்புகள்: ${timetable.length}`,
      `நேரலை Zoom இணைப்புகள்: ${zoomLinks.length}`,
      `அறிவிப்புகள்: ${announcements.length}`,
      `வருமானம்/செலவு பதிவுகள்: ${incomeExpense.length}`,
    ];
    if (stats.pendingFees.length > 0) {
      const sample = stats.pendingFees
        .slice(0, 8)
        .map((f) => `${f.studentName || f.name || "மாணவர்"} (LKR ${f.amount || 0})`)
        .join(", ");
      lines.push(`நிலுவை மாணவர் மாதிரி: ${sample}`);
    }
    if (timetable.length > 0) {
      const ttSample = timetable
        .slice(0, 8)
        .map((t) => `${t.day || ""} ${t.time || t.startTime || ""} ${t.subject || t.title || ""} ${t.grade || ""}`.trim())
        .join(" | ");
      lines.push(`வகுப்பு கால அட்டவணை: ${ttSample}`);
    }
    return lines.join("\n");
  }, [adminSettings, stats, staffs.length, timetable, zoomLinks.length, announcements.length, incomeExpense.length]);

  const stopSpeechAndAudio = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (greetingAudioRef.current) {
      greetingAudioRef.current.pause();
      greetingAudioRef.current.currentTime = 0;
      setGreetingPlaying(false);
    }
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current.currentTime = 0;
      ttsAudioRef.current = null;
    }
  }, []);

  const startListeningOnceRef = useRef<() => void>(() => {});

  // Offline safety fallback: ONLY speaks if the device genuinely has a Tamil voice (never speaks gibberish in English/other language)
  const speakBrowserFallback = useCallback(
    (cleaned: string, onComplete?: () => void) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setMode(liveActiveRef.current ? "listening" : "idle");
        onComplete?.();
        return;
      }
      const synth = window.speechSynthesis;
      const chosen = pickBestTamilVoice(synth.getVoices());
      if (!chosen) {
        setMode(liveActiveRef.current ? "listening" : "idle");
        onComplete?.();
        return;
      }
      const spoken = cleaned.replace(/[•\n]+/g, ". ").replace(/\s+/g, " ").trim();
      if (!spoken) {
        setMode(liveActiveRef.current ? "listening" : "idle");
        onComplete?.();
        return;
      }

      if (synth.paused) {
        try {
          synth.resume();
        } catch {}
      }

      const utter = new SpeechSynthesisUtterance(spoken);
      utter.voice = chosen;
      utter.lang = chosen.lang || "ta-IN";
      utter.rate = 0.95;
      utter.pitch = 1.0;

      let finished = false;
      const startedAt = Date.now();
      const finish = () => {
        if (finished) return;
        finished = true;
        setMode(liveActiveRef.current ? "listening" : "idle");
        onComplete?.();
      };

      utter.onstart = () => setMode("speaking");
      utter.onend = finish;
      utter.onerror = finish;
      setMode("speaking");
      synth.speak(utter);

      window.setTimeout(() => {
        if (!finished && !synth.speaking && Date.now() - startedAt > 700) {
          finish();
        }
      }, 900);
    },
    []
  );

  // Single locked natural Tamil female voice (Kore via Gemini 3.8 Flash-Lite TTS)
  const speakTamil = useCallback(
    async (text: string, onComplete?: () => void) => {
      if (isMutedRef.current) {
        onComplete?.();
        return;
      }
      stopSpeechAndAudio();
      const cleaned = text.replace(/[*#_`]/g, "").trim();
      if (!cleaned) {
        onComplete?.();
        return;
      }

      const cacheKey = `${LOCKED_TTS_VOICE}::${cleaned.slice(0, 350)}`;
      const playDataUrl = (dataUrl: string) => {
        const audio = new Audio(dataUrl);
        ttsAudioRef.current = audio;
        setMode("speaking");
        audio.onended = () => {
          ttsAudioRef.current = null;
          setMode(liveActiveRef.current ? "listening" : "idle");
          onComplete?.();
        };
        audio.onerror = () => {
          ttsAudioRef.current = null;
          speakBrowserFallback(cleaned, onComplete);
        };
        audio.play().catch(() => {
          ttsAudioRef.current = null;
          speakBrowserFallback(cleaned, onComplete);
        });
      };

      const cached = ttsCacheRef.current.get(cacheKey);
      if (cached) {
        playDataUrl(cached);
        return;
      }

      if (Date.now() < ttsCooldownUntilRef.current) {
        speakBrowserFallback(cleaned, onComplete);
        return;
      }

      const controller = new AbortController();
      const tid = window.setTimeout(() => controller.abort(), 8500);
      try {
        const res = await fetch("/api/agaram-agent/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ text: cleaned, voice: LOCKED_TTS_VOICE }),
        });
        const data = await res.json();
        if (res.ok && data?.success && data?.audioBase64) {
          const mime = data.mimeType || "audio/wav";
          const dataUrl = `data:${mime};base64,${data.audioBase64}`;
          if (ttsCacheRef.current.size > 30) {
            const firstKey = ttsCacheRef.current.keys().next().value;
            if (firstKey) ttsCacheRef.current.delete(firstKey);
          }
          ttsCacheRef.current.set(cacheKey, dataUrl);
          if (!isMutedRef.current) {
            playDataUrl(dataUrl);
            return;
          }
        } else if (data?.rateLimited) {
          ttsCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
          if (!ttsQuotaNotifiedRef.current) {
            ttsQuotaNotifiedRef.current = true;
            showToast("AI குரல் இன்றைய இலவச வரம்பை எட்டிவிட்டது (10/நாள்).");
          }
        }
      } catch {
        // Offline / temporary failure -> Tamil-only fallback
      } finally {
        window.clearTimeout(tid);
      }

      speakBrowserFallback(cleaned, onComplete);
    },
    [showToast, speakBrowserFallback, stopSpeechAndAudio]
  );

  // Instant 0ms live-academy & KB matcher so common queries never wait for network
  const tryInstantReply = useCallback(
    (q: string): string | null => {
      const low = q.toLowerCase().trim();
      if (/(மாணவர்கள்? எத்தனை|total students|how many students|மாணவர் எண்ணிக்கை)/.test(low)) {
        return `இப்ப அகாடமில மொத்தம் ${stats.totalStudents} மாணவர்கள் பதிவாகி இருக்காங்க சார்!`;
      }
      if (/(fees? pending|நிலுவை கட்டணம்|கட்டணம் பாக்கி|pending fees|கட்டாதவங்க)/.test(low)) {
        if (stats.pendingCount === 0) {
          return "இப்ப எந்த மாணவருக்கும் கட்டண நிலுவை இல்லை சார் — எல்லாரும் செலுத்திட்டாங்க!";
        }
        const sample = stats.pendingFees
          .slice(0, 4)
          .map((f) => `${f.studentName || f.name || "மாணவர்"} (LKR ${f.amount || 0})`)
          .join(", ");
        return `மொத்தம் ${stats.pendingCount} நிலுவை கட்டணங்கள் இருக்கு சார் (LKR ${stats.totalPendingAmount.toLocaleString()}). முக்கியமா: ${sample}.`;
      }
      if (/(கட்டண வசூல்|மொத்த கட்டணம்|paid fees|fee collection)/.test(low)) {
        return `இப்ப வரை ${stats.paidCount} கட்டணங்கள் வசூலாகி இருக்கு சார் — மொத்தம் LKR ${stats.totalPaidAmount.toLocaleString()}. நிலுவை: LKR ${stats.totalPendingAmount.toLocaleString()}.`;
      }
      if (/(இன்றைய வகுப்பு|இன்னைக்கு class|today.?s? class|inniki class)/.test(low)) {
        if (stats.todayClasses.length === 0) {
          return "இன்று கால அட்டவணையில் வகுப்புகள் எதுவும் பதிவாகல சார். கால அட்டவணை tab-ல சேர்க்கலாம்.";
        }
        const list = stats.todayClasses
          .slice(0, 4)
          .map((t) => `${t.subject || t.title || "வகுப்பு"} ${t.time || t.startTime || ""}`.trim())
          .join(", ");
        return `இன்று ${stats.todayClasses.length} வகுப்புகள் இருக்கு சார்: ${list}.`;
      }
      if (/(இன்றைய வருகை|attendance report|today attendance|எத்தனை பேர் வந்தாங்க)/.test(low)) {
        return `இன்று ${stats.todayAttCount} வருகை பதிவுகள் இருக்கு சார்; அதுல ${stats.todayPresent} பேர் வந்திருக்காங்க.`;
      }
      // Check instant Tamil KB & conversational responses
      return localKbFallback(q);
    },
    [stats]
  );

  // Ask Agaram AI Brain (0ms instant fast-path + fast Gemini Flash-Lite API)
  const askAgent = useCallback(
    async (rawText?: string) => {
      const q = (rawText ?? inputText).trim();
      if (!q || isBusyRef.current) return;

      isBusyRef.current = true;
      setInputText("");
      setIsLoading(true);
      setMode("thinking");

      try {
        recognitionRef.current?.stop();
      } catch {}

      const userMsg: StageChatMessage = {
        id: `u_${Date.now()}`,
        role: "user",
        text: q,
        timestamp: new Date().toISOString(),
      };
      const nextHistory = [...messagesRef.current, userMsg];
      setMessages(nextHistory);

      const finishWithReply = (replyText: string) => {
        const aiMsg: StageChatMessage = {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: replyText,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, aiMsg]);
        setIsLoading(false);
        isBusyRef.current = false;

        if (liveActiveRef.current || autoSpeakRef.current) {
          speakTamil(replyText, () => {
            if (liveActiveRef.current) {
              window.setTimeout(() => startListeningOnceRef.current(), 80);
            }
          });
        } else {
          setMode("idle");
        }
      };

      // 1. Instant 0ms reply for common greetings, Tamil grammar, maths & live academy stats
      const instant = tryInstantReply(q);
      if (instant) {
        finishWithReply(instant);
        return;
      }

      // 2. Ultra-fast server AI call with AbortController safety timeout
      let replyText = "";
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 14000);
      try {
        const res = await fetch("/api/agaram-agent/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: q,
            academyContext,
            history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        const data = await res.json();
        if (res.ok && data?.text) {
          replyText = String(data.text).trim();
        } else {
          replyText = data?.error || "இப்போது பதில் பெற முடியல சார். கொஞ்ச நேரத்துல மீண்டும் கேளுங்க.";
        }
      } catch (err: any) {
        replyText =
          err?.name === "AbortError"
            ? "கொஞ்சம் நேரம் எடுத்திருக்கு சார். கேள்வியைச் சுருக்கமா மீண்டும் கேளுங்க!"
            : "இணைய இணைப்பில் சிறிய சிக்கல் சார். கொஞ்ச நேரத்துல மீண்டும் முயற்சிக்கலாம்!";
      } finally {
        window.clearTimeout(timeoutId);
      }

      finishWithReply(replyText);
    },
    [academyContext, inputText, speakTamil, tryInstantReply]
  );

  // Continuous hands-free SpeechRecognition setup with fast silence endpointing
  const startListeningOnce = useCallback(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("இந்த browser-இல் mic speech recognition இல்லை சார். Chrome அல்லது Edge பயன்படுத்துங்க.");
      setLiveActive(false);
      setMode("idle");
      return;
    }
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {}

    const rec = new SpeechRec();
    rec.lang = "ta-IN";
    rec.interimResults = true;
    rec.continuous = false;
    recognitionRef.current = rec;

    let finalText = "";
    let latestInterim = "";
    let sent = false;

    const clearSilenceTimer = () => {
      if (silenceTimerRef.current) {
        window.clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
    };

    const dispatchNow = () => {
      if (sent) return;
      const spoken = (finalText || latestInterim).trim();
      if (!spoken) return;
      sent = true;
      clearSilenceTimer();
      setTranscript("");
      try {
        rec.stop();
      } catch {}
      askAgent(spoken);
    };

    rec.onstart = () => {
      setMode("listening");
      setTranscript("");
    };
    rec.onresult = (e: any) => {
      let interim = "";
      let gotFinal = false;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0]?.transcript || "";
        if (e.results[i].isFinal) {
          finalText += piece + " ";
          gotFinal = true;
        } else {
          interim += piece;
        }
      }
      latestInterim = (finalText + interim).trim();
      setTranscript(latestInterim);

      // Fast endpointing: reply right after user pauses instead of waiting ~2s for Chrome timeout
      clearSilenceTimer();
      if (latestInterim) {
        silenceTimerRef.current = window.setTimeout(dispatchNow, gotFinal ? 380 : 900);
      }
    };
    rec.onerror = (e: any) => {
      clearSilenceTimer();
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
        showToast("Mic permission அனுமதி தேவை சார்.");
        setLiveActive(false);
        liveActiveRef.current = false;
        setMode("idle");
      }
    };
    rec.onend = () => {
      clearSilenceTimer();
      if (sent) return;
      const spoken = (finalText || latestInterim).trim();
      if (spoken) {
        sent = true;
        setTranscript("");
        askAgent(spoken);
      } else if (liveActiveRef.current && !isBusyRef.current) {
        window.setTimeout(() => {
          if (liveActiveRef.current && !isBusyRef.current) startListeningOnceRef.current();
        }, 250);
      } else if (!isBusyRef.current) {
        setMode("idle");
      }
    };

    try {
      rec.start();
    } catch {
      setMode("idle");
    }
  }, [askAgent, showToast]);

  useEffect(() => {
    startListeningOnceRef.current = startListeningOnce;
  }, [startListeningOnce]);

  const handleToggleLiveMic = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (liveActiveRef.current) {
      setLiveActive(false);
      liveActiveRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {}
      stopSpeechAndAudio();
      setMode("idle");
      setTranscript("");
      showToast("🔇 மைக் ஆஃப் செய்யப்பட்டது");
      return;
    }
    stopSpeechAndAudio();
    setLiveActive(true);
    liveActiveRef.current = true;
    showToast("🎤 மைக் ஆன் — பேசுங்க சார்!");
    startListeningOnce();
  }, [showToast, startListeningOnce, stopSpeechAndAudio]);

  const handleStopAll = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    setLiveActive(false);
    liveActiveRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {}
    stopSpeechAndAudio();
    setMode("idle");
    setTranscript("");
  }, [stopSpeechAndAudio]);

  const handlePlayGreeting = useCallback(() => {
    stopSpeechAndAudio();
    try {
      recognitionRef.current?.stop();
    } catch {}
    const audio = new Audio("/assets/agaram-greeting.mp3");
    greetingAudioRef.current = audio;
    setGreetingPlaying(true);
    setMode("speaking");
    audio.onended = () => {
      setGreetingPlaying(false);
      setMode("idle");
    };
    audio.onerror = () => {
      setGreetingPlaying(false);
      setMode("idle");
      showToast("வணக்கம் குரல் file-ஐ இயக்க முடியவில்லை.");
    };
    audio.play().catch(() => {
      setGreetingPlaying(false);
      setMode("idle");
      showToast("குரலை இயக்க browser அனுமதி இல்லை.");
    });
  }, [showToast, stopSpeechAndAudio]);

  const handleTestVoice = useCallback(() => {
    speakTamil("வணக்கம் சார்! நான் அகரம் AI Assistant. இப்ப என் குரல் தெளிவாகவும் இனிமையாகவும் கேக்குதா?");
  }, [speakTamil]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {}
      stopSpeechAndAudio();
      if (campaignTimerRef.current) window.clearInterval(campaignTimerRef.current);
    };
  }, [stopSpeechAndAudio]);

  // Latest assistant reply for speech bubble
  const latestReply = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return messages[i].text;
    }
    return DEFAULT_GREETING;
  }, [messages]);

  // Filtered students
  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        getStudentName(s).toLowerCase().includes(q) ||
        getStudentGrade(s).toLowerCase().includes(q) ||
        getStudentPhone(s).toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  // Copy text helper
  const copyText = useCallback(
    async (text: string, msg = "Copy ஆயிடுச்சு சார்!") => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(msg);
      } catch {
        showToast("Copy செய்ய முடியல.");
      }
    },
    [showToast]
  );

  /* ---------- LMS Student CSV Import Handlers ---------- */
  const handleDownloadLmsSample = () => {
    const csv =
      "\uFEFFName,Grade,Phone,Parent,School,Email,Fee\n" +
      '"Kavi Kumar",Grade 10,0771234567,Parent Name,ABC School,kavi@example.com,1500\n' +
      '"நிலான்",Grade 11,0779876543,பெற்றோர் பெயர்,, ,1500\n';
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lms-students-sample.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("Sample CSV download ஆயிடுச்சு!");
  };

  const handleLmsFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLmsError("");
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseLmsStudents(String(reader.result || ""));
      if (parsed.error) {
        setLmsError("CSV-இல் Name / பெயர் column காணப்படவில்லை. Sample CSV-ஐ பாருங்க.");
        setLmsPreview([]);
        return;
      }
      const seen: Record<string, boolean> = {};
      const rows = parsed.students.map((rec) => {
        const m = lmsMatchStatus(rec, students, seen);
        return { ...rec, status: m.status, matchId: m.match?.id };
      });
      setLmsPreview(rows);
      setLmsSkipped(parsed.skipped);
    };
    reader.readAsText(file, "utf-8");
  };

  const handleCommitLmsImport = async () => {
    if (!lmsPreview.length) return;
    setLmsImporting(true);
    try {
      const updates: Array<{ id: string | number; patch: Record<string, any> }> = [];
      const toAdd: any[] = [];
      let added = 0;
      let modified = 0;
      for (const rec of lmsPreview) {
        if (rec.status === "duplicate") continue;
        if (rec.status === "update" && rec.matchId) {
          const existing = students.find((s) => String(s.id) === String(rec.matchId));
          if (existing) {
            updates.push({
              id: existing.id,
              patch: {
                name: rec.name || existing.name,
                fullName: rec.name || existing.fullName,
                grade: rec.className || existing.grade,
                phone: rec.phone || existing.phone,
                mobile: rec.phone || existing.mobile,
                parentName: rec.parent || existing.parentName,
                school: rec.school || existing.school,
                email: rec.email || existing.email,
                monthlyFee: rec.fee || existing.monthlyFee,
              },
            });
            modified++;
          }
        } else {
          toAdd.push({
            id: `stu_csv_${Date.now()}_${added}`,
            name: rec.name,
            fullName: rec.name,
            grade: rec.className || "Grade 10",
            phone: rec.phone,
            mobile: rec.phone,
            parentName: rec.parent,
            school: rec.school,
            email: rec.email,
            monthlyFee: rec.fee,
            createdAt: new Date().toISOString(),
          });
          added++;
        }
      }
      if (updates.length > 0) {
        await updateStudentsBatch(updates);
      }
      if (toAdd.length > 0) {
        await addStudentsBatch(toAdd);
      }
      const refreshed = await getStudents();
      setStudents(refreshed);
      setLmsPreview([]);
      showToast(`சேமிக்கப்பட்டது: ${added} புதியவர், ${modified} புதுப்பிக்கப்பட்டோர்!`);
    } catch {
      showToast("மாணவர் CSV சேமிப்பதில் பிழை.");
    } finally {
      setLmsImporting(false);
    }
  };

  /* ---------- Zoom Participants CSV Import Handlers ---------- */
  const handleZoomFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setZoomError("");
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseZoomParticipants(String(reader.result || ""));
      if (parsed.error) {
        setZoomError("Zoom Participants CSV format சரியில்லை. Name & Join Time/Duration column இருக்கணும்.");
        setZoomRows([]);
        return;
      }
      const pool = attClassFilter
        ? students.filter((s) =>
            getStudentGrade(s).toLowerCase().includes(attClassFilter.toLowerCase())
          )
        : students;
      const mapped = parsed.participants.map((p) => {
        const match = matchStudentInList(p.name, pool) || matchStudentInList(p.name, students);
        return { p, match, lowStay: isLowDuration(p.duration, attExpectedMin) };
      });
      setZoomRows(mapped);
      setZoomSkippedHost(parsed.skippedHost);
    };
    reader.readAsText(file, "utf-8");
  };

  const handleSaveZoomAttendance = async () => {
    const matched = zoomRows.filter((r) => r.match);
    if (!matched.length) {
      showToast("பொருந்திய மாணவர்கள் யாரும் இல்லை.");
      return;
    }
    setZoomSaving(true);
    try {
      const newRecords = matched.map((r) => ({
        id: `${r.match.id}_${attDate}`,
        studentId: String(r.match.id),
        studentName: getStudentName(r.match),
        grade: getStudentGrade(r.match) || attClassFilter,
        date: attDate,
        status: r.lowStay ? "Late" : "Present",
        isPresent: true,
        leftEarly: r.lowStay,
        joinedAt: r.p.join,
        durationMinutes: r.p.duration,
        source: "zoom_csv",
      }));
      const merged = [...attendance, ...newRecords];
      await saveAttendance(merged);
      setAttendance(merged);
      setZoomRows([]);
      showToast(`${newRecords.length} மாணவர் வருகை பதிவு செய்யப்பட்டது!`);
    } catch {
      showToast("வருகை சேமிப்பதில் பிழை.");
    } finally {
      setZoomSaving(false);
    }
  };

  /* ---------- Message / Post Draft Generator ---------- */
  const generateDraft = () => {
    const cls = draftClassName.trim() || "தமிழ் Zoom வகுப்பு";
    const extra = draftDetail.trim();
    const linkLine = links.website ? `\n🌐 Website: ${links.website}` : "";
    const ytLine = links.youtube ? `\n▶️ YouTube: ${links.youtube}` : "";
    const lmsLine = links.lms ? `\n🎓 LMS: ${links.lms}` : "";
    const waLine = links.whatsapp ? `\n📞 தொடர்புக்கு: ${links.whatsapp}` : "";

    let out = "";
    switch (draftType) {
      case "reminder":
        out = `வணக்கம் அன்பான மாணவர்கள் மற்றும் பெற்றோர்களே!\n\nஇன்று *${cls}* நேரலை Zoom வகுப்பு நடைபெறும்.${
          extra ? `\nகுறிப்பு: ${extra}` : ""
        }\nதயவுசெய்து நேரத்திற்கு 5 நிமிடம் முன்பே இணையவும்.${lmsLine}${waLine}\n\n— AGARAM DHINES ONLINE ACADEMY`;
        break;
      case "youtube":
        out = `வணக்கம் மாணவர்களே!\n\n*${cls}* வகுப்பின் புதிய பதிவு வீடியோ இப்போது YouTube-இல் பதிவேற்றப்பட்டுள்ளது.${
          extra ? `\nபாடம்: ${extra}` : ""
        }${ytLine}${lmsLine}\n\nதவறாமல் பார்த்து குறிப்பு எடுங்க!\n— AGARAM DHINES ONLINE ACADEMY`;
        break;
      case "cancelled":
        out = `முக்கிய அறிவிப்பு:\n\nஇன்று நடைபெறவிருந்த *${cls}* வகுப்பு தவிர்க்க முடியாத காரணத்தால் ஒத்திவைக்கப்படுகிறது.${
          extra ? `\nகாரணம் / மாற்று நேரம்: ${extra}` : ""
        }\nஉங்கள் ஒத்துழைப்புக்கு நன்றி.${waLine}\n\n— AGARAM DHINES ONLINE ACADEMY`;
        break;
      case "homework":
        out = `வீட்டுப்பாடம் — *${cls}*\n\n${
          extra || "இன்றைய பாடப் பயிற்சி வினாக்களை எழுதி அடுத்த வகுப்பிற்கு கொண்டு வாருங்கள்."
        }${lmsLine}\n\n— AGARAM DHINES ONLINE ACADEMY`;
        break;
      case "facebook":
        out = `🌟 AGARAM DHINES ONLINE ACADEMY 🌟\n\n*${cls}* — தமிழ் & ஆங்கில மொழிமூல மாணவர்களுக்கான நவீன ஆன்லைன் தமிழ் வகுப்பு!${
          extra ? `\n\n${extra}` : ""
        }\n\n✅ நேரலை Zoom வகுப்புகள்\n✅ PDF குறிப்புகள் & பதிவு வீடியோக்கள்\n✅ AI உதவியாளர் & தனிப்பட்ட கவனம்${linkLine}${ytLine}${waLine}\n\n#AgaramDhines #OnlineTamilClass #SriLanka`;
        break;
      case "website":
        out = `தலைப்பு: ${cls} — புதிய வகுப்பு அறிவிப்பு\n\nஅகரம் தினேஸ் Online Academy வழங்கும் ${cls} வகுப்பில் இணைந்து சிறந்த பெறுபேறுகளைப் பெறுங்கள்.${
          extra ? `\n\nவிபரங்கள்: ${extra}` : ""
        }${lmsLine}${waLine}`;
        break;
    }
    setDraftOutput(out);
    showToast("செய்தி Draft தயார்!");
  };

  /* ---------- Call Agent Handlers ---------- */
  const toggleChecklist = (id: string) => {
    setCallChecklist((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CALL_CHECKLIST_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const addEnquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enqName.trim()) return;
    const item: EnquiryEntry = {
      id: `enq_${Date.now()}`,
      name: enqName.trim(),
      phone: enqPhone.trim(),
      grade: enqGrade.trim(),
      note: enqNote.trim(),
      createdAt: new Date().toLocaleDateString("en-GB"),
    };
    const next = [item, ...enquiries];
    setEnquiries(next);
    try {
      localStorage.setItem(ENQUIRIES_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setEnqName("");
    setEnqPhone("");
    setEnqNote("");
    showToast("Enquiry சேமிக்கப்பட்டது!");
  };

  const startCampaignPreview = () => {
    if (campaignTimerRef.current) window.clearInterval(campaignTimerRef.current);
    const pool =
      stats.pendingFees.length > 0
        ? stats.pendingFees.slice(0, campaignSize).map((f, i) => ({
            id: `c_${i}`,
            name: String(f.studentName || f.name || `மாணவர் ${i + 1}`),
            phone: String(f.phone || f.mobile || "077XXXXXXX"),
            amount: Number(f.amount) || 1500,
          }))
        : Array.from({ length: campaignSize }, (_, i) => ({
            id: `c_${i}`,
            name: `மாதிரி மாணவர் ${i + 1}`,
            phone: `07700000${String(i).padStart(2, "0")}`,
            amount: 1500,
          }));

    setCampaignCards(pool.map((p) => ({ ...p, status: "ringing", elapsed: 0 })));
    setCampaignRunning(true);

    let tick = 0;
    campaignTimerRef.current = window.setInterval(() => {
      tick++;
      setCampaignCards((prev) =>
        prev.map((c, idx) => {
          if (c.status === "done" || c.status === "noans") return c;
          const startTalk = 2 + (idx % 3);
          const finishAt = startTalk + 4 + (idx % 2);
          if (tick >= finishAt) {
            return { ...c, status: idx % 5 === 4 ? "noans" : "done", elapsed: tick };
          }
          if (tick >= startTalk) {
            return { ...c, status: "talking", elapsed: tick };
          }
          return { ...c, elapsed: tick };
        })
      );
      if (tick >= 12) {
        if (campaignTimerRef.current) window.clearInterval(campaignTimerRef.current);
        setCampaignRunning(false);
        showToast("Call Campaign Preview முடிந்தது!");
      }
    }, 1000);
  };

  /* ---------- Settings & Backup ---------- */
  const saveLinks = (next: AgentLinksConfig) => {
    setLinks(next);
    try {
      localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(next));
      showToast("Links சேமிக்கப்பட்டது!");
    } catch {}
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      academy: "AGARAM DHINES ONLINE ACADEMY",
      links,
      enquiries,
      callChecklist,
      studentsCount: students.length,
      feesCount: fees.length,
      attendanceCount: attendance.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agaram-agent-backup-${getTodayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("Backup JSON download ஆயிடுச்சு!");
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || "{}"));
        if (data.links) saveLinks({ ...DEFAULT_AGENT_LINKS, ...data.links });
        if (Array.isArray(data.enquiries)) {
          setEnquiries(data.enquiries);
          localStorage.setItem(ENQUIRIES_STORAGE_KEY, JSON.stringify(data.enquiries));
        }
        if (data.callChecklist) {
          setCallChecklist(data.callChecklist);
          localStorage.setItem(CALL_CHECKLIST_KEY, JSON.stringify(data.callChecklist));
        }
        showToast("Backup மீட்டெடுக்கப்பட்டது!");
      } catch {
        showToast("Backup JSON file சரியில்லை.");
      }
    };
    reader.readAsText(file, "utf-8");
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) {
      showToast("Browser menu-இல் 'Add to Home Screen' / 'Install App' தேர்வு செய்யுங்க.");
      return;
    }
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } catch {}
    setInstallPrompt(null);
  };

  const monthlyReportText = `AGARAM DHINES ONLINE ACADEMY — மாதாந்த அறிக்கை\nதேதி: ${new Date().toLocaleDateString(
    "en-GB"
  )}\n\n• மொத்த மாணவர்கள்: ${stats.totalStudents}\n• பணியாளர்கள்: ${
    staffs.length
  }\n• கட்டணம் செலுத்தியவை: ${stats.paidCount} (LKR ${stats.totalPaidAmount.toLocaleString()})\n• நிலுவை கட்டணங்கள்: ${
    stats.pendingCount
  } (LKR ${stats.totalPendingAmount.toLocaleString()})\n• இன்றைய வருகை பதிவுகள்: ${
    stats.todayAttCount
  } (வந்தோர்: ${stats.todayPresent})\n• கால அட்டவணை வகுப்புகள்: ${timetable.length}`;

  const maxWeekBar = Math.max(1, ...stats.weeklyCounts);
  const todayIdx = new Date().getDay();

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Sparkles className="h-6 w-6 text-amber-500" />
            அகரம் AI ஏஜென்ட்
          </h1>
          <p className="text-sm text-slate-500">
            Agaram Dhines Online Academy • குரல் &amp; நிர்வாக AI உதவியாளர்
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAcademyData}
            disabled={dataLoading}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${dataLoading ? "animate-spin" : ""}`} />
            புதுப்பி
          </button>
          <button
            type="button"
            onClick={handleInstallPwa}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm hover:brightness-105"
          >
            <Download className="h-3.5 w-3.5" />
            App Install பண்ணுங்க
          </button>
        </div>
      </div>

      {/* Minimal v16 Hologram Voice Stage FIRST */}
      <AgaramHologramStage
        mode={mode}
        liveActive={liveActive}
        latestReply={latestReply}
        transcript={transcript}
        messages={messages}
        inputText={inputText}
        isMuted={isMuted}
        isLoading={isLoading}
        greetingPlaying={greetingPlaying}
        onInputChange={setInputText}
        onAskSubmit={askAgent}
        onToggleLiveMic={handleToggleLiveMic}
        onStopAll={handleStopAll}
        onToggleMute={() => {
          setIsMuted((prev) => {
            const next = !prev;
            if (next) stopSpeechAndAudio();
            return next;
          });
        }}
        onPlayGreeting={handlePlayGreeting}
        onTestVoice={handleTestVoice}
      />

      {/* Clean Pill Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${
              activeTab === t.id
                ? "bg-slate-900 text-amber-300 shadow"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: முகப்பு (Home Summary + Next Class + Weekly Bars) */}
      {activeTab === "home" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900">{stats.totalStudents}</div>
                  <div className="text-xs font-semibold text-slate-500">மொத்த மாணவர்கள்</div>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <DollarSign className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900">{stats.paidCount}</div>
                  <div className="text-xs font-semibold text-slate-500">கட்டணம் செலுத்தியவை</div>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900">{stats.pendingCount}</div>
                  <div className="text-xs font-semibold text-slate-500">நிலுவை கட்டணங்கள்</div>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900">
                    {stats.todayClasses.length}
                  </div>
                  <div className="text-xs font-semibold text-slate-500">இன்றைய வகுப்புகள்</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Next Class Card */}
            <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-amber-700 uppercase">
                <Clock className="h-4 w-4" />
                அடுத்த வகுப்பு / Next Class
              </div>
              {stats.todayClasses.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {stats.todayClasses.slice(0, 3).map((cls, i) => (
                    <div
                      key={cls.id || i}
                      className="rounded-xl border border-amber-200/70 bg-white px-4 py-3"
                    >
                      <div className="font-bold text-slate-900">
                        {cls.subject || cls.title || "தமிழ் வகுப்பு"}{" "}
                        {cls.grade ? `• ${cls.grade}` : ""}
                      </div>
                      <div className="text-xs text-slate-600">
                        {cls.day || ""} {cls.time || cls.startTime || ""}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  இன்று கால அட்டவணையில் வகுப்புகள் பதிவாகவில்லை.{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("timetable")}
                    className="font-bold text-blue-700 underline"
                  >
                    கால அட்டவணை பார்க்கவும்
                  </button>
                </p>
              )}
            </div>

            {/* Weekly Class Distribution Bars */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-slate-700 uppercase">
                <BarChart3 className="h-4 w-4 text-blue-600" />
                வார வகுப்பு எண்ணிக்கை
              </div>
              <div className="mt-4 grid grid-cols-7 items-end gap-2">
                {WEEK_DAYS_TA.map((label, i) => {
                  const count = stats.weeklyCounts[i];
                  const pct = Math.max(10, Math.round((count / maxWeekBar) * 100));
                  const isToday = i === todayIdx;
                  return (
                    <div key={label} className="text-center">
                      <div className="flex h-24 items-end justify-center rounded-xl bg-slate-50 p-1.5">
                        <div
                          className={`w-full max-w-[32px] rounded-t-lg transition-all ${
                            isToday ? "bg-amber-400" : "bg-blue-500"
                          }`}
                          style={{ height: `${count > 0 ? pct : 8}%` }}
                        />
                      </div>
                      <div className="mt-1 text-xs font-extrabold text-slate-800">{count}</div>
                      <div
                        className={`text-[11px] font-bold ${
                          isToday ? "text-amber-600" : "text-slate-500"
                        }`}
                      >
                        {label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: கால அட்டவணை (Timetable + Live Links) */}
      {activeTab === "timetable" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-extrabold text-slate-900">கால அட்டவணை / Timetable</h2>
          {timetable.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
              இன்னும் கால அட்டவணை வகுப்புகள் சேர்க்கப்படவில்லை.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {timetable.map((t, i) => (
                <div
                  key={t.id || i}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="font-bold text-slate-900">
                    {t.subject || t.title || "தமிழ் வகுப்பு"}
                  </div>
                  <div className="mt-1 text-sm text-slate-600">
                    {t.day || t.weekDay || "—"} • {t.time || t.startTime || "—"}
                    {t.endTime ? ` - ${t.endTime}` : ""}
                  </div>
                  {t.grade && (
                    <div className="mt-1 text-xs font-semibold text-blue-700">{t.grade}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {zoomLinks.length > 0 && (
            <div className="pt-3">
              <h3 className="mb-2 text-base font-bold text-slate-800">நேரலை Zoom வகுப்புகள்</h3>
              <div className="space-y-2">
                {zoomLinks.map((z, i) => (
                  <div
                    key={z.id || i}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-3 text-sm"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {z.title || z.subject || "Zoom வகுப்பு"}
                      </div>
                      <div className="text-xs text-slate-600">
                        {z.grade || ""} {z.time || z.date || ""}
                      </div>
                    </div>
                    {z.url && (
                      <a
                        href={z.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        திற <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: மாணவர் (Students + LMS CSV Import) */}
      {activeTab === "students" && (
        <div className="space-y-5">
          {/* LMS CSV Import Card */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                  <FileSpreadsheet className="h-5 w-5 text-blue-600" />
                  LMS மாணவர் CSV Import
                </h2>
                <p className="text-xs text-slate-600">
                  English / தமிழ் column பெயர்கள் (Name/பெயர், Grade/தரம், Phone/கைபேசி, Fee/கட்டணம்)
                  ஆதரிக்கப்படும்.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadLmsSample}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-300 bg-white px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50"
              >
                <Download className="h-3.5 w-3.5" />
                Sample CSV
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-blue-700">
                <Upload className="h-4 w-4" />
                CSV File தேர்வு செய்
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleLmsFile}
                  className="hidden"
                />
              </label>
              {lmsPreview.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={lmsImporting}
                    onClick={handleCommitLmsImport}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {lmsImporting ? "சேமிக்கப்படுகிறது…" : `தரவுத்தளத்தில் சேமி (${lmsPreview.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLmsPreview([])}
                    className="rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-600"
                  >
                    ரத்து செய்
                  </button>
                </>
              )}
            </div>

            {lmsError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                {lmsError}
              </div>
            )}

            {lmsPreview.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-white">
                    <tr>
                      <th className="px-3 py-2">பெயர்</th>
                      <th className="px-3 py-2">தரம்</th>
                      <th className="px-3 py-2">தொலைபேசி</th>
                      <th className="px-3 py-2">கட்டணம்</th>
                      <th className="px-3 py-2">நிலை</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lmsPreview.slice(0, 50).map((r, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-3 py-2 font-semibold">{r.name}</td>
                        <td className="px-3 py-2">{r.className || "—"}</td>
                        <td className="px-3 py-2">{r.phone || "—"}</td>
                        <td className="px-3 py-2">{r.fee ? `LKR ${r.fee}` : "—"}</td>
                        <td className="px-3 py-2 font-bold">
                          {r.status === "new" ? (
                            <span className="text-emerald-700">புதியவர்</span>
                          ) : r.status === "update" ? (
                            <span className="text-blue-700">புதுப்பிப்பு</span>
                          ) : (
                            <span className="text-amber-700">நகல்</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {lmsSkipped > 0 && (
                  <div className="border-t border-slate-100 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    பெயர் இல்லாத {lmsSkipped} வரிசைகள் தவிர்க்கப்பட்டன.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live Students Directory */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-slate-900">
                மாணவர்கள் ({filteredStudents.length})
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="பெயர், தரம், தொலைபேசி தேடு…"
                  className="w-full rounded-full border border-slate-300 bg-slate-50 py-2 pr-4 pl-9 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                பொருந்தும் மாணவர்கள் யாரும் இல்லை.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-900 text-white">
                    <tr>
                      <th className="px-4 py-2.5">பெயர்</th>
                      <th className="px-4 py-2.5">தரம்</th>
                      <th className="px-4 py-2.5">தொலைபேசி</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.slice(0, 100).map((s, i) => (
                      <tr key={s.id || i} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          {getStudentName(s)}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{getStudentGrade(s) || "—"}</td>
                        <td className="px-4 py-2.5 text-slate-600">{getStudentPhone(s) || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: கட்டணம் (Fees + WhatsApp reminder copy) */}
      {activeTab === "fees" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-slate-900">கட்டண விபரம் / Fees</h2>
            <div className="flex gap-3 text-xs font-bold">
              <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700">
                வசூல்: LKR {stats.totalPaidAmount.toLocaleString()} ({stats.paidCount})
              </span>
              <span className="rounded-full bg-rose-50 px-3 py-1.5 text-rose-700">
                நிலுவை: LKR {stats.totalPendingAmount.toLocaleString()} ({stats.pendingCount})
              </span>
            </div>
          </div>

          {stats.pendingFees.length === 0 ? (
            <p className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-6 text-center text-sm font-semibold text-emerald-700">
              நிலுவை கட்டணங்கள் எதுவும் இல்லை! 🎉
            </p>
          ) : (
            <div className="space-y-2.5">
              {stats.pendingFees.slice(0, 60).map((f, i) => {
                const name = String(f.studentName || f.name || "மாணவர்");
                const amt = Number(f.amount) || 0;
                const reminder = `வணக்கம் ${name} பெற்றோரே!\nAGARAM DHINES ONLINE ACADEMY-இன் ${
                  f.month || "மாத"
                } வகுப்பு கட்டணம் LKR ${amt.toLocaleString()} நிலுவையில் உள்ளது. தயவுசெய்து செலுத்தி ரசீதை அனுப்பவும். நன்றி! — ${
                  links.whatsapp
                }`;
                return (
                  <div
                    key={f.id || i}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/40 px-4 py-3"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{name}</div>
                      <div className="text-xs text-slate-600">
                        {f.grade || ""} • LKR {amt.toLocaleString()} • {f.month || "நிலுவை"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(reminder, `${name} WhatsApp reminder copy ஆயிடுச்சு!`)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      WhatsApp Draft
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: வருகை (Attendance + Zoom Participants CSV Import) */}
      {activeTab === "attendance" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <CheckCircle2 className="h-5 w-5 text-indigo-600" />
              Zoom Participants CSV Import
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Zoom-இலிருந்து download செய்த CSV file-ஐ upload பண்ணுங்க — host பெயர்
              (“Agaram Dhines Online Academy”) தானாகத் தவிர்க்கப்படும்.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">வகுப்பு தேதி</label>
                <input
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  தரம் / வகுப்பு (விருப்பம்)
                </label>
                <input
                  type="text"
                  value={attClassFilter}
                  onChange={(e) => setAttClassFilter(e.target.value)}
                  placeholder="எ.கா: Grade 10"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  எதிர்பார்க்கும் நேரம் (நிமிடம்)
                </label>
                <input
                  type="number"
                  min={10}
                  value={attExpectedMin}
                  onChange={(e) => setAttExpectedMin(Number(e.target.value) || 60)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-indigo-700">
                <Upload className="h-4 w-4" />
                Zoom CSV Upload
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleZoomFile}
                  className="hidden"
                />
              </label>
              {zoomRows.length > 0 && (
                <button
                  type="button"
                  disabled={zoomSaving}
                  onClick={handleSaveZoomAttendance}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {zoomSaving
                    ? "சேமிக்கப்படுகிறது…"
                    : `பொருந்திய வருகை சேமி (${zoomRows.filter((r) => r.match).length})`}
                </button>
              )}
            </div>

            {zoomError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                {zoomError}
              </div>
            )}

            {zoomRows.length > 0 && (
              <div className="mt-4 space-y-2">
                {zoomSkippedHost > 0 && (
                  <div className="text-xs font-semibold text-indigo-700">
                    Host வரிசைகள் தவிர்க்கப்பட்டன: {zoomSkippedHost}
                  </div>
                )}
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900 text-white">
                      <tr>
                        <th className="px-3 py-2">Zoom பெயர்</th>
                        <th className="px-3 py-2">பொருந்திய மாணவர்</th>
                        <th className="px-3 py-2">நேரம் (நிமிடம்)</th>
                        <th className="px-3 py-2">நிலை</th>
                      </tr>
                    </thead>
                    <tbody>
                      {zoomRows.map((r, i) => (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="px-3 py-2 font-semibold">{r.p.name}</td>
                          <td className="px-3 py-2">
                            {r.match ? (
                              <span className="font-bold text-emerald-700">
                                {getStudentName(r.match)}
                              </span>
                            ) : (
                              <span className="text-rose-600">பொருந்தவில்லை</span>
                            )}
                          </td>
                          <td className="px-3 py-2">{r.p.duration || "—"}</td>
                          <td className="px-3 py-2">
                            {r.lowStay ? (
                              <span className="font-bold text-amber-700">குறைந்த நேரம்</span>
                            ) : r.match ? (
                              <span className="font-bold text-emerald-700">OK</span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">இன்றைய வருகை சுருக்கம்</h2>
            <p className="mt-1 text-sm text-slate-600">
              மொத்த வருகைப் பதிவுகள்: <b>{attendance.length}</b> • இன்று ({getTodayIso()}):{" "}
              <b>{stats.todayAttCount}</b> (வந்தோர்: <b>{stats.todayPresent}</b>)
            </p>
          </div>
        </div>
      )}

      {/* TAB: செய்தி (Message & Post Draft Generator) */}
      {activeTab === "messages" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
            <MessageSquare className="h-5 w-5 text-blue-600" />
            செய்தி / Post Draft தயார் செய்
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">செய்தி வகை</label>
              <select
                value={draftType}
                onChange={(e) => setDraftType(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="reminder">WhatsApp வகுப்பு நினைவூட்டல்</option>
                <option value="youtube">YouTube பதிவு வீடியோ அறிவிப்பு</option>
                <option value="cancelled">வகுப்பு ஒத்திவைப்பு அறிவிப்பு</option>
                <option value="homework">வீட்டுப்பாடம் (Homework)</option>
                <option value="facebook">Facebook Post Draft</option>
                <option value="website">Website Post Draft</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">வகுப்பு பெயர்</label>
              <input
                type="text"
                value={draftClassName}
                onChange={(e) => setDraftClassName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              கூடுதல் குறிப்பு (விருப்பம்)
            </label>
            <textarea
              rows={3}
              value={draftDetail}
              onChange={(e) => setDraftDetail(e.target.value)}
              placeholder="நேரம், பாடம் அல்லது சிறப்பு அறிவிப்பை இங்க எழுதுங்க…"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={generateDraft}
              className="rounded-full bg-blue-600 px-5 py-2 text-sm font-bold text-white shadow hover:bg-blue-700"
            >
              Draft உருவாக்கு
            </button>
            {draftOutput && (
              <button
                type="button"
                onClick={() => copyText(draftOutput, "செய்தி Draft copy ஆயிடுச்சு!")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" />
                Copy
              </button>
            )}
          </div>
          {draftOutput && (
            <textarea
              readOnly
              rows={8}
              value={draftOutput}
              className="w-full rounded-xl border border-blue-200 bg-blue-50/40 p-4 text-sm whitespace-pre-wrap text-slate-800"
            />
          )}
        </div>
      )}

      {/* TAB: அறிக்கை (Monthly Report) */}
      {activeTab === "reports" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-slate-900">மாதாந்த அறிக்கை / Monthly Report</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copyText(monthlyReportText, "அறிக்கை copy ஆயிடுச்சு!")}
                className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          </div>
          <pre className="rounded-xl border border-slate-200 bg-slate-50 p-5 font-sans text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
            {monthlyReportText}
          </pre>
        </div>
      )}

      {/* TAB: அழைப்பு (Call Agent + Checklist + Enquiry Log + Campaign Preview) */}
      {activeTab === "call" && (
        <div className="space-y-5">
          {/* 4-Step Checklist */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
              <Phone className="h-5 w-5 text-emerald-600" />
              Call Agent அமைப்பு Checklist
            </h2>
            <div className="mt-4 space-y-2.5">
              {CALL_CHECKLIST_STEPS.map((st) => (
                <label
                  key={st.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(callChecklist[st.id])}
                    onChange={() => toggleChecklist(st.id)}
                    className="mt-1 h-4 w-4 accent-emerald-600"
                  />
                  <div>
                    <div className="text-sm font-bold text-slate-900">{st.title}</div>
                    <div className="text-xs text-slate-600">{st.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Call Campaign Preview */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 p-6 text-white shadow-xl">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-xl font-extrabold">
                  <PhoneCall className="h-5 w-5 text-amber-300" />
                  Call Campaign Preview (ஒத்திகை மட்டுமே)
                </h3>
                <p className="mt-1 text-xs text-sky-200">
                  இது UI ஒத்திகை மட்டுமே — உண்மையான தொலைபேசி அழைப்புகள் எதுவும் செய்யப்படாது.
                </p>
              </div>
              <div className="flex gap-2">
                {([1, 5, 10] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCampaignSize(n)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      campaignSize === n
                        ? "bg-amber-400 text-slate-950"
                        : "border border-white/25 bg-white/10 text-white"
                    }`}
                  >
                    {n} ஒரே நேரத்தில்
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={campaignRunning}
              onClick={startCampaignPreview}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:opacity-60"
            >
              {campaignRunning
                ? "ஒத்திகை நடைபெறுகிறது…"
                : `Campaign Preview தொடங்கு (${campaignSize} அழைப்புகள்)`}
            </button>

            {campaignCards.length > 0 && (
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {campaignCards.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`relative flex h-10 w-10 items-center justify-center rounded-full font-extrabold ${
                          c.status === "talking"
                            ? "bg-emerald-600"
                            : c.status === "noans"
                            ? "bg-slate-600"
                            : "agaram-call-ring bg-blue-600"
                        }`}
                      >
                        {c.name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-white">{c.name}</div>
                        <div className="text-xs text-sky-200">{c.phone}</div>
                      </div>
                      <span className="text-xs font-bold text-sky-100">{c.elapsed}s</span>
                    </div>
                    <div className="mt-3 text-xs font-bold">
                      {c.status === "ringing" && (
                        <span className="text-amber-300">ரிங் ஆகுது…</span>
                      )}
                      {c.status === "talking" && (
                        <span className="text-emerald-300">பேசுது (Preview)…</span>
                      )}
                      {c.status === "done" && (
                        <span className="text-green-200">முடிந்தது (Preview)</span>
                      )}
                      {c.status === "noans" && (
                        <span className="text-slate-300">பதில் இல்லை</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Enquiry Log */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-lg font-extrabold text-slate-900">Enquiry Log</h3>
            <form onSubmit={addEnquiry} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                placeholder="பெயர்"
                value={enqName}
                onChange={(e) => setEnqName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="தொலைபேசி"
                value={enqPhone}
                onChange={(e) => setEnqPhone(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="தரம்"
                value={enqGrade}
                onChange={(e) => setEnqGrade(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-amber-300"
              >
                சேர்
              </button>
            </form>
            <input
              type="text"
              placeholder="குறிப்பு (விருப்பம்)"
              value={enqNote}
              onChange={(e) => setEnqNote(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            {enquiries.length > 0 && (
              <div className="mt-4 space-y-2">
                {enquiries.map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{q.name}</span> ({q.grade}) •{" "}
                      <span className="text-slate-600">{q.phone || "—"}</span>
                      {q.note && <div className="text-xs text-slate-500">{q.note}</div>}
                    </div>
                    <span className="text-xs text-slate-400">{q.createdAt}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: அமைப்பு (Settings, Links & Backup) */}
      {activeTab === "settings" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
              <Settings className="h-5 w-5 text-slate-700" />
              அமைப்பு &amp; Academy Links
            </h2>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setAutoSpeak((prev) => !prev)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold ${
                  autoSpeak
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-300 bg-white text-slate-700"
                }`}
              >
                {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                தானாகப் பேசுதல்: {autoSpeak ? "On" : "Off"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessages([
                    {
                      id: `w_${Date.now()}`,
                      role: "assistant",
                      text: DEFAULT_GREETING,
                      timestamp: new Date().toISOString(),
                    },
                  ]);
                  showToast("உரையாடல் அழிக்கப்பட்டது!");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700"
              >
                <Trash2 className="h-4 w-4" />
                உரையாடலை அழி
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {(
                [
                  ["lms", "LMS URL"],
                  ["website", "Website URL"],
                  ["facebook", "Facebook URL"],
                  ["youtube", "YouTube URL"],
                  ["zoom", "Default Zoom URL"],
                  ["whatsapp", "WhatsApp எண்"],
                ] as Array<[keyof AgentLinksConfig, string]>
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-xs font-bold text-slate-700">{label}</label>
                  <input
                    type="text"
                    value={links[key]}
                    onChange={(e) => setLinks((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => saveLinks(links)}
                className="rounded-full bg-slate-900 px-5 py-2 text-xs font-bold text-amber-300"
              >
                Links சேமி
              </button>
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-300 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700"
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON Export
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">
                <Upload className="h-3.5 w-3.5" />
                Backup JSON Import
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB: விளக்கம் (7-step Tamil Help Guide) */}
      {activeTab === "help" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
            <HelpCircle className="h-5 w-5 text-amber-500" />
            பயன்படுத்தும் வழிமுறை / 7-Step Guide
          </h2>
          {HELP_STEPS.map((st) => (
            <div
              key={st.n}
              className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 font-extrabold text-slate-950">
                {st.n}
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{st.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{st.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inline Toast Notification (No window.alert) */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-bold text-amber-300 shadow-2xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
