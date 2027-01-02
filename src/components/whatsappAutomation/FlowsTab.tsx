import React, { useState } from "react";
import { Plus, Trash2, Zap, PlayCircle, Power } from "lucide-react";
import { WaFlowNode, WaTemplate } from "../../types/whatsappAutomation";

interface FlowsTabProps {
  flows: WaFlowNode[];
  templates: WaTemplate[];
  onAddFlow: (f: WaFlowNode) => void;
  onToggleFlow: (id: string) => void;
  onDeleteFlow: (id: string) => void;
}

export default function FlowsTab({
  flows,
  templates,
  onAddFlow,
  onToggleFlow,
  onDeleteFlow,
}: FlowsTabProps) {
  const [name, setName] = useState("");
  const [triggerType, setTriggerType] = useState<WaFlowNode["triggerType"]>("KEYWORD");
  const [keywordsInput, setKeywordsInput] = useState("");
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [testInput, setTestInput] = useState("");
  const [testResult, setTestResult] = useState<{ flow: WaFlowNode; reply: string } | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !templateId) return;
    const keywords = keywordsInput
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    onAddFlow({
      id: `flow_${Date.now()}`,
      name: name.trim(),
      triggerType,
      keywords,
      respondTemplateId: templateId,
      isActive: true,
      createdAt: new Date().toISOString(),
    });
    setName("");
    setKeywordsInput("");
  };

  const handleTest = () => {
    const q = testInput.trim().toLowerCase();
    if (!q) {
      setTestResult(null);
      return;
    }
    const active = flows.filter((f) => f.isActive);
    const matched =
      active.find(
        (f) => f.triggerType === "KEYWORD" && f.keywords.some((k) => q.includes(k))
      ) ||
      active.find(
        (f) =>
          f.triggerType === "WELCOME" &&
          (f.keywords.some((k) => q.includes(k)) || /^(hi|hello|vanakkam|வணக்கம்)/i.test(q))
      ) ||
      active.find((f) => f.triggerType === "FALLBACK");

    if (!matched) {
      setTestResult(null);
      return;
    }
    const tmpl = templates.find((t) => t.id === matched.respondTemplateId);
    setTestResult({
      flow: matched,
      reply: tmpl?.bodyContent || "(Template நீக்கப்பட்டுள்ளது)",
    });
  };

  return (
    <div className="space-y-6">
      {/* Add Flow Form */}
      <form
        onSubmit={handleAdd}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h3 className="text-base font-bold text-slate-900">
          புதிய தானியங்கி Bot Flow உருவாக்கு
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Flow பெயர்</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="எ.கா. Fees Details Auto Reply"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Trigger வகை</label>
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as WaFlowNode["triggerType"])}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="WELCOME">WELCOME (முதல் வணக்கம்)</option>
              <option value="KEYWORD">KEYWORD (சொற்கள் பொருத்தம்)</option>
              <option value="FALLBACK">FALLBACK (மற்ற அனைத்திற்கும்)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              சொற்கள் (comma பிரித்து — எ.கா. fees, கட்டணம், price)
            </label>
            <input
              type="text"
              value={keywordsInput}
              onChange={(e) => setKeywordsInput(e.target.value)}
              placeholder="fees, கட்டணம், amount"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              அனுப்ப வேண்டிய Template
            </label>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" /> Flow சேர்
          </button>
        </div>
      </form>

      {/* Interactive Flow Tester */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5">
        <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-indigo-900">
          <PlayCircle className="h-4 w-4" /> Bot Flow சோதனை (Simulator)
        </h4>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            placeholder="மாணவர் செய்தி மாதிரி (எ.கா. வணக்கம், fees, class)"
            className="min-w-[220px] flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleTest}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            சோதி
          </button>
        </div>
        {testResult ? (
          <div className="mt-3 rounded-xl border border-indigo-200 bg-white p-3 text-xs">
            <p className="font-bold text-indigo-700">பொருந்திய Flow: {testResult.flow.name}</p>
            <p className="mt-1 whitespace-pre-line text-slate-700">{testResult.reply}</p>
          </div>
        ) : (
          testInput && (
            <p className="mt-2 text-xs text-slate-500">
              “சோதி” அழுத்தவும் — அல்லது இந்தச் சொல்லுக்குப் பொருந்தும் active flow இல்லை.
            </p>
          )
        )}
      </div>

      {/* Flows List */}
      <div className="space-y-3">
        {flows.map((f) => {
          const tmpl = templates.find((t) => t.id === f.respondTemplateId);
          return (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Zap
                    className={`h-4 w-4 ${f.isActive ? "text-emerald-600" : "text-slate-400"}`}
                  />
                  <span className="text-sm font-bold text-slate-900">{f.name}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {f.triggerType}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span>பதில் Template:</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {tmpl?.name || "நீக்கப்பட்டது"}
                  </span>
                  {f.keywords.map((k) => (
                    <span
                      key={k}
                      className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFlow(f.id)}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    f.isActive
                      ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {f.isActive ? "இயங்குகிறது" : "நிறுத்தப்பட்டது"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFlow(f.id)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="நீக்கு"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
