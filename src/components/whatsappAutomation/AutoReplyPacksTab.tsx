import React, { useMemo, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Save,
  Mic,
  Square,
  Volume2,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  Download,
  Sparkles,
  CheckCircle2,
  Send,
  RotateCcw,
  Power,
  Loader2,
  Link2,
} from "lucide-react";
import {
  WaAutoReplyRule,
  WaCatalogItem,
  WaReplyButton,
  isSafeHttpUrl,
} from "../../types/whatsappAutomation";
import {
  ACADEMY_GREETING_VOICE_URL,
  matchAutoReplyRule,
} from "../../data/whatsappAutoReplyDefaults";

interface AutoReplyPacksTabProps {
  rules: WaAutoReplyRule[];
  onChangeRules: (next: WaAutoReplyRule[]) => void;
  onSaveToCloud: (next: WaAutoReplyRule[]) => Promise<{ cloudSaved: boolean }>;
}

interface SimMessage {
  id: string;
  sender: "student" | "bot";
  text: string;
  rule?: WaAutoReplyRule;
}

const isSafeMediaSrc = (url?: string): boolean => {
  if (!url) return false;
  if (isSafeHttpUrl(url)) return true;
  if (url.startsWith("data:audio/") || url.startsWith("data:image/")) return true;
  if (url.startsWith("blob:")) return true;
  return false;
};

