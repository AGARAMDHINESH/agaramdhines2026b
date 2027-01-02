import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Copy,
  RefreshCw,
  Send,
  ShieldCheck,
  Loader2,
  Inbox,
  Trash2,
  AlertTriangle,
  Smartphone,
} from "lucide-react";
import { WaApiStatus, WaInboxMessage } from "../../types/whatsappAutomation";

interface ApiSettingsTabProps {
  apiStatus: WaApiStatus | null;
  onRefreshStatus: () => void;
}

export default function ApiSettingsTab({
  apiStatus,
  onRefreshStatus,
}: ApiSettingsTabProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedAnswerUrl, setCopiedAnswerUrl] = useState(false);

  // Test Send state
  const [sendMode, setSendMode] = useState<"text" | "template">("text");
  const [testPhone, setTestPhone] = useState("");
  const [testText, setTestText] = useState(
    "வணக்கம்! AGARAM DHINES ONLINE ACADEMY HTGWA WhatsApp சோதனைச் செய்தி வெற்றிகரமாக அனுப்பப்பட்டது."
  );
  const [templateName, setTemplateName] = useState("fee_reminder");
  const [templateLang, setTemplateLang] = useState("ta");
  const [templateParam, setTemplateParam] = useState("மாணவர்");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Incoming Inbox state
  const [inbox, setInbox] = useState<WaInboxMessage[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://app-agaramdhines-lk.vercel.app";

  const incomingUrlTemplate = `${origin}/api/htgwa/incoming?secret=YOUR_HTGWA_FLOW_SECRET&number={{contact_number}}&name={{contact_name}}&message={{last_user_message}}`;
  const incomingAnswerUrlTemplate = `${incomingUrlTemplate}&answer={{user_response}}`;

  const loadInbox = useCallback(async () => {
    setLoadingInbox(true);
    setInboxError(null);
    try {
      const resp = await fetch("/api/htgwa/inbox", { cache: "no-store" });
      if (!resp.ok) throw new Error("Inbox load failed");
      const data = await resp.json().catch(() => ({}));
      setInbox(Array.isArray(data?.messages) ? data.messages : []);
    } catch {
      setInboxError("Inbox செய்திகளை ஏற்ற முடியவில்லை.");
    } finally {
      setLoadingInbox(false);
    }
  }, []);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  const handleDeleteInbox = async (id: string) => {
    try {
      const resp = await fetch(`/api/htgwa/inbox?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (resp.ok) {
        setInbox((prev) => prev.filter((m) => m.id !== id));
      }
    } catch {}
  };

  const copyText = async (text: string, type: "main" | "answer") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "main") {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
      } else {
        setCopiedAnswerUrl(true);
        setTimeout(() => setCopiedAnswerUrl(false), 2000);
      }
    } catch {}
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setTesting(true);
    setTestResult(null);
    try {
      const payload =
        sendMode === "template"
          ? {
              to: testPhone,
              type: "template",
              templateName: templateName.trim(),
              languageCode: templateLang.trim() || "ta",
              parameters: templateParam.trim() ? [templateParam.trim()] : [],
            }
          : {
              to: testPhone,
              type: "text",
              text: testText,
            };

      const resp = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        setTestResult({
          ok: true,
          msg: `வெற்றி! HTGWA வழியாக செய்தி அனுப்பப்பட்டது${data.messageId ? ` (ID: ${data.messageId})` : ""}.`,
        });
      } else {
        setTestResult({
          ok: false,
          msg: data?.error || `பிழை ஏற்பட்டது (HTTP ${resp.status}). உங்கள் HTGWA_API_KEY மற்றும் எண்ணைச் சரிபார்க்கவும்.`,
        });
      }
    } catch {
      setTestResult({ ok: false, msg: "சர்வர் இணைப்பில் பிழை ஏற்பட்டது." });
    } finally {
      setTesting(false);
    }
  };

  const envItems = [
    {
      key: "HTGWA_API_KEY",
      ok: Boolean(apiStatus?.hasApiKey),
      note: "கட்டாயம் — HTGWA Dashboard-இல் உள்ள உங்கள் API Key (செய்தி அனுப்ப)",
    },
    {
      key: "HTGWA_FLOW_SECRET",
      ok: Boolean(apiStatus?.hasFlowSecret),
      note: "கட்டாயம் — நீங்கள் உருவாக்கும் ரகசியச் சொல் (பெற்றோர் செய்திகளைப் பாதுகாப்பாகப் பெற)",
    },
    {
      key: "HTGWA_API_BASE_URL",
      ok: true,
      isOptional: true,
      note: `விருப்பம் — Default: ${apiStatus?.baseUrl || "https://metawa.htgbiz.com"}`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Coexistence Safety Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
        <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
        <div className="text-xs leading-relaxed text-blue-950">
          <strong>Coexistence பாதுகாப்பு:</strong> உங்கள் WhatsApp Business app எண் HTGWA Coexistence
          மூலம் அப்படியே பாதுகாப்பாக இருக்கும். எந்த எண்ணையும் நீக்கவோ (Delete) அல்லது மாற்றவோ
          (Migrate) தேவையில்லை.
        </div>
      </div>

      {/* Server-side Env Status Card */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <h3 className="text-sm font-bold text-emerald-950">
                HTGWA Cloud API இணைப்பு நிலை (Server-only)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-emerald-900">
                பாதுகாப்புக்காக <strong>HTGWA_API_KEY</strong> மற்றும்{" "}
                <strong>HTGWA_FLOW_SECRET</strong> மதிப்புகள் ஒருபோதும் இந்தப் பக்கத்திலோ
                browser-இலோ காட்டப்படாது. சேர்க்கப்பட்டுள்ளதா இல்லையா என்ற நிலை மட்டுமே தெரியும்.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshStatus}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> புதுப்பி
          </button>
        </div>

        <div className="mt-4 divide-y divide-emerald-100 rounded-xl border border-emerald-200 bg-white">
          {envItems.map((it) => (
            <div
              key={it.key}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <div>
                <p className="font-mono text-xs font-bold text-slate-900">{it.key}</p>
                <p className="text-[11px] text-slate-500">{it.note}</p>
              </div>
              {it.isOptional ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                  {apiStatus?.hasBaseUrl ? "சேர்க்கப்பட்டது" : "Default தயார்"}
                </span>
              ) : it.ok ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> சேர்க்கப்பட்டது
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600">
                  <XCircle className="h-3.5 w-3.5" /> சேர்க்கப்படவில்லை
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Incoming Endpoint URL for HTGWA Visual Automation Flow */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900">
          HTGWA Visual Automation Flow — Call API முகவரி (பெற்றோர் செய்திகளைப் பெற)
        </h3>
        <p className="text-xs leading-relaxed text-slate-600">
          HTGWA-இல் நேரடி webhook இல்லை என்பதால், உங்கள் Visual Automation Flow-இல் உள்ள{" "}
          <strong>Call API</strong> node-இல் கீழே உள்ள URL-ஐ ஒட்டி,{" "}
          <code>YOUR_HTGWA_FLOW_SECRET</code> என்ற இடத்தில் மட்டும் Vercel-இல் நீங்கள் சேர்த்த ரகசியச்
          சொல்லை மாற்றவும். பதில் JSON-இல் <code>reply</code> மற்றும் <code>action</code> வரும்.
        </p>

        <div className="space-y-2">
          <p className="text-[11px] font-bold text-slate-700">1. சாதாரண செய்திக்கு (GET / POST):</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-semibold text-slate-800">
              {incomingUrlTemplate}
            </code>
            <button
              type="button"
              onClick={() => copyText(incomingUrlTemplate, "main")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Copy className="h-3.5 w-3.5" /> {copiedUrl ? "நகலெடுக்கப்பட்டது!" : "Copy"}
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-bold text-slate-700">
            2. Flow கேள்வி கேட்ட பின் பதில் பெற (<code>answer</code> உடன்):
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-semibold text-slate-800">
              {incomingAnswerUrlTemplate}
            </code>
            <button
              type="button"
              onClick={() => copyText(incomingAnswerUrlTemplate, "answer")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" /> {copiedAnswerUrl ? "நகலெடுக்கப்பட்டது!" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      {/* Live Test Send Box */}
      <form
        onSubmit={handleSendTest}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            சோதனைச் செய்தி அனுப்பு (Test Send — 1 எண் மட்டும்)
          </h3>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setSendMode("text")}
              className={`rounded-lg px-3 py-1 transition ${
                sendMode === "text" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-500"
              }`}
            >
              Text (24h)
            </button>
            <button
              type="button"
              onClick={() => setSendMode("template")}
              className={`rounded-lg px-3 py-1 transition ${
                sendMode === "template" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-500"
              }`}
            >
              Template
            </button>
          </div>
        </div>

        {sendMode === "template" && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              24 மணி நேர சாளரத்திற்கு வெளியே அனுப்பப்படும் <strong>Template செய்திகளுக்கு</strong>{" "}
              Meta கட்டணம் வசூலிக்கப்படலாம். அனுப்பும் முன் Template பெயரும் மொழியும் HTGWA-இல் Approve
              ஆனதா எனச் சரிபார்க்கவும்.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">WhatsApp எண்</label>
            <input
              type="text"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="0771234567 அல்லது +9477..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {sendMode === "text" ? (
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">செய்தி</label>
              <input
                type="text"
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Template பெயர்
                </label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="fee_reminder"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">மொழி</label>
                  <input
                    type="text"
                    value={templateLang}
                    onChange={(e) => setTemplateLang(e.target.value)}
                    placeholder="ta"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    {"{{1}}"} மதிப்பு
                  </label>
                  <input
                    type="text"
                    value={templateParam}
                    onChange={(e) => setTemplateParam(e.target.value)}
                    placeholder="பெயர்"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {testResult && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              testResult.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {testResult.msg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={testing || !testPhone.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {testing
              ? "அனுப்புகிறது..."
              : sendMode === "template"
              ? "Template சோதனை அனுப்பு"
              : "சோதனைச் செய்தி அனுப்பு"}
          </button>
        </div>
      </form>

      {/* Incoming Parent Messages Inbox */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Inbox className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-bold text-slate-900">
              வந்த பெற்றோர் செய்திகள் (Incoming Inbox — {inbox.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={loadInbox}
            disabled={loadingInbox}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingInbox ? "animate-spin" : ""}`} />
            புதுப்பி
          </button>
        </div>

        {inboxError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {inboxError}
          </div>
        )}

        {loadingInbox && inbox.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> செய்திகள் ஏற்றப்படுகின்றன...
          </div>
        ) : inbox.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
            இன்னும் எந்தப் பெற்றோர் செய்தியும் வரவில்லை. HTGWA Flow Call API இணைக்கப்பட்டதும்
            அனைத்துச் செய்திகளும் இங்கே தோன்றும்.
          </div>
        ) : (
          <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            {inbox.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{m.name || "பெற்றோர்"}</span>
                    <span className="ml-2 font-mono text-[11px] text-slate-500">{m.number}</span>
                    {m.matchedRuleTitle && (
                      <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {m.matchedRuleTitle}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      {m.receivedAt ? new Date(m.receivedAt).toLocaleString() : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteInbox(m.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="நீக்கு"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 rounded-lg bg-white px-3 py-2 text-slate-800">
                  <strong className="text-slate-500">பெற்றோர்:</strong> {m.message || "(காலி)"}
                </p>
                {m.reply && (
                  <p className="mt-1.5 whitespace-pre-line rounded-lg bg-emerald-50 px-3 py-2 text-emerald-950">
                    <strong className="text-emerald-700">அனுப்பிய பதில்:</strong> {m.reply}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Simple Tamil Vercel Instructions */}
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs leading-relaxed text-slate-700">
        <h3 className="text-sm font-bold text-slate-900">
          Vercel Environment Variables சேர்க்கும் எளிய வழி
        </h3>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            <strong>Vercel</strong> → உங்கள் project (<code>app-agaramdhines-lk</code>) →{" "}
            <strong>Settings</strong> → <strong>Environment Variables</strong> திறக்கவும்.
          </li>
          <li>
            கீழே உள்ள 3 பெயர்களைச் சேர்க்கவும் (Production மற்றும் Preview இரண்டையும் தேர்வு செய்யவும்):{" "}
            <code className="font-bold">HTGWA_API_KEY</code>,{" "}
            <code className="font-bold">HTGWA_API_BASE_URL</code> (மதிப்பு:{" "}
            <code>https://metawa.htgbiz.com</code>),{" "}
            <code className="font-bold">HTGWA_FLOW_SECRET</code> (நீங்கள் உருவாக்கும் ரகசியச் சொல்).
          </li>
          <li>
            சேமித்த பிறகு <strong>Deployments</strong> → சமீபத்திய deployment →{" "}
            <strong>Redeploy</strong> அழுத்தவும்.
          </li>
          <li>
            Redeploy முடிந்ததும் இந்தப் பக்கத்தில் <strong>“புதுப்பி”</strong> அழுத்தினால்
            இரண்டும் <strong>சேர்க்கப்பட்டது</strong> என்று பச்சையாகத் தெரியும்.
          </li>
        </ol>
      </div>
    </div>
  );
}
