import React, { useState } from "react";
import { Plus, Trash2, Eye, X, ExternalLink, Phone, MessageSquare } from "lucide-react";
import {
  WaTemplate,
  WaTemplateButton,
  isSafeHttpUrl,
} from "../../types/whatsappAutomation";

interface TemplatesTabProps {
  templates: WaTemplate[];
  onAddTemplate: (t: WaTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

export default function TemplatesTab({
  templates,
  onAddTemplate,
  onDeleteTemplate,
}: TemplatesTabProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<WaTemplate | null>(templates[0] || null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<WaTemplate["category"]>("UTILITY");
  const [language, setLanguage] = useState("ta");
  const [headerType, setHeaderType] = useState<WaTemplate["headerType"]>("TEXT");
  const [headerContent, setHeaderContent] = useState("");
  const [bodyContent, setBodyContent] = useState("");
  const [footerContent, setFooterContent] = useState("AGARAM DHINES ONLINE ACADEMY");
  const [buttonText, setButtonText] = useState("");
  const [buttonType, setButtonType] = useState<WaTemplateButton["type"]>("QUICK_REPLY");
  const [buttonValue, setButtonValue] = useState("");
  const [formError, setFormError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const safeName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!safeName) {
      setFormError("Template பெயரை ஆங்கிலத்தில் உள்ளிடவும் (எ.கா. class_reminder).");
      return;
    }
    if (!bodyContent.trim()) {
      setFormError("செய்தியின் உடற்பகுதியை (Body) உள்ளிடவும்.");
      return;
    }
    if (headerType === "IMAGE" && headerContent.trim() && !isSafeHttpUrl(headerContent.trim())) {
      setFormError("படத்தின் URL https:// அல்லது http:// இல் தொடங்க வேண்டும்.");
      return;
    }
    if (buttonType === "URL" && buttonValue.trim() && !isSafeHttpUrl(buttonValue.trim())) {
      setFormError("Button URL https:// அல்லது http:// இல் தொடங்க வேண்டும்.");
      return;
    }

    const buttons: WaTemplateButton[] = buttonText.trim()
      ? [
          {
            id: `btn_${Date.now()}`,
            type: buttonType,
            text: buttonText.trim(),
            value: buttonValue.trim() || undefined,
          },
        ]
      : [];

    const created: WaTemplate = {
      id: `tmpl_${Date.now()}`,
      name: safeName,
      category,
      language,
      headerType,
      headerContent: headerContent.trim() || undefined,
      bodyContent: bodyContent.trim(),
      footerContent: footerContent.trim() || undefined,
      buttons,
      status: "DRAFT",
      createdAt: new Date().toISOString(),
    };
    onAddTemplate(created);
    setPreviewTemplate(created);
    setName("");
    setHeaderContent("");
    setBodyContent("");
    setButtonText("");
    setButtonValue("");
    setShowCreate(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            WhatsApp செய்தி மாதிரிகள் (Templates)
          </h3>
          <p className="text-xs text-slate-500">
            Meta Manager-இல் Approve ஆன Template பெயர்களை இங்கே பதிவு செய்து Bulk செய்திக்குப் பயன்படுத்தலாம்.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "மூடு" : "புதிய Template"}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Meta Template பெயர் (lowercase_only)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="class_reminder"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">வகை (Category)</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WaTemplate["category"])}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="UTILITY">UTILITY (வகுப்பு / கட்டணம்)</option>
                <option value="MARKETING">MARKETING (விளம்பரம் / சலுகை)</option>
                <option value="AUTHENTICATION">AUTHENTICATION (OTP)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">மொழி (Language)</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="ta">தமிழ் (ta)</option>
                <option value="en_US">English US (en_US)</option>
                <option value="en">English (en)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">தலைப்பு வகை</label>
              <select
                value={headerType}
                onChange={(e) => setHeaderType(e.target.value as WaTemplate["headerType"])}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="TEXT">Text Header</option>
                <option value="IMAGE">Image URL</option>
                <option value="NONE">வேண்டாம்</option>
              </select>
            </div>
            {headerType !== "NONE" && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {headerType === "IMAGE" ? "படம் URL (https://...)" : "தலைப்பு உரை"}
                </label>
                <input
                  type="text"
                  value={headerContent}
                  onChange={(e) => setHeaderContent(e.target.value)}
                  placeholder={
                    headerType === "IMAGE"
                      ? "https://example.com/banner.jpg"
                      : "இன்றைய Zoom வகுப்பு அறிவிப்பு"
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              செய்தி உள்ளடக்கம் (Body) — பெயர் மாறிகளுக்கு {"{{1}}"} பயன்படுத்தலாம்
            </label>
            <textarea
              rows={4}
              value={bodyContent}
              onChange={(e) => setBodyContent(e.target.value)}
              placeholder="வணக்கம் {{1}}, இன்று மாலை 7:00 மணிக்கு தரம் 10 தமிழ் Zoom வகுப்பு நடைபெறும்."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Footer</label>
              <input
                type="text"
                value={footerContent}
                onChange={(e) => setFooterContent(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Button வகை (விருப்பம்)
              </label>
              <select
                value={buttonType}
                onChange={(e) => setButtonType(e.target.value as WaTemplateButton["type"])}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="QUICK_REPLY">Quick Reply</option>
                <option value="URL">Website Link</option>
                <option value="PHONE_CALL">Phone Call</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Button பெயர்
              </label>
              <input
                type="text"
                value={buttonText}
                onChange={(e) => setButtonText(e.target.value)}
                placeholder="Join Class"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {buttonType !== "QUICK_REPLY" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {buttonType === "URL" ? "Button URL (https://...)" : "தொலைபேசி எண்"}
              </label>
              <input
                type="text"
                value={buttonValue}
                onChange={(e) => setButtonValue(e.target.value)}
                placeholder={buttonType === "URL" ? "https://www.agaramdhines.lk" : "+94778054232"}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              ரத்து
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              சேமி
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Template List */}
        <div className="space-y-3 lg:col-span-2">
          {templates.map((t) => (
            <div
              key={t.id}
              className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                previewTemplate?.id === t.id
                  ? "border-emerald-400 ring-1 ring-emerald-200"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">{t.name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {t.category}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {t.language}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        t.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                    {t.bodyContent}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(t)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="முன்னோட்டம்"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTemplate(t.id);
                      if (previewTemplate?.id === t.id) setPreviewTemplate(null);
                    }}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="நீக்கு"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* WhatsApp Phone Mockup Preview */}
        <div className="rounded-2xl border border-slate-200 bg-[#e5ddd5] p-4 shadow-xs">
          <div className="mb-3 rounded-xl bg-[#075e54] px-3 py-2 text-xs font-bold text-white">
            WhatsApp முன்னோட்டம்
          </div>
          {previewTemplate ? (
            <div className="max-w-full overflow-hidden rounded-xl bg-white shadow-sm">
              {previewTemplate.headerType === "IMAGE" &&
                previewTemplate.headerContent &&
                isSafeHttpUrl(previewTemplate.headerContent) && (
                  <img
                    src={previewTemplate.headerContent}
                    alt={previewTemplate.name}
                    className="h-36 w-full object-cover"
                  />
                )}
              <div className="space-y-1.5 p-3">
                {previewTemplate.headerType === "TEXT" && previewTemplate.headerContent && (
                  <p className="text-xs font-bold text-slate-900">{previewTemplate.headerContent}</p>
                )}
                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-800">
                  {previewTemplate.bodyContent}
                </p>
                {previewTemplate.footerContent && (
                  <p className="pt-1 text-[10px] text-slate-400">{previewTemplate.footerContent}</p>
                )}
              </div>
              {previewTemplate.buttons.length > 0 && (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {previewTemplate.buttons.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#027eb5]"
                    >
                      {b.type === "URL" && <ExternalLink className="h-3.5 w-3.5" />}
                      {b.type === "PHONE_CALL" && <Phone className="h-3.5 w-3.5" />}
                      {b.type === "QUICK_REPLY" && <MessageSquare className="h-3.5 w-3.5" />}
                      {b.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-white/80 p-6 text-center text-xs text-slate-500">
              பார்க்க ஒரு Template-ஐத் தேர்ந்தெடுக்கவும்.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
