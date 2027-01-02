/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Send, 
  Layers, 
  Users, 
  Zap, 
  Terminal, 
  BookOpen, 
  CheckCircle, 
  Menu, 
  X,
  PhoneCall
} from 'lucide-react';
import { 
  Contact, 
  WhatsappTemplate, 
  Campaign, 
  FlowNode, 
  ApiCredentials 
} from './types';

import Dashboard from './components/Dashboard';
import Campaigns from './components/Campaigns';
import Templates from './components/Templates';
import Contacts from './components/Contacts';
import Flows from './components/Flows';
import ApiSettings from './components/ApiSettings';
import Documentation from './components/Documentation';

/// Initial Contact Registry
const INITIAL_CONTACTS: Contact[] = [
  { id: 'cnt_1', name: 'Dinesh Kumar', phone: '+94771234567', email: 'dineshkumar@gmail.com', tags: ['VIP', 'NEWS'], status: 'ACTIVE', createdAt: '2026-05-10T12:00:00Z' },
  { id: 'cnt_2', name: 'Suresh Nair', phone: '+919875412350', email: 'suresh.n@yahoo.com', tags: ['NEWS', 'LEADS'], status: 'ACTIVE', createdAt: '2026-05-12T09:30:00Z' },
  { id: 'cnt_3', name: 'Anita Fernando', phone: '+94775551111', email: 'anita.fer@outlook.com', tags: ['VIP', 'JULY_PROMO'], status: 'ACTIVE', createdAt: '2026-05-15T15:20:00Z' },
  { id: 'cnt_4', name: 'Rohan Silva', phone: '+94771239876', tags: ['LEADS'], status: 'ACTIVE', createdAt: '2026-05-18T11:45:00Z' },
  { id: 'cnt_5', name: 'Priya Balakrishnan', phone: '+918000999111', email: 'priyabala@gmail.com', tags: ['VIP', 'JULY_PROMO'], status: 'ACTIVE', createdAt: '2026-05-20T10:15:00Z' },
  { id: 'cnt_6', name: 'Karthik Sriram', phone: '+919988776655', tags: ['NEWS'], status: 'ACTIVE', createdAt: '2026-05-22T14:10:00Z' }
];

// Initial pre-approved Meta message templates structure
const INITIAL_TEMPLATES: WhatsappTemplate[] = [
  {
    id: 'tmpl_1',
    name: 'WELCOME_GREETING',
    category: 'UTILITY',
    language: 'en_US',
    headerType: 'TEXT',
    headerContent: 'Welcome to Our Service',
    bodyContent: 'Hello, thank you for contacting our WhatsApp support terminal. Please press the appropriate button to receive the required company details and services directly.',
    footerContent: 'This is an automated verified response.',
    buttons: [
      { id: 'btn_1', type: 'QUICK_REPLY', text: 'Services' },
      { id: 'btn_2', type: 'QUICK_REPLY', text: 'Pricing' }
    ],
    status: 'APPROVED',
    createdAt: '2026-05-01T10:00:00Z'
  },
  {
    id: 'tmpl_2',
    name: 'JULY_FESTIVE_SPECIAL',
    category: 'MARKETING',
    language: 'en_US',
    headerType: 'IMAGE',
    headerContent: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=60',
    bodyContent: 'Special Festive Offer! Get a flat 20% instant discount on all our premium packages and premium products. Avail this exclusive limited time offer today!',
    footerContent: 'Valid only while promotional stock lasts.',
    buttons: [
      { id: 'btn_3', type: 'URL', text: 'Buy Now', value: 'https://myshop.link/festive' },
      { id: 'btn_4', type: 'PHONE_CALL', text: 'Call Support', value: '+919876543210' }
    ],
    status: 'APPROVED',
    createdAt: '2026-05-02T12:00:00Z'
  }
];

