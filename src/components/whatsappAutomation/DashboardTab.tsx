import React from "react";
import {
  Users,
  Send,
  CheckCheck,
  AlertTriangle,
  Zap,
  Layers,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import {
  WaApiStatus,
  WaCampaign,
  WaContact,
  WaFlowNode,
  WaTemplate,
} from "../../types/whatsappAutomation";

interface DashboardTabProps {
  contacts: WaContact[];
  campaigns: WaCampaign[];
  templates: WaTemplate[];
  flows: WaFlowNode[];
  apiStatus: WaApiStatus | null;
  onNavigate: (tab: string) => void;
}

export default function DashboardTab({
  contacts,
  campaigns,
  templates,
  flows,
  apiStatus,
  onNavigate,
}: DashboardTabProps) {
  const totalSent = campaigns.reduce((sum, c) => sum + c.sentCount, 0);
  const totalFailed = campaigns.reduce((sum, c) => sum + c.failedCount, 0);
  const totalRead = campaigns.reduce((sum, c) => sum + c.readCount, 0);
  const activeFlows = flows.filter((f) => f.isActive).length;
  const activeContacts = contacts.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      {/* API Setup Notice */}
      {apiStatus && !apiStatus.configured && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h3 className="text-sm font-bold text-amber-900">
                HTGWA Cloud API இணைப்பு இன்னும் முடியவில்லை
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                உண்மையான WhatsApp செய்திகளை அனுப்பவும் பெறவும், Vercel Environment Variables-இல்{" "}
                <strong>HTGWA_API_KEY</strong> மற்றும் <strong>HTGWA_FLOW_SECRET</strong>{" "}
                ஆகியவற்றைச் சேர்த்து Redeploy செய்யவும்.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("api")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700"
          >
            அமைப்பைப் பார் <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">தொடர்புகள் (Contacts)</span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">{activeContacts}</div>
          <p className="mt-1 text-xs text-slate-500">மொத்தம் {contacts.length} பதிவுகள்</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">அனுப்பியவை (Sent)</span>
            <span className="rounded-xl bg-blue-50 p-2 text-blue-600">
              <Send className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">{totalSent}</div>
          <p className="mt-1 text-xs text-slate-500">{campaigns.length} பிரச்சாரங்கள்</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">படிக்கப்பட்டவை (Read)</span>
            <span className="rounded-xl bg-teal-50 p-2 text-teal-600">
              <CheckCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">{totalRead}</div>
          <p className="mt-1 text-xs text-slate-500">
            {totalSent > 0 ? `${Math.round((totalRead / totalSent) * 100)}% வாசிப்பு விகிதம்` : "இன்னும் தரவு இல்லை"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">தோல்வியடைந்தவை (Failed)</span>
            <span className="rounded-xl bg-rose-50 p-2 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">{totalFailed}</div>
          <p className="mt-1 text-xs text-slate-500">
            {activeFlows} செயலில் உள்ள Automation Flows
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate("campaigns")}
          className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50/30"
        >
          <span className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700">
            <Send className="h-5 w-5" />
          </span>
          <div>
            <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
              புதிய Bulk Campaign
            </h4>
            <p className="mt-1 text-xs text-slate-500">
              மாணவர்கள் & பெற்றோர் குழுக்களுக்கு ஒரே நேரத்தில் செய்தி அனுப்பவும்.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("templates")}
          className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-blue-300 hover:bg-blue-50/30"
        >
          <span className="rounded-xl bg-blue-100 p-2.5 text-blue-700">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-700">
              Template உருவாக்கு ({templates.length})
            </h4>
            <p className="mt-1 text-xs text-slate-500">
              வகுப்பு நினைவூட்டல், கட்டண அறிவிப்பு & YouTube இணைப்பு மாதிரிகள்.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("flows")}
          className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-purple-300 hover:bg-purple-50/30"
        >
          <span className="rounded-xl bg-purple-100 p-2.5 text-purple-700">
            <Zap className="h-5 w-5" />
          </span>
          <div>
            <h4 className="text-sm font-bold text-slate-900 group-hover:text-purple-700">
              Automation Bot Flows ({activeFlows})
            </h4>
            <p className="mt-1 text-xs text-slate-500">
              வணக்கம், கட்டணம், வகுப்பு போன்ற சொற்களுக்குத் தானியங்கிப் பதில்.
            </p>
          </div>
        </button>
      </div>

      {/* Recent Campaigns */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">சமீபத்திய பிரச்சாரங்கள் (Recent Campaigns)</h3>
          <button
            type="button"
            onClick={() => onNavigate("campaigns")}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            அனைத்தையும் பார் →
          </button>
        </div>

        {campaigns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            இன்னும் எந்தப் பிரச்சாரமும் அனுப்பப்படவில்லை. முதல் பிரச்சாரத்தைத் தொடங்கவும்.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">பெயர்</th>
                  <th className="py-2.5 pr-4 font-semibold">குழுக்கள்</th>
                  <th className="py-2.5 pr-4 font-semibold">நிலை</th>
                  <th className="py-2.5 pr-4 font-semibold">அனுப்பியது</th>
                  <th className="py-2.5 font-semibold">தோல்வி</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.slice(0, 5).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-semibold text-slate-800">{c.name}</td>
                    <td className="py-3 pr-4 text-slate-600">{c.targetTags.join(", ") || "அனைத்தும்"}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-700"
                            : c.status === "PARTIAL"
                            ? "bg-amber-100 text-amber-700"
                            : c.status === "SENDING"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-semibold text-emerald-700">{c.sentCount}</td>
                    <td className="py-3 font-semibold text-rose-600">{c.failedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
