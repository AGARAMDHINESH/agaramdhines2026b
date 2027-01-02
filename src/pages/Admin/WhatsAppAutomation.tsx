import React, { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  Send,
  Layers,
  Users,
  Zap,
  KeyRound,
  BookOpen,
  MessageSquareHeart,
} from "lucide-react";
import WhatsAppIcon from "../../components/WhatsAppIcon";
import DashboardTab from "../../components/whatsappAutomation/DashboardTab";
import AutoReplyPacksTab from "../../components/whatsappAutomation/AutoReplyPacksTab";
import CampaignsTab from "../../components/whatsappAutomation/CampaignsTab";
import TemplatesTab from "../../components/whatsappAutomation/TemplatesTab";
import ContactsTab from "../../components/whatsappAutomation/ContactsTab";
import FlowsTab from "../../components/whatsappAutomation/FlowsTab";
import ApiSettingsTab from "../../components/whatsappAutomation/ApiSettingsTab";
import DocsTab from "../../components/whatsappAutomation/DocsTab";
import {
  DEFAULT_AUTO_REPLY_RULES,
  loadAutoReplyRules,
  saveAutoReplyRules,
} from "../../data/whatsappAutoReplyDefaults";
import {
  WaApiStatus,
  WaAutoReplyRule,
  WaCampaign,
  WaContact,
  WaFlowNode,
  WaTemplate,
} from "../../types/whatsappAutomation";

type AutomationTab =
  | "dashboard"
  | "autoreply"
  | "campaigns"
  | "templates"
  | "contacts"
  | "flows"
  | "api"
  | "docs";

const STORAGE_CONTACTS = "agaram_wa_auto_contacts_v1";
const STORAGE_TEMPLATES = "agaram_wa_auto_templates_v1";
const STORAGE_CAMPAIGNS = "agaram_wa_auto_campaigns_v1";
const STORAGE_FLOWS = "agaram_wa_auto_flows_v1";