// Initial Campaigns logs
const INITIAL_CAMPAIGNS: Campaign[] = [
  {
    id: 'camp_demo_1',
    name: 'Festive Promo VIP Campaign',
    templateId: 'tmpl_2',
    targetTags: ['VIP'],
    status: 'COMPLETED',
    createdAt: '2026-05-26T14:30:00Z',
    sentCount: 140,
    deliveredCount: 138,
    readCount: 114,
    failedCount: 2,
    logs: [
      { id: 'l_1', recipientPhone: '+94775551111', recipientName: 'Anita Fernando', status: 'READ', timestamp: '2026-05-26T14:31:10Z' },
      { id: 'l_2', recipientPhone: '+918000999111', recipientName: 'Priya Balakrishnan', status: 'READ', timestamp: '2026-05-26T14:31:35Z' },
      { id: 'l_3', recipientPhone: '+94771234567', recipientName: 'Dinesh Kumar', status: 'READ', timestamp: '2026-05-26T14:32:01Z' },
      { id: 'l_4', recipientPhone: '+94771230000', recipientName: 'Test Phone Error', status: 'FAILED', error: 'User number is deactivated', timestamp: '2026-05-26T14:32:45Z' }
    ]
  },
  {
    id: 'camp_demo_2',
    name: 'Weekly Newsletter Campaign',
    templateId: 'tmpl_1',
    targetTags: ['NEWS'],
    status: 'COMPLETED',
    createdAt: '2026-05-29T10:00:00Z',
    sentCount: 95,
    deliveredCount: 94,
    readCount: 78,
    failedCount: 1,
    logs: []
  }
];

// Initial Flows triggers setup
const INITIAL_FLOWS: FlowNode[] = [
  {
    id: 'flow_1',
    name: 'Welcome Automation (Hello)',
    triggerType: 'WELCOME',
    keywords: ['hi', 'hello', 'welcome', 'hey', 'start'],
    respondTemplateId: 'tmpl_1',
    isActive: true,
    createdAt: '2026-05-05T08:00:00Z'
  },
  {
    id: 'flow_2',
    name: 'Festive Discount Bot',
    triggerType: 'KEYWORD',
    keywords: ['offer', 'discount', 'deal', 'promo', 'festive'],
    respondTemplateId: 'tmpl_2',
    isActive: true,
    createdAt: '2026-05-06T11:00:00Z'
  }
];