export default function AutoReplyPacksTab({
  rules,
  onChangeRules,
  onSaveToCloud,
}: AutoReplyPacksTabProps) {
  const [selectedId, setSelectedId] = useState<string>(rules[0]?.id || "");
  const [newKeyword, setNewKeyword] = useState("");
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [newCatalogTitle, setNewCatalogTitle] = useState("");
  const [newCatalogUrl, setNewCatalogUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  // Voice recording & AI TTS generation states
  const [recording, setRecording] = useState(false);
  const [generatingAiVoice, setGeneratingAiVoice] = useState(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [voiceNoteMsg, setVoiceNoteMsg] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  // Live WhatsApp Simulator state
  const [simInput, setSimInput] = useState("");
  const [simMessages, setSimMessages] = useState<SimMessage[]>(() => {
    const welcome = rules.find((r) => r.isWelcomeMenu) || rules[0];
    return welcome
      ? [
          { id: "sim_u_0", sender: "student", text: "வணக்கம்" },
          { id: "sim_b_0", sender: "bot", text: welcome.messageText, rule: welcome },
        ]
      : [];
  });

  const selectedRule = useMemo(
    () => rules.find((r) => r.id === selectedId) || rules[0] || null,
    [rules, selectedId]
  );

  const patchSelected = (patch: Partial<WaAutoReplyRule>) => {
    if (!selectedRule) return;
    const next = rules.map((r) =>
      r.id === selectedRule.id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r
    );
    onChangeRules(next);
  };

  const handleAddRule = () => {
    const id = `rule_${Date.now()}`;
    const newRule: WaAutoReplyRule = {
      id,
      title: "புதிய Auto-Reply விதி",
      badge: "NEW",
      category: "general",
      triggerKeywords: ["info"],
      isActive: true,
      order: rules.length + 1,
      messageText: "வணக்கம்! இங்கே உங்கள் விபரங்களைத் தமிழ் அல்லது ஆங்கிலத்தில் எழுதவும்.",
      voiceUrl: "",
      voiceLabel: "",
      photoUrls: [],
      catalogs: [],
      buttons: [{ id: `btn_${Date.now()}`, label: "மற்ற தரங்கள்", targetRuleId: "welcome_menu" }],
      updatedAt: new Date().toISOString(),
    };
    const next = [...rules, newRule];
    onChangeRules(next);
    setSelectedId(id);
    setSaveBanner(null);
  };

  const handleDeleteRule = (id: string) => {
    if (rules.length <= 1) return;
    const next = rules.filter((r) => r.id !== id);
    onChangeRules(next);
    if (selectedId === id) setSelectedId(next[0]?.id || "");
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveBanner(null);
    const result = await onSaveToCloud(rules);
    setSaving(false);
    setSaveBanner(
      result.cloudSaved
        ? "✅ Cloud Firestore-இல் சேமிக்கப்பட்டது! உங்கள் HTGWA Visual Automation Flow இணைத்ததும் இந்த விதிகள் நேரலையில் தானாகப் பதில் அனுப்பும்."
        : "💾 இந்த browser-இல் சேமிக்கப்பட்டது (பெரிய audio/image URL-களுக்கு public https:// இணைப்பைப் பயன்படுத்தவும்)."
    );
  };

  const handleAddKeyword = () => {
    if (!selectedRule) return;
    const kw = newKeyword.trim().toLowerCase();
    if (!kw || selectedRule.triggerKeywords.includes(kw)) return;
    patchSelected({ triggerKeywords: [...selectedRule.triggerKeywords, kw] });
    setNewKeyword("");
  };

  const handleRemoveKeyword = (kw: string) => {
    if (!selectedRule) return;
    patchSelected({ triggerKeywords: selectedRule.triggerKeywords.filter((k) => k !== kw) });
  };

  const handleAddPhoto = () => {
    if (!selectedRule) return;
    const url = newPhotoUrl.trim();
    if (!isSafeHttpUrl(url)) {
      setVoiceNoteMsg("புகைப்படத்திற்குச் சரியான https:// அல்லது http:// URL கொடுக்கவும்.");
      return;
    }
    patchSelected({ photoUrls: [...selectedRule.photoUrls, url] });
    setNewPhotoUrl("");
    setVoiceNoteMsg(null);
  };

  const handleAddCatalog = () => {
    if (!selectedRule) return;
    const title = newCatalogTitle.trim();
    const url = newCatalogUrl.trim();
    if (!title || !isSafeHttpUrl(url)) {
      setVoiceNoteMsg("கேட்டலாக் பெயர் மற்றும் சரியான https:// PDF URL இரண்டையும் கொடுக்கவும்.");
      return;
    }
    const item: WaCatalogItem = {
      id: `cat_${Date.now()}`,
      title,
      url,
    };
    patchSelected({ catalogs: [...selectedRule.catalogs, item] });
    setNewCatalogTitle("");
    setNewCatalogUrl("");
    setVoiceNoteMsg(null);
  };

  const handleUpdateButton = (idx: number, patch: Partial<WaReplyButton>) => {
    if (!selectedRule) return;
    const nextBtns = selectedRule.buttons.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    patchSelected({ buttons: nextBtns });
  };

  const handleAddButton = () => {
    if (!selectedRule || selectedRule.buttons.length >= 3) return;
    patchSelected({
      buttons: [
        ...selectedRule.buttons,
        { id: `btn_${Date.now()}`, label: "Payment Method", targetRuleId: "payment_methods" },
      ],
    });
  };

  const handleRemoveButton = (idx: number) => {
    if (!selectedRule) return;
    patchSelected({ buttons: selectedRule.buttons.filter((_, i) => i !== idx) });
  };

  // Browser voice recorder
  const startRecording = async () => {
    setVoiceNoteMsg(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceNoteMsg("இந்த browser-இல் குரல் பதிவு ஆதரிக்கப்படவில்லை.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      recordChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setRecordedBlobUrl(url);
        if (selectedRule) {
          patchSelected({
            voiceUrl: url,
            voiceLabel: `${selectedRule.badge} பதிவு செய்த குரல்`,
          });
        }
        setVoiceNoteMsg(
          "குரல் பதிவு செய்யப்பட்டது! Simulator-இல் உடனே கேட்கலாம். Meta WhatsApp-க்கு நேரடியாக அனுப்ப Download செய்து https:// URL-ஆக ஒட்டவும்."
        );
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setVoiceNoteMsg("மைக்ரோஃபோன் அனுமதி கிடைக்கவில்லை — browser settings-இல் Allow செய்யவும்.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const handleUploadAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedRule) return;
    const url = URL.createObjectURL(file);
    setRecordedBlobUrl(url);
    patchSelected({ voiceUrl: url, voiceLabel: file.name });
    setVoiceNoteMsg(
      `"${file.name}" preview-க்கு இணைக்கப்பட்டது. Meta WhatsApp-இல் மாணவர்களுக்குப் போக, file-ஐ உங்கள் website/CDN-இல் upload செய்து https:// URL-ஐ ஒட்டவும்.`
    );
    e.target.value = "";
  };

  const handleGenerateAiVoice = async () => {
    if (!selectedRule || !selectedRule.messageText.trim()) return;
    setGeneratingAiVoice(true);
    setVoiceNoteMsg(null);
    try {
      const cleanText = selectedRule.messageText.replace(/[*_`]/g, "").slice(0, 750);
      const resp = await fetch("/api/agaram-agent/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText, voice: "Kore" }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success && data?.audioBase64) {
        const mime = data.mimeType || "audio/mpeg";
        const dataUrl = `data:${mime};base64,${data.audioBase64}`;
        setRecordedBlobUrl(dataUrl);
        patchSelected({
          voiceUrl: dataUrl,
          voiceLabel: `${selectedRule.badge} AI தமிழ் குரல்`,
        });
        setVoiceNoteMsg(
          "AI தமிழ் பெண் குரல் தயாரானது! கீழே கேட்டுப் பார்த்து, Download செய்து public https:// URL-ஆக இணைக்கலாம்."
        );
      } else {
        setVoiceNoteMsg(data?.error || "இப்போது AI குரல் உருவாக்க முடியவில்லை — Azure Speech key சரிபார்க்கவும்.");
      }
    } catch {
      setVoiceNoteMsg("AI குரல் சேவையை இணைக்க முடியவில்லை.");
    } finally {
      setGeneratingAiVoice(false);
    }
  };

  // Simulator send handler
  const runSimulator = (text: string, targetRuleId?: string) => {
    const clean = text.trim();
    if (!clean) return;
    const matched = matchAutoReplyRule(rules, clean, targetRuleId);
    const studentMsg: SimMessage = {
      id: `sim_u_${Date.now()}`,
      sender: "student",
      text: clean,
    };
    const botMsg: SimMessage = matched
      ? {
          id: `sim_b_${Date.now() + 1}`,
          sender: "bot",
          text: matched.messageText,
          rule: matched,
        }
      : {
          id: `sim_b_${Date.now() + 1}`,
          sender: "bot",
          text: "இந்தச் சொல்லுக்குப் பொருந்தும் Auto-Reply இன்னும் இல்லை.",
        };
    setSimMessages((prev) => [...prev.slice(-10), studentMsg, botMsg]);
    setSimInput("");
  };

  const resetSimulator = () => {
    const welcome = rules.find((r) => r.isWelcomeMenu) || rules[0];
    setSimMessages(
      welcome
        ? [
            { id: `sim_u_${Date.now()}`, sender: "student", text: "வணக்கம்" },
            { id: `sim_b_${Date.now() + 1}`, sender: "bot", text: welcome.messageText, rule: welcome },
          ]
        : []
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Grade Menu, குரல் (Voice), புகைப்படம் &amp; கேட்டலாக் Auto-Reply
          </h3>
          <p className="text-xs text-slate-500">
            மாணவர் “Grade 6”, “6”, “payment” என்று அனுப்பினால் உடன் செல்லும் விபரம் + குரல் + புகைப்படம் + PDF கேட்டலாக் அனைத்தையும் இங்கே அமைக்கலாம்.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAddRule}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <Plus className="h-4 w-4" /> புதிய Auto-Reply
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "சேமிக்கிறது..." : "Cloud-இல் சேமி"}
          </button>
        </div>
      </div>

      {saveBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {saveBanner}
        </div>
      )}

      {/* 3-Column Workspace: List | Rich Editor | Live WhatsApp Phone Simulator */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Column 1: Auto-Reply Pack List */}
        <div className="space-y-2 xl:col-span-3">
          {rules.map((r) => {
            const isSelected = selectedRule?.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedId(r.id);
                  setVoiceNoteMsg(null);
                }}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? "border-emerald-500 bg-emerald-50 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                        r.category === "menu"
                          ? "bg-amber-100 text-amber-800"
                          : r.category === "payment"
                          ? "bg-blue-100 text-blue-800"
                          : r.category === "grade"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {r.badge}
                    </span>
                    <span className="line-clamp-1 text-xs font-bold text-slate-900">
                      {r.title}
                    </span>
                  </span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      r.isActive ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                  {r.voiceUrl && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-purple-50 px-1.5 py-0.5 font-semibold text-purple-700">
                      <Volume2 className="h-3 w-3" /> Voice
                    </span>
                  )}
                  {r.photoUrls.length > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 font-semibold text-sky-700">
                      <ImageIcon className="h-3 w-3" /> {r.photoUrls.length}
                    </span>
                  )}
                  {r.catalogs.length > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-700">
                      <FileText className="h-3 w-3" /> {r.catalogs.length}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Column 2: Rich Media Editor */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-5">
          {selectedRule && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => patchSelected({ isActive: !selectedRule.isActive })}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      selectedRule.isActive
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {selectedRule.isActive ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => runSimulator(selectedRule.triggerKeywords[0] || selectedRule.title, selectedRule.id)}
                    className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    Simulator-இல் பார் →
                  </button>
                </div>
                {rules.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(selectedRule.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="நீக்கு"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Title & Category */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">தலைப்பு</label>
                  <input
                    type="text"
                    value={selectedRule.title}
                    onChange={(e) => patchSelected({ title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Badge</label>
                  <input
                    type="text"
                    value={selectedRule.badge}
                    onChange={(e) => patchSelected({ badge: e.target.value.slice(0, 6).toUpperCase() })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold uppercase focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Trigger Keywords */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  மாணவர் அனுப்பும் சொற்கள் (Keywords — எ.கா: 6, grade 6, தரம் 6)
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {selectedRule.triggerKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                    >
                      {kw}
                      <button
                        type="button"
                        onClick={() => handleRemoveKeyword(kw)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddKeyword();
                      }
                    }}
                    placeholder="புதிய சொல் சேர்க்க..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddKeyword}
                    className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    சேர்
                  </button>
                </div>
              </div>

              {/* Message Text */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  தானியங்கிப் பதில் செய்தி (Text Details)
                </label>
                <textarea
                  rows={6}
                  value={selectedRule.messageText}
                  onChange={(e) => patchSelected({ messageText: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {/* Voice Note Section */}
              <div className="space-y-2.5 rounded-xl border border-purple-200 bg-purple-50/50 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-900">
                    <Volume2 className="h-4 w-4 text-purple-600" /> குரல் செய்தி (Voice Note)
                  </span>
                  {selectedRule.voiceUrl && (
                    <button
                      type="button"
                      onClick={() => patchSelected({ voiceUrl: "", voiceLabel: "" })}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      நீக்கு
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      patchSelected({
                        voiceUrl: ACADEMY_GREETING_VOICE_URL,
                        voiceLabel: "அகரம் வணக்கம் குரல்",
                      })
                    }
                    className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-purple-800 shadow-xs ring-1 ring-purple-200 hover:bg-purple-100"
                  >
                    அகரம் வணக்கம் குரல்
                  </button>
                  <button
                    type="button"
                    onClick={recording ? stopRecording : startRecording}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white ${
                      recording ? "bg-rose-600" : "bg-purple-600 hover:bg-purple-700"
                    }`}
                  >
                    {recording ? <Square className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                    {recording ? "நிறுத்து" : "குரல் Record"}
                  </button>
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-50"
                  >
                    Audio File தேர்வு
                  </button>
                  <input
                    ref={audioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleUploadAudioFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={generatingAiVoice}
                    onClick={handleGenerateAiVoice}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {generatingAiVoice ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    AI தமிழ் குரல்
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-purple-500" />
                  <input
                    type="text"
                    value={
                      selectedRule.voiceUrl && isSafeHttpUrl(selectedRule.voiceUrl)
                        ? selectedRule.voiceUrl
                        : ""
                    }
                    onChange={(e) =>
                      patchSelected({
                        voiceUrl: e.target.value.trim(),
                        voiceLabel: e.target.value.trim() ? "WhatsApp Voice Audio" : "",
                      })
                    }
                    placeholder="https://...mp3 அல்லது .ogg (Meta WhatsApp அனுப்புவதற்கு)"
                    className="w-full rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-[11px] focus:border-purple-500 focus:outline-none"
                  />
                </div>

                {selectedRule.voiceUrl && isSafeMediaSrc(selectedRule.voiceUrl) && (
                  <div className="space-y-1.5 rounded-lg bg-white p-2">
                    <audio controls src={selectedRule.voiceUrl} className="h-8 w-full" />
                    {recordedBlobUrl && selectedRule.voiceUrl === recordedBlobUrl && (
                      <a
                        href={recordedBlobUrl}
                        download={`${selectedRule.id}.mp3`}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                      >
                        <Download className="h-3 w-3" /> இந்த Audio-ஐ Download செய்
                      </a>
                    )}
                  </div>
                )}

                {voiceNoteMsg && (
                  <p className="text-[11px] leading-relaxed text-purple-900">{voiceNoteMsg}</p>
                )}
              </div>

              {/* Photos Section */}
              <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/40 p-3.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900">
                  <ImageIcon className="h-4 w-4 text-sky-600" /> புகைப்படங்கள் / Posters (
                  {selectedRule.photoUrls.length})
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    placeholder="https://...image.jpg / .png"
                    className="flex-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddPhoto}
                    className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    சேர்
                  </button>
                </div>
                {selectedRule.photoUrls.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {selectedRule.photoUrls.map((url, i) => (
                      <div key={url + i} className="group relative overflow-hidden rounded-lg border border-sky-200 bg-white">
                        {isSafeHttpUrl(url) && (
                          <img src={url} alt={`Photo ${i + 1}`} className="h-16 w-full object-cover" />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            patchSelected({
                              photoUrls: selectedRule.photoUrls.filter((_, idx) => idx !== i),
                            })
                          }
                          className="absolute right-1 top-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Catalogs / PDFs Section */}
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <FileText className="h-4 w-4 text-amber-600" /> கேட்டலாக் / PDF Brochure (
                  {selectedRule.catalogs.length})
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newCatalogTitle}
                    onChange={(e) => setNewCatalogTitle(e.target.value)}
                    placeholder="பெயர் (எ.கா. Grade 6 Syllabus PDF)"
                    className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCatalogUrl}
                      onChange={(e) => setNewCatalogUrl(e.target.value)}
                      placeholder="https://...catalog.pdf"
                      className="flex-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCatalog}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      சேர்
                    </button>
                  </div>
                </div>
                {selectedRule.catalogs.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs"
                  >
                    <a
                      href={isSafeHttpUrl(cat.url) ? cat.url : "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-amber-800 hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" /> {cat.title}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        patchSelected({
                          catalogs: selectedRule.catalogs.filter((c) => c.id !== cat.id),
                        })
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Follow-up Interactive Buttons (max 3 per Meta WhatsApp spec) */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    WhatsApp Buttons (அதிகபட்சம் 3)
                  </span>
                  {selectedRule.buttons.length < 3 && (
                    <button
                      type="button"
                      onClick={handleAddButton}
                      className="text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      + Button சேர்
                    </button>
                  )}
                </div>
                {selectedRule.buttons.map((b, idx) => (
                  <div key={b.id} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={b.label}
                      onChange={(e) => handleUpdateButton(idx, { label: e.target.value.slice(0, 20) })}
                      placeholder="Button பெயர்"
                      className="col-span-5 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    />
                    <select
                      value={b.targetRuleId || ""}
                      onChange={(e) => handleUpdateButton(idx, { targetRuleId: e.target.value })}
                      className="col-span-6 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      {rules.map((r) => (
                        <option key={r.id} value={r.id}>
                          → {r.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveButton(idx)}
                      className="col-span-1 flex items-center justify-center text-slate-400 hover:text-rose-600"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Column 3: Interactive Live WhatsApp Phone Simulator */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-300 bg-[#e5ddd5] shadow-sm xl:col-span-4">
          <div className="flex items-center justify-between bg-[#075e54] px-4 py-3 text-white">
            <div>
              <p className="text-xs font-extrabold">அகரம் WhatsApp Simulator</p>
              <p className="text-[10px] text-emerald-100">மாணவருக்கு எப்படிப் போகும் என உடனே சோதி</p>
            </div>
            <button
              type="button"
              onClick={resetSimulator}
              className="rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25"
              title="Reset"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3" style={{ maxHeight: "620px" }}>
            {simMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === "student" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] space-y-2 rounded-xl px-3 py-2 text-xs shadow-xs ${
                    m.sender === "student"
                      ? "bg-[#dcf8c6] text-slate-900"
                      : "bg-white text-slate-800"
                  }`}
                >
                  <p className="whitespace-pre-line leading-relaxed">{m.text}</p>

                  {m.rule?.voiceUrl && isSafeMediaSrc(m.rule.voiceUrl) && (
                    <div className="rounded-lg border border-purple-100 bg-purple-50 p-2">
                      <p className="mb-1 text-[10px] font-bold text-purple-800">
                        🎤 {m.rule.voiceLabel || "Voice Note"}
                      </p>
                      <audio controls src={m.rule.voiceUrl} className="h-7 w-full" />
                    </div>
                  )}

                  {m.rule && m.rule.photoUrls.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {m.rule.photoUrls.map(
                        (u, idx) =>
                          isSafeHttpUrl(u) && (
                            <img
                              key={u + idx}
                              src={u}
                              alt="Attachment"
                              className="h-24 w-full rounded-lg object-cover"
                            />
                          )
                      )}
                    </div>
                  )}

                  {m.rule && m.rule.catalogs.length > 0 && (
                    <div className="space-y-1">
                      {m.rule.catalogs.map((cat) => (
                        <div
                          key={cat.id}
                          className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px] font-bold text-amber-900"
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{cat.title}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.rule && m.rule.buttons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                      {m.rule.buttons.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => runSimulator(b.label, b.targetRuleId)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSimulator(simInput);
            }}
            className="flex items-center gap-2 border-t border-slate-300 bg-[#f0f0f0] p-2.5"
          >
            <input
              type="text"
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              placeholder="Grade 6 / 6 / payment எழுதி அனுப்பு..."
              className="flex-1 rounded-full bg-white px-3.5 py-2 text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#128c7e] text-white"
              title="Send"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
