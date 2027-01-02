export interface WaContact {
  id: string;
  name: string;
  phone: string;
  email?: string;
  grade?: string;
  tags: string[];
  status: "ACTIVE" | "OPT_OUT";
  createdAt: string;
}

export interface WaTemplateButton {
  id: string;
  type: "QUICK_REPLY" | "URL" | "PHONE_CALL";
  text: string;
  value?: string;
}

export interface WaTemplate {
  id: string;
  name: string;
  category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  language: string;
  headerType: "NONE" | "TEXT" | "IMAGE";
  headerContent?: string;
  bodyContent: string;
  footerContent?: string;
  buttons: WaTemplateButton[];
  status: "APPROVED" | "PENDING" | "DRAFT";
  createdAt: string;
}

export interface WaCampaignLog {
  id: string;
  recipientPhone: string;
  recipientName: string;
  status: "SENT" | "DELIVERED" | "READ" | "FAILED";
  messageId?: string | null;
  error?: string;
  timestamp: string;
}

export interface WaCampaign {
  id: string;
  name: string;
  mode: "template" | "text";
  templateId?: string;
  messageText?: string;
  targetTags: string[];
  status: "DRAFT" | "SENDING" | "COMPLETED" | "PARTIAL";
  createdAt: string;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  logs: WaCampaignLog[];
}

export interface WaFlowNode {
  id: string;
  name: string;
  triggerType: "WELCOME" | "KEYWORD" | "FALLBACK";
  keywords: string[];
  respondTemplateId: string;
  isActive: boolean;
  createdAt: string;
}

export interface WaApiStatus {
  provider: "htgwa";
  configured: boolean;
  hasApiKey: boolean;
  hasFlowSecret: boolean;
  hasBaseUrl: boolean;
  baseUrl: string;
  incomingPath: string;
  inboxPath: string;
}

export interface WaInboxMessage {
  id: string;
  number: string;
  name: string;
  message: string;
  answer?: string;
  reply: string;
  matchedRuleId?: string;
  matchedRuleTitle?: string;
  receivedAt: string;
  timestampMs: number;
}

export interface WaCatalogItem {
  id: string;
  title: string;
  url: string;
}

export interface WaReplyButton {
  id: string;
  label: string;
  targetRuleId?: string;
}

export interface WaAutoReplyRule {
  id: string;
  title: string;
  badge: string;
  category: "menu" | "grade" | "payment" | "general";
  triggerKeywords: string[];
  isWelcomeMenu?: boolean;
  isActive: boolean;
  order: number;
  messageText: string;
  voiceUrl?: string;
  voiceLabel?: string;
  photoUrls: string[];
  catalogs: WaCatalogItem[];
  buttons: WaReplyButton[];
  updatedAt: string;
}

export function normalizePhoneE164(raw: string): string {
  const digits = String(raw || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.length === 10 && digits.startsWith("07")) {
    return `+94${digits.slice(1)}`;
  }
  if (digits.length === 9 && digits.startsWith("7")) {
    return `+94${digits}`;
  }
  if (digits.startsWith("94") && digits.length === 11) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
