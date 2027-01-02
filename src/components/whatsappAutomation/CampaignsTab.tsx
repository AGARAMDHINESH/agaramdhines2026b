import React, { useMemo, useRef, useState } from "react";
import {
  Send,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Download,
  AlertTriangle,
  ShieldCheck,
  Square,
} from "lucide-react";
import {
  WaApiStatus,
  WaCampaign,
  WaCampaignLog,
  WaContact,
  WaTemplate,
} from "../../types/whatsappAutomation";

interface CampaignsTabProps {
  campaigns: WaCampaign[];
  templates: WaTemplate[];
  contacts: WaContact[];
  apiStatus: WaApiStatus | null;
  onAddCampaign: (c: WaCampaign) => void;
  onUpdateCampaign: (id: string, patch: Partial<WaCampaign>) => void;
  onDeleteCampaign: (id: string) => void;
}

export default function CampaignsTab({
  campaigns,
  templates,
  contacts,
  apiStatus,
  onAddCampaign,
  onUpdateCampaign,
  onDeleteCampaign,
}: CampaignsTabProps) {
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"template" | "text">("text");
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [messageText, setMessageText] = useState("");
  const [selectedTag, setSelectedTag] = useState("ALL");
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [bulkConfirmed, setBulkConfirmed] = useState(false);

  // Anti-ban safe batch sending (default: pause 15s after every 5 messages)
  const [batchSize, setBatchSize] = useState(5);
  const [batchPauseSec, setBatchPauseSec] = useState(15);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [pauseSecondsLeft, setPauseSecondsLeft] = useState(0);
  const stopRequestedRef = useRef(false);

  const waitWithCountdown = async (totalSeconds: number, showPause: boolean) => {
    for (let s = totalSeconds; s > 0; s--) {
      if (stopRequestedRef.current) break;
      if (showPause) {
        setPauseSecondsLeft(s);
        setProgressText(
          `பாதுகாப்பு இடைவேளை: அடுத்த தொகுதிக்கு ${s} வினாடி காத்திருக்கிறது...`
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (showPause) setPauseSecondsLeft(0);
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    contacts.forEach((c) => c.tags.forEach((t) => set.add(t)));
    return ["ALL", ...Array.from(set).sort()];
  }, [contacts]);

  const targetContacts = useMemo(() => {
    return contacts.filter(
      (c) => c.status === "ACTIVE" && (selectedTag === "ALL" || c.tags.includes(selectedTag))
    );
  }, [contacts, selectedTag]);

  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!apiStatus?.configured) {
      setStatusMsg(
        "முதலில் HTGWA Cloud API-ஐ Vercel Environment Variables-இல் இணைக்கவும் (HTGWA API & Inbox tab-ஐ பார்க்கவும்)."
      );
      return;
    }
    if (!bulkConfirmed) {
      setStatusMsg("Bulk செய்திகளை அனுப்புவதற்கு முன் கீழே உள்ள உறுதிப்படுத்தல் பெட்டியைத் தேர்வு செய்யவும்.");
      return;
    }
    if (!name.trim()) {
      setStatusMsg("பிரச்சாரத்திற்கு ஒரு பெயர் கொடுக்கவும்.");
      return;
    }
    if (targetContacts.length === 0) {
      setStatusMsg("தேர்ந்தெடுத்த குழுவில் அனுப்பத் தொடர்புகள் எதுவும் இல்லை.");
      return;
    }

    const chosenTemplate = templates.find((t) => t.id === templateId);
    if (mode === "template" && !chosenTemplate) {
      setStatusMsg("ஒரு Template-ஐத் தேர்ந்தெடுக்கவும்.");
      return;
    }
    if (mode === "text" && !messageText.trim()) {
      setStatusMsg("அனுப்ப வேண்டிய செய்தியைத் தட்டச்சு செய்யவும்.");
      return;
    }

    const campId = `camp_${Date.now()}`;
    const newCamp: WaCampaign = {
      id: campId,
      name: name.trim(),
      mode,
      templateId: mode === "template" ? templateId : undefined,
      messageText: mode === "text" ? messageText.trim() : undefined,
      targetTags: selectedTag === "ALL" ? ["ALL"] : [selectedTag],
      status: "SENDING",
      createdAt: new Date().toISOString(),
      sentCount: 0,
      deliveredCount: 0,
      readCount: 0,
      failedCount: 0,
      logs: [],
    };
    onAddCampaign(newCamp);
    setExpandedId(campId);
    setSending(true);
    stopRequestedRef.current = false;
    setProgressPct(0);
    setPauseSecondsLeft(0);
    setProgressText(`0/${targetContacts.length} அனுப்பப்படுகிறது...`);

    const logs: WaCampaignLog[] = [];
    let sent = 0;
    let failed = 0;
    let stoppedEarly = false;

    for (let idx = 0; idx < targetContacts.length; idx++) {
      if (stopRequestedRef.current) {
        stoppedEarly = true;
        break;
      }

      const c = targetContacts[idx];
      setProgressText(
        `அனுப்புகிறது (${idx + 1}/${targetContacts.length}): ${c.name}...`
      );

      try {
        const payload =
          mode === "template" && chosenTemplate
            ? {
                to: c.phone,
                type: "template",
                templateName: chosenTemplate.name,
                languageCode: chosenTemplate.language || "en_US",
                parameters: chosenTemplate.bodyContent.includes("{{1}}") ? [c.name] : [],
              }
            : {
                to: c.phone,
                type: "text",
                text: messageText.trim().replace(/\{\{1\}\}/g, c.name),
              };

        const resp = await fetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.success) {
          sent++;
          logs.push({
            id: `log_${Date.now()}_${logs.length}`,
            recipientPhone: c.phone,
            recipientName: c.name,
            status: "SENT",
            messageId: data.messageId || null,
            timestamp: new Date().toISOString(),
          });
        } else {
          failed++;
          logs.push({
            id: `log_${Date.now()}_${logs.length}`,
            recipientPhone: c.phone,
            recipientName: c.name,
            status: "FAILED",
            error: data?.error || `HTTP ${resp.status}`,
            timestamp: new Date().toISOString(),
          });
        }
      } catch {
        failed++;
        logs.push({
          id: `log_${Date.now()}_${logs.length}`,
          recipientPhone: c.phone,
          recipientName: c.name,
          status: "FAILED",
          error: "Network error",
          timestamp: new Date().toISOString(),
        });
      }

      const doneCount = idx + 1;
      setProgressPct(Math.round((doneCount / targetContacts.length) * 100));
      onUpdateCampaign(campId, {
        sentCount: sent,
        failedCount: failed,
        logs: [...logs],
      });

      // Pause safely after every batch (default: every 5 messages) unless finished
      const hasMore = doneCount < targetContacts.length;
      if (hasMore && !stopRequestedRef.current) {
        if (doneCount % batchSize === 0) {
          await waitWithCountdown(batchPauseSec, true);
        } else {
          // Small natural gap between messages inside the same batch
          await new Promise((resolve) => setTimeout(resolve, 1800));
        }
      }
    }

    onUpdateCampaign(campId, {
      status: !stoppedEarly && failed === 0 ? "COMPLETED" : "PARTIAL",
      sentCount: sent,
      failedCount: failed,
      logs,
    });
    setSending(false);
    setPauseSecondsLeft(0);
    setProgressText(null);
    setBulkConfirmed(false);
    setName("");
    setMessageText("");
    setStatusMsg(
      stoppedEarly
        ? `நிறுத்தப்பட்டது: ${sent} அனுப்பப்பட்டது, ${failed} தோல்வி (மீதமுள்ளவை அனுப்பப்படவில்லை).`
        : `முடிந்தது: ${sent} அனுப்பப்பட்டது, ${failed} தோல்வி.`
    );
  };

  const exportLogsCsv = (c: WaCampaign) => {
    const rows = [
      "Name,Phone,Status,MessageId,Error,Time",
      ...c.logs.map((l) =>
        [l.recipientName, l.recipientPhone, l.status, l.messageId || "", l.error || "", l.timestamp]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${c.name.replace(/[^a-z0-9_-]+/gi, "_")}-logs.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* New Campaign Form */}
      <form
        onSubmit={handleLaunchCampaign}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">
            புதிய Bulk WhatsApp பிரச்சாரம்
          </h3>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            இலக்கு: {targetContacts.length} எண்கள்
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">பிரச்சாரப் பெயர்</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="எ.கா. Grade 10 Zoom Reminder"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">குழு (Target Tag)</label>
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t === "ALL" ? "அனைத்துத் தொடர்புகளும்" : t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">செய்தி வகை</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "template" | "text")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="text">Text Message (24h window)</option>
              <option value="template">Meta Approved Template</option>
            </select>
          </div>
        </div>

        {mode === "template" ? (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Template தேர்வு செய்
            </label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.language} • {t.status})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              செய்தி (பெயரைத் தானாகச் சேர்க்க {"{{1}}"} பயன்படுத்தலாம்)
            </label>
            <textarea
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="வணக்கம் {{1}}, இன்று இரவு 7:00 மணிக்கு தமிழ் வகுப்பு நடைபெறும். மறக்காமல் இணைந்து கொள்ளுங்கள்!"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        {mode === "template" && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>கட்டண எச்சரிக்கை:</strong> 24 மணி நேர சாளரத்திற்கு வெளியே அனுப்பப்படும்{" "}
              <strong>Template செய்திகளுக்கு</strong> (கட்டண / வகுப்பு நினைவூட்டல்கள்) Meta கட்டணம்
              வசூலிக்கப்படலாம். அனுப்பும் முன் பெறுநர் எண்ணிக்கையைச் சரிபார்க்கவும்.
            </span>
          </div>
        )}

        {/* Anti-Ban Safe Batch Interval Settings */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-xs text-emerald-950">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-bold">பாதுகாப்பு இடைவேளை (Anti-Ban Batch Sending)</p>
                <p className="text-[11px] text-emerald-800">
                  ஒவ்வொரு <strong>{batchSize} செய்திகளுக்கும்</strong> பிறகு{" "}
                  <strong>{batchPauseSec} வினாடி</strong> தானாகவே இடைவேளை விட்டு அனுப்பப்படும்
                  (அடுத்தடுத்த செய்திகளுக்கு இடையிலும் ~1.8 வினாடி இடைவெளி).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 font-semibold text-emerald-900">
                தொகுதி:
                <select
                  value={batchSize}
                  disabled={sending}
                  onChange={(e) => setBatchSize(Number(e.target.value))}
                  className="rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none disabled:opacity-60"
                >
                  <option value={3}>3 செய்தி</option>
                  <option value={5}>5 செய்தி (பரிந்துரை)</option>
                  <option value={10}>10 செய்தி</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5 font-semibold text-emerald-900">
                இடைவேளை:
                <select
                  value={batchPauseSec}
                  disabled={sending}
                  onChange={(e) => setBatchPauseSec(Number(e.target.value))}
                  className="rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none disabled:opacity-60"
                >
                  <option value={10}>10 வினாடி</option>
                  <option value={15}>15 வினாடி (பரிந்துரை)</option>
                  <option value={30}>30 வினாடி</option>
                  <option value={60}>60 வினாடி</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={bulkConfirmed}
            disabled={sending}
            onChange={(e) => setBulkConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          <span>
            <strong>{targetContacts.length} எண்களுக்கு</strong>{" "}
            {mode === "template" ? "HTGWA Template" : "Text"} செய்தியை{" "}
            <strong>{batchSize} செய்திக்கு ஒருமுறை {batchPauseSec} வினாடி இடைவேளையுடன்</strong>{" "}
            அனுப்புவதை நான் உறுதிப்படுத்துகிறேன்.
          </span>
        </label>

        {sending && (
          <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2 font-bold text-blue-900">
              <span>{progressText || "அனுப்புகிறது..."}</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200">
              <div
                className={`h-full transition-all duration-300 ${
                  pauseSecondsLeft > 0 ? "bg-amber-500" : "bg-emerald-600"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-blue-800">
              இந்த browser பக்கத்தை மூட வேண்டாம்; அனைத்தும் பாதுகாப்பாக முடிந்ததும் அறிவிக்கப்படும்.
            </p>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800">
            {statusMsg}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {sending && (
            <button
              type="button"
              onClick={() => {
                stopRequestedRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700"
            >
              <Square className="h-3.5 w-3.5" /> நிறுத்து
            </button>
          )}
          <button
            type="submit"
            disabled={sending || !bulkConfirmed}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {sending ? "அனுப்புகிறது..." : `உறுதி செய்து அனுப்பு (${targetContacts.length})`}
          </button>
        </div>
      </form>

      {/* Campaign History */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">பிரச்சார வரலாறு & Delivery Logs</h3>
        {campaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-sm text-slate-500">
            இன்னும் பிரச்சார வரலாறு எதுவும் இல்லை.
          </div>
        ) : (
          campaigns.map((c) => (
            <div
              key={c.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div
                  className="flex-1 cursor-pointer"
                  onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{c.name}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        c.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-700"
                          : c.status === "PARTIAL"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    குழு: {c.targetTags.join(", ")} • அனுப்பியது:{" "}
                    <strong className="text-emerald-700">{c.sentCount}</strong> • தோல்வி:{" "}
                    <strong className="text-rose-600">{c.failedCount}</strong> •{" "}
                    {new Date(c.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {c.logs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => exportLogsCsv(c)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                      title="Logs CSV"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteCampaign(c.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="நீக்கு"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {expandedId === c.id && c.logs.length > 0 && (
                <div className="border-t border-slate-100 bg-slate-50 p-4">
                  <div className="max-h-60 overflow-y-auto space-y-1.5">
                    {c.logs.map((l) => (
                      <div
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          {l.status === "FAILED" ? (
                            <XCircle className="h-4 w-4 text-rose-500" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          )}
                          <span className="font-semibold text-slate-800">{l.recipientName}</span>
                          <span className="font-mono text-slate-500">{l.recipientPhone}</span>
                        </div>
                        <span className={l.error ? "text-rose-600" : "text-emerald-700 font-semibold"}>
                          {l.error || l.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