export default function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Core App states
  const [contacts, setContacts] = useState<Contact[]>(INITIAL_CONTACTS);
  const [templates, setTemplates] = useState<WhatsappTemplate[]>(INITIAL_TEMPLATES);
  const [campaigns, setCampaigns] = useState<Campaign[]>(INITIAL_CAMPAIGNS);
  const [flows, setFlows] = useState<FlowNode[]>(INITIAL_FLOWS);
  
  const [credentials, setCredentials] = useState<ApiCredentials>({
    phoneNumberId: '',
    businessAccountId: '',
    accessToken: '',
    webhookUrl: 'https://ais-pre-6l3uaqxsznxmr4wmqbocwk-457519185025.asia-east1.run.app/webhook',
    verifyToken: 'whatsapp_verified_key',
    isConfigured: false
  });

  // Action Handlers
  const handleAddCampaign = (campaign: Campaign) => {
    setCampaigns([campaign, ...campaigns]);
  };

  const handleUpdateCampaign = (id: string, updated: Partial<Campaign>) => {
    setCampaigns(campaigns.map(c => c.id === id ? { ...c, ...updated } : c));
  };

  const handleDeleteCampaign = (id: string) => {
    setCampaigns(campaigns.filter(c => c.id !== id));
  };

  const handleAddTemplate = (template: WhatsappTemplate) => {
    setTemplates([template, ...templates]);
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates(templates.filter(t => t.id !== id));
  };

  const handleAddContact = (contact: Contact) => {
    setContacts([contact, ...contacts]);
  };

  const handleBulkAddContacts = (newContacts: Contact[]) => {
    setContacts([...newContacts, ...contacts]);
  };

  const handleDeleteContact = (id: string) => {
    setContacts(contacts.filter(c => c.id !== id));
  };

  const handleAddFlow = (flow: FlowNode) => {
    setFlows([flow, ...flows]);
  };

  const handleToggleFlow = (id: string) => {
    setFlows(flows.map(f => f.id === id ? { ...f, isActive: !f.isActive } : f));
  };

  const handleDeleteFlow = (id: string) => {
    setFlows(flows.filter(f => f.id !== id));
  };

  const handleUpdateCredentials = (creds: Partial<ApiCredentials>) => {
    setCredentials({ ...credentials, ...creds });
  };

  // Nav Links
  const navItems = [
    { id: 'dashboard', label: '📊 Dashboard', tag: 'Dashboard' },
    { id: 'campaigns', label: '📣 Campaigns', tag: 'Campaigns' },
    { id: 'templates', label: '📝 Templates', tag: 'Templates' },
    { id: 'contacts', label: '👥 Contacts', tag: 'Contacts' },
    { id: 'flows', label: '🤖 Automation Flows', tag: 'Flows' },
    { id: 'api', label: '🔑 Cloud API', tag: 'API Config' },
    { id: 'docs', label: '📚 Documentation', tag: 'Docs' }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased selection:bg-emerald-500 selection:text-white" id="applet-viewport">
      {/* Upper Brand Header Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40" id="main-global-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center" id="header-wrapper">
          {/* Logo & Platform Label */}
          <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => setCurrentTab('dashboard')} id="platform-branding-logo">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold shadow-sm">
              <PhoneCall className="h-4.5 w-4.5 rotate-90" />
            </div>
            <div>
              <h1 className="font-bold tracking-tight text-slate-800 text-base md:text-lg flex items-center gap-1.5" id="brand-words">
                WhatsApp Automation
                <span className="text-[10px] uppercase font-bold tracking-wider bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded" id="v-pill">
                  PRO v1.2
                </span>
              </h1>
              <p className="text-[11px] text-slate-400 font-medium tracking-wide" id="brand-tagline">Meta Cloud API Autonomous Marketing Suite</p>
            </div>
          </div>

          {/* Desktop Navigation Menu bar spacing */}
          <nav className="hidden xl:flex items-center gap-1 border border-slate-200/60 bg-slate-100 p-1 rounded-xl text-xs font-semibold" id="desktop-menubar">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setCurrentTab(item.id)}
                className={`px-3.5 py-1.5 rounded-lg cursor-pointer transition ${
                  currentTab === item.id 
                    ? 'bg-white text-emerald-700 shadow-xs border border-slate-200/40 font-bold' 
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/50'
                }`}
                id={`menu-item-${item.id}`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Mobile hamburger menu button */}
          <div className="xl:hidden flex items-center gap-3" id="mobile-toggle-btn-holder">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
              id="mobile-menu-hamburger"
            >
              {isMobileMenuOpen ? <X className="h-5.5 w-5.5" /> : <Menu className="h-5.5 w-5.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation overlay */}
        {isMobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white shadow-xl py-3 px-4 space-y-1.5 animate-slide-down" id="mobile-navigation-drawer">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentTab(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full text-left px-4 py-2.5 rounded-lg text-sm transition font-medium cursor-pointer ${
                  currentTab === item.id 
                    ? 'bg-emerald-50 text-emerald-800 font-bold border-l-4 border-emerald-500' 
                    : 'text-slate-650 hover:bg-slate-50'
                }`}
                id={`mobile-item-${item.id}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Panel Content with Responsive margins */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8" id="primary-applet-content">
        {currentTab === 'dashboard' && (
          <Dashboard 
            campaigns={campaigns} 
            contacts={contacts} 
            onNavigate={(tab) => setCurrentTab(tab)} 
          />
        )}
        
        {currentTab === 'campaigns' && (
          <Campaigns 
            campaigns={campaigns} 
            templates={templates} 
            contacts={contacts} 
            onAddCampaign={handleAddCampaign} 
            onUpdateCampaign={handleUpdateCampaign} 
            onDeleteCampaign={handleDeleteCampaign}
            apiConfigured={credentials.isConfigured}
          />
        )}

        {currentTab === 'templates' && (
          <Templates 
            templates={templates} 
            onAddTemplate={handleAddTemplate} 
            onDeleteTemplate={handleDeleteTemplate} 
          />
        )}

        {currentTab === 'contacts' && (
          <Contacts 
            contacts={contacts} 
            onAddContact={handleAddContact} 
            onBulkAddContacts={handleBulkAddContacts} 
            onDeleteContact={handleDeleteContact} 
          />
        )}

        {currentTab === 'flows' && (
          <Flows 
            flows={flows} 
            templates={templates} 
            onAddFlow={handleAddFlow} 
            onToggleFlow={handleToggleFlow} 
            onDeleteFlow={handleDeleteFlow} 
          />
        )}

        {currentTab === 'api' && (
          <ApiSettings 
            credentials={credentials} 
            onUpdateCredentials={handleUpdateCredentials}
            flows={flows}
            templates={templates}
          />
        )}

        {currentTab === 'docs' && (
          <Documentation 
            apiCredentials={credentials} 
          />
        )}
      </main>

      {/* Primary humble, static non-intrusive footer layout matching No-Larping Design specs */}
      <footer className="bg-white border-t border-slate-200 py-5 mt-10" id="main-global-footer">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-400 font-sans" id="footer-inner-content">
          <p>© 2026 agara,dhines online academy. Powered by verified Meta Cloud API specifications.</p>
          <div className="flex gap-4 font-semibold text-slate-500" id="footer-quick-links">
            <span className="text-emerald-600 font-bold font-mono">✅ Lifetime Unrestricted Free Access</span>
            <span className="text-slate-350">|</span>
            <span className="cursor-pointer hover:text-emerald-600 transition" onClick={() => setCurrentTab('docs')}>Self-Host Instructions</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