const DEFAULT_TEMPLATES: WaTemplate[] = [
  {
    id: "tmpl_welcome_ta",
    name: "agaram_welcome",
    category: "UTILITY",
    language: "ta",
    headerType: "TEXT",
    headerContent: "AGARAM DHINES ONLINE ACADEMY",
    bodyContent:
      "வணக்கம் {{1}}! அகரம் தினேஸ் ஆன்லைன் அகாடமி WhatsApp சேவைக்கு வரவேற்கிறோம். வகுப்பு நேரம், கட்டணம் அல்லது பாட விபரங்களுக்குப் பதில் அனுப்பவும்.",
    footerContent: "அகரம் தினேஸ் ஆன்லைன் அகாடமி",
    buttons: [
      { id: "btn_w1", type: "QUICK_REPLY", text: "வகுப்பு நேரம்" },
      { id: "btn_w2", type: "QUICK_REPLY", text: "கட்டண விபரம்" },
    ],
    status: "DRAFT",
    createdAt: new Date().toISOString(),
  },
  {
    id: "tmpl_class_ta",
    name: "class_reminder",
    category: "UTILITY",
    language: "ta",
    headerType: "TEXT",
    headerContent: "இன்றைய Zoom வகுப்பு நினைவூட்டல்",
    bodyContent:
      "வணக்கம் {{1}}, இன்று மாலை உங்கள் தமிழ் Zoom வகுப்பு நடைபெறும். நேரத்திற்கு 5 நிமிடம் முன்பாக LMS வழியாக இணையவும்.",
    footerContent: "AGARAM DHINES ONLINE ACADEMY",
    buttons: [
      {
        id: "btn_c1",
        type: "URL",
        text: "LMS திற",
        value: "https://app-agaramdhines-lk.vercel.app/",
      },
    ],
    status: "DRAFT",
    createdAt: new Date().toISOString(),
  },
  {
    id: "tmpl_fee_ta",
    name: "fee_reminder",
    category: "UTILITY",
    language: "ta",
    headerType: "TEXT",
    headerContent: "மாதாந்த வகுப்பு கட்டண நினைவூட்டல்",
    bodyContent:
      "வணக்கம் {{1}} பெற்றோரே, இம்மாத வகுப்பு கட்டணத்தைச் செலுத்தி ரசீதை இந்த எண்ணிற்கு அனுப்புமாறு அன்புடன் கேட்டுக்கொள்கிறோம்.",
    footerContent: "நன்றி — அகரம் நிர்வாகம்",
    buttons: [
      {
        id: "btn_f1",
        type: "PHONE_CALL",
        text: "தொடர்புக்கு",
        value: "+94778054232",
      },
    ],
    status: "DRAFT",
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_FLOWS: WaFlowNode[] = [
  {
    id: "flow_welcome",
    name: "வரவேற்பு Bot (Welcome)",
    triggerType: "WELCOME",
    keywords: ["hi", "hello", "hey", "start", "வணக்கம்"],
    respondTemplateId: "tmpl_welcome_ta",
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "flow_class",
    name: "வகுப்பு நேரம் (Class Timing)",
    triggerType: "KEYWORD",
    keywords: ["class", "zoom", "time", "வகுப்பு", "நேரம்"],
    respondTemplateId: "tmpl_class_ta",
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "flow_fees",
    name: "கட்டண விபரம் (Fees)",
    triggerType: "KEYWORD",
    keywords: ["fee", "fees", "payment", "கட்டணம்"],
    respondTemplateId: "tmpl_fee_ta",
    isActive: true,
    createdAt: new Date().toISOString(),
  },
];

function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function WhatsAppAutomation() {
  const [activeTab, setActiveTab] = useState<AutomationTab>("autoreply");
  const [autoReplies, setAutoReplies] = useState<WaAutoReplyRule[]>(DEFAULT_AUTO_REPLY_RULES);
  const [contacts, setContacts] = useState<WaContact[]>(() => loadSaved(STORAGE_CONTACTS, []));
  const [templates, setTemplates] = useState<WaTemplate[]>(() =>
    loadSaved(STORAGE_TEMPLATES, DEFAULT_TEMPLATES)
  );
  const [campaigns, setCampaigns] = useState<WaCampaign[]>(() => loadSaved(STORAGE_CAMPAIGNS, []));
  const [flows, setFlows] = useState<WaFlowNode[]>(() => loadSaved(STORAGE_FLOWS, DEFAULT_FLOWS));
  const [apiStatus, setApiStatus] = useState<WaApiStatus | null>(null);

  useEffect(() => {
    loadAutoReplyRules().then((loaded) => {
      if (Array.isArray(loaded) && loaded.length > 0) setAutoReplies(loaded);
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONTACTS, JSON.stringify(contacts));
    } catch {}
  }, [contacts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TEMPLATES, JSON.stringify(templates));
    } catch {}
  }, [templates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CAMPAIGNS, JSON.stringify(campaigns));
    } catch {}
  }, [campaigns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FLOWS, JSON.stringify(flows));
    } catch {}
  }, [flows]);

  const refreshStatus = useCallback(async () => {
    try {
      const resp = await fetch("/api/whatsapp/status", { cache: "no-store" });
      if (resp.ok) {
        const data = (await resp.json()) as WaApiStatus;
        setApiStatus(data);
      }
    } catch {
      setApiStatus(null);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const tabs: Array<{ id: AutomationTab; label: string; icon: React.ReactNode }> = [
    { id: "autoreply", label: "Auto-Reply & Voice", icon: <MessageSquareHeart className="h-4 w-4" /> },
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "campaigns", label: "Campaigns", icon: <Send className="h-4 w-4" /> },
    { id: "templates", label: "Templates", icon: <Layers className="h-4 w-4" /> },
    { id: "contacts", label: "Contacts", icon: <Users className="h-4 w-4" /> },
    { id: "flows", label: "Automation Flows", icon: <Zap className="h-4 w-4" /> },
    { id: "api", label: "HTGWA API & Inbox", icon: <KeyRound className="h-4 w-4" /> },
    { id: "docs", label: "வழிகாட்டி", icon: <BookOpen className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#075e54] via-[#128c7e] to-[#25d366] p-5 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
            <WhatsAppIcon size={28} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              வாட்ஸ்அப் ஆட்டோமேஷன்
            </h1>
            <p className="text-xs font-medium text-emerald-50">
              HTGWA Cloud API (Coexistence) • Auto-Reply, Inbox, Templates &amp; Campaigns
            </p>
          </div>
        </div>
        <div
          className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
            apiStatus?.configured
              ? "bg-white text-emerald-800"
              : "bg-amber-300 text-amber-950"
          }`}
        >
          {apiStatus?.configured ? "● HTGWA API இணைக்கப்பட்டது" : "● HTGWA இணைப்பு நிலுவையில்"}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === tab.id
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active View */}
      {activeTab === "autoreply" && (
        <AutoReplyPacksTab
          rules={autoReplies}
          onChangeRules={setAutoReplies}
          onSaveToCloud={saveAutoReplyRules}
        />
      )}

      {activeTab === "dashboard" && (
        <DashboardTab
          contacts={contacts}
          campaigns={campaigns}
          templates={templates}
          flows={flows}
          apiStatus={apiStatus}
          onNavigate={(t) => setActiveTab(t as AutomationTab)}
        />
      )}

      {activeTab === "campaigns" && (
        <CampaignsTab
          campaigns={campaigns}
          templates={templates}
          contacts={contacts}
          apiStatus={apiStatus}
          onAddCampaign={(c) => setCampaigns((prev) => [c, ...prev])}
          onUpdateCampaign={(id, patch) =>
            setCampaigns((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
          }
          onDeleteCampaign={(id) => setCampaigns((prev) => prev.filter((c) => c.id !== id))}
        />
      )}

      {activeTab === "templates" && (
        <TemplatesTab
          templates={templates}
          onAddTemplate={(t) => setTemplates((prev) => [t, ...prev])}
          onDeleteTemplate={(id) => setTemplates((prev) => prev.filter((t) => t.id !== id))}
        />
      )}

      {activeTab === "contacts" && (
        <ContactsTab
          contacts={contacts}
          onAddContact={(c) => setContacts((prev) => [c, ...prev])}
          onBulkAddContacts={(items) => setContacts((prev) => [...items, ...prev])}
          onDeleteContact={(id) => setContacts((prev) => prev.filter((c) => c.id !== id))}
        />
      )}

      {activeTab === "flows" && (
        <FlowsTab
          flows={flows}
          templates={templates}
          onAddFlow={(f) => setFlows((prev) => [f, ...prev])}
          onToggleFlow={(id) =>
            setFlows((prev) => prev.map((f) => (f.id === id ? { ...f, isActive: !f.isActive } : f)))
          }
          onDeleteFlow={(id) => setFlows((prev) => prev.filter((f) => f.id !== id))}
        />
      )}

      {activeTab === "api" && (
        <ApiSettingsTab apiStatus={apiStatus} onRefreshStatus={refreshStatus} />
      )}

      {activeTab === "docs" && <DocsTab />}
    </div>
  );
}
