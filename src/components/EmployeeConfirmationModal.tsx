import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mail,
  X,
  Download,
  Copy,
  Check,
  Send,
  Edit3,
  Eye,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  FileText,
} from "lucide-react";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import { normalizeAssignedClasses } from "../lib/teacherAssignments";
import { getAdminSettings, getStaffs, saveStaffs } from "../lib/db";
import { resolveLogoDataUrl } from "../lib/logoDataUrl";
import { ACADEMY_IDENTITY } from "../data/teacherAgreementTemplates";

interface EmployeeConfirmationModalProps {
  staff: any;
  onClose: () => void;
  onStaffUpdated?: (updatedStaff: any) => void;
}

const FONT_SANS = "'Plus Jakarta Sans', 'Noto Sans Tamil', 'Segoe UI', system-ui, sans-serif";
const FONT_SERIF = "'Merriweather', 'Noto Sans Tamil', Georgia, serif";

const formatDisplayDate = (value?: string): string => {
  if (!value) {
    return new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const addYearsToDate = (value: string | undefined, years: number): string => {
  const base = value ? new Date(value) : new Date();
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  validBase.setFullYear(validBase.getFullYear() + years);
  return validBase.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const getReferenceNumber = (staff: any) =>
  `ADOA/EMP/${String(staff?.id || "NEW").slice(-6).toUpperCase()}`;

const getAssignedSummary = (staff: any) => {
  const assignments = normalizeAssignedClasses(staff);
  return assignments.length > 0
    ? assignments.map((a) => `${a.grade} (${a.subject})`).join(", ")
    : "நிர்வாகம் ஒதுக்கும் வகுப்புகள் / As assigned by Academy";
};

const SUMMARY_CLAUSES = [
  {
    num: "01",
    titleEn: "Minimum 2-Year Service Commitment",
    titleTa: "குறைந்தபட்சம் 2 வருடப் பணிக் காலம்",
    bodyTa:
      "நிறுவனத்தில் இணைந்த தேதியிலிருந்து குறைந்தபட்சம் 2 (இரண்டு) வருடங்கள் தொடர்ந்து பணியாற்ற வேண்டும். இறுதி விதிமுறைகள் முழுமையான 4-பக்க ஒப்பந்தத்தில் உறுதிப்படுத்தப்படும்.",
  },
  {
    num: "02",
    titleEn: "Teaching & Academic Duties",
    titleTa: "வகுப்பு மற்றும் கற்றல் பொறுப்புகள்",
    bodyTa:
      "ஒதுக்கப்பட்ட தரம் மற்றும் பாடங்களுக்கான நேரலை/பதிவு வகுப்புகள், YouTube Recording மற்றும் PDF பாடக்குறிப்புகளை உரிய நேரத்தில் வழங்க வேண்டும்.",
  },
  {
    num: "03",
    titleEn: "Punctuality & Professional Conduct",
    titleTa: "நேரந்தவறாமை மற்றும் ஒழுக்கம்",
    bodyTa:
      "அகாடமியின் நேர அட்டவணை மற்றும் மாணவர் நலக் கொள்கைகளைப் பின்பற்றி, மரியாதையான மற்றும் தரமான கற்பித்தலை வழங்க வேண்டும்.",
  },
  {
    num: "04",
    titleEn: "Confidentiality & Student Protection",
    titleTa: "இரகசியக்காப்பு மற்றும் மாணவர் பாதுகாப்பு",
    bodyTa:
      "அகாடமியின் மாணவர் தரவுகள், பாடக்குறிப்புகள் மற்றும் உள் தகவல்களை மூன்றாம் தரப்பினருடன் பகிரவோ தனிப்பட்ட தேவைக்குப் பயன்படுத்தவோ கூடாது.",
  },
  {
    num: "05",
    titleEn: "Mutual Acceptance",
    titleTa: "ஒப்பந்த உறுதிப்படுத்தல்",
    bodyTa:
      "மேற்கண்ட விதிமுறைகளை வாசித்து ஒப்புக்கொள்கிறீர்கள் என்றால், இந்த மின்னஞ்சலுக்கு \"I AGREE / ஒப்புக்கொள்கிறேன்\" எனப் பதிலளிக்கவும் அல்லது கையொப்பமிட்ட பிரதியை அனுப்பவும்.",
  },
];

const buildDefaultLetter = (staff: any, instituteName: string) => {
  const today = formatDisplayDate();
  const joinDate = formatDisplayDate(staff?.joinDate);
  const endDate = addYearsToDate(staff?.joinDate, 2);
  const assignedSummary = getAssignedSummary(staff);

  return `தேதி / Date: ${today}
ஆவண எண் / Ref: ${getReferenceNumber(staff)}

வணக்கம் ${staff?.name || "ஆசிரியர்"},

பொருள்: பணி நியமன உறுதிப்படுத்தல் மற்றும் 2 வருடப் பணி ஒப்பந்தம்
Subject: Joining Confirmation & 2-Year Service Agreement

${instituteName}-இல் நீங்கள் "${staff?.role || "Teacher (ஆசிரியர்)"}" ஆக இணைந்திருப்பதை மிகுந்த மகிழ்ச்சியுடன் உறுதிப்படுத்துகிறோம்.

பணியாளர் விபரங்கள் / Employee Details:
- பெயர் / Name: ${staff?.name || "-"}
- பதவி / Role: ${staff?.role || "Teacher"}
- பணியாளர் எண் / Staff ID: ${staff?.id || "-"}
- மின்னஞ்சல் / Email: ${staff?.email || "-"}
- இணைந்த தேதி / Date of Joining: ${joinDate}
- ஒப்பந்தக் காலம் / Agreement Period: ${joinDate} முதல் ${endDate} வரை (2 வருடங்கள்)
- ஒதுக்கப்பட்ட பாடங்கள் / Assigned Classes: ${assignedSummary}

2 வருடப் பணி ஒப்பந்த முக்கிய விதிமுறைகள்:
${SUMMARY_CLAUSES.map((c) => `${c.num}. ${c.titleTa} (${c.titleEn}):\n   ${c.bodyTa}`).join("\n\n")}

அன்புடன்,
${ACADEMY_IDENTITY.director}
இயக்குனர் / Director
${instituteName}
Email: ${ACADEMY_IDENTITY.email} | Website: ${ACADEMY_IDENTITY.website}`;
};

const normalizePhoneForWhatsApp = (phone: string): string => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 && digits.startsWith("0")) return `94${digits.slice(1)}`;
  if (digits.length === 9) return `94${digits}`;
  return digits;
};

export default function EmployeeConfirmationModal({
  staff,
  onClose,
  onStaffUpdated,
}: EmployeeConfirmationModalProps) {
  const navigate = useNavigate();
  const [instituteName, setInstituteName] = useState<string>(ACADEMY_IDENTITY.name);
  const [logoSrc, setLogoSrc] = useState<string>("/logo.png");
  const [recipientEmail, setRecipientEmail] = useState(String(staff?.email || "").trim());
  const [isDemo, setIsDemo] = useState(true);
  const [hasCustomEdit, setHasCustomEdit] = useState(false);
  const [viewMode, setViewMode] = useState<"preview" | "edit">("preview");
  const [subject, setSubject] = useState(
    `[DEMO] Joining Confirmation & 2-Year Service Agreement — ${staff?.name || "Teacher"}`
  );
  const [letterBody, setLetterBody] = useState(() =>
    buildDefaultLetter(staff, ACADEMY_IDENTITY.name)
  );
  const [smtpStatus, setSmtpStatus] = useState<{
    checked: boolean;
    configured: boolean;
    fromDomain: string | null;
  }>({ checked: false, configured: false, fromDomain: null });

  const [sending, setSending] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getAdminSettings()
      .then(async (settings) => {
        if (!active) return;
        const name = settings?.instituteName
          ? String(settings.instituteName).toUpperCase()
          : ACADEMY_IDENTITY.name;
        setInstituteName(name);
        setLetterBody(buildDefaultLetter(staff, name));
        const inlinedLogo = await resolveLogoDataUrl(settings?.profileImage);
        if (active) setLogoSrc(inlinedLogo);
      })
      .catch(async () => {
        const inlinedLogo = await resolveLogoDataUrl(null);
        if (active) setLogoSrc(inlinedLogo);
      });

    fetch("/api/email-status")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setSmtpStatus({
          checked: true,
          configured: Boolean(data?.configured),
          fromDomain: data?.fromDomain || null,
        });
      })
      .catch(() => {
        if (!active) return;
        setSmtpStatus({ checked: true, configured: false, fromDomain: null });
      });

    return () => {
      active = false;
    };
  }, [staff]);

  useEffect(() => {
    const baseTitle = `Joining Confirmation & 2-Year Service Agreement — ${staff?.name || "Teacher"}`;
    setSubject(isDemo ? `[DEMO] ${baseTitle}` : baseTitle);
  }, [isDemo, staff?.name]);

  const mailtoHref = useMemo(() => {
    const email = recipientEmail.trim();
    const params = new URLSearchParams({
      subject,
      body: letterBody,
    });
    return `mailto:${encodeURIComponent(email)}?${params.toString().replace(/\+/g, "%20")}`;
  }, [recipientEmail, subject, letterBody]);

  const whatsappHref = useMemo(() => {
    const phone = normalizePhoneForWhatsApp(staff?.phone || "");
    const text = encodeURIComponent(`${subject}\n\n${letterBody}`);
    return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
  }, [staff?.phone, subject, letterBody]);

  const handleSaveEmailToEmployee = async () => {
    const cleaned = recipientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setFeedback({ type: "error", text: "சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்." });
      return;
    }
    try {
      const all = await getStaffs();
      let updatedStaff: any = null;
      const updated = (all || []).map((s: any) => {
        if (String(s.id) === String(staff.id)) {
          updatedStaff = { ...s, email: cleaned };
          return updatedStaff;
        }
        return s;
      });
      await saveStaffs(updated);
      if (updatedStaff && onStaffUpdated) onStaffUpdated(updatedStaff);
      setFeedback({
        type: "success",
        text: `மின்னஞ்சல் (${cleaned}) பணியாளர் விபரத்தில் சேமிக்கப்பட்டது.`,
      });
    } catch {
      setFeedback({ type: "error", text: "மின்னஞ்சலைச் சேமிப்பதில் பிழை ஏற்பட்டது." });
    }
  };

  const handleSendServerEmail = async () => {
    const cleaned = recipientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setFeedback({
        type: "error",
        text: "சரியான மின்னஞ்சல் முகவரியை (Email Address) உள்ளிடவும்.",
      });
      return;
    }

    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/send-employee-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: cleaned,
          subject,
          bodyText: letterBody,
          employeeName: staff?.name || "Employee",
          instituteName,
          isDemo,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data?.sent) {
        const sentAt = data.sentAt || new Date().toISOString();
        const all = await getStaffs();
        let updatedStaff: any = null;
        const updated = (all || []).map((s: any) => {
          if (String(s.id) === String(staff.id)) {
            updatedStaff = {
              ...s,
              email: cleaned,
              confirmationLetterSentAt: sentAt,
              confirmationLetterEmail: cleaned,
            };
            return updatedStaff;
          }
          return s;
        });
        await saveStaffs(updated);
        if (updatedStaff && onStaffUpdated) onStaffUpdated(updatedStaff);
        setFeedback({
          type: "success",
          text: `${cleaned} முகவரிக்கு நியமன & ஒப்பந்தக் கடிதம் வெற்றிகரமாக அனுப்பப்பட்டது!`,
        });
      } else {
        setFeedback({
          type: "warning",
          text:
            data?.message ||
            "மின்னஞ்சல் அனுப்ப முடியவில்லை. 'Open Email App' அல்லது 'Download PDF' பயன்படுத்தவும்.",
        });
      }
    } catch {
      setFeedback({
        type: "warning",
        text: "சர்வர் இணைப்பு கிடைக்கவில்லை. 'Open Email App' அல்லது 'Download PDF' பயன்படுத்தவும்.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${letterBody}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback({ type: "error", text: "நகலெடுக்க முடியவில்லை. தயவுசெய்து கையேடாக நகலெடுக்கவும்." });
    }
  };

  const handleDownloadPdf = async () => {
    if (!exportRef.current) return;
    setDownloadingPdf(true);
    setFeedback(null);
    try {
      const node = exportRef.current;
      const dataUrl = await toPng(node, {
        pixelRatio: 2.2,
        backgroundColor: "#ffffff",
        skipFonts: true,
        width: 794,
        height: 1123,
      });
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });
      pdf.addImage(dataUrl, "PNG", 0, 0, 210, 297, undefined, "FAST");
      const safeName = String(staff?.name || "employee").replace(/[^a-zA-Z0-9_-]+/g, "_");
      pdf.save(`ADOA_Confirmation_Letter_${safeName}.pdf`);
      setFeedback({
        type: "success",
        text: "லோகோ மற்றும் அதிகாரப்பூர்வ லெட்டர்ஹெட் உடன் A4 PDF பதிவிறக்கம் செய்யப்பட்டது!",
      });
    } catch (err) {
      console.error("Confirmation PDF export failed:", err);
      setFeedback({ type: "error", text: "PDF உருவாக்குவதில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்." });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const imgCrossOrigin =
    logoSrc.startsWith("data:") || logoSrc.startsWith("/") ? undefined : "anonymous";

  const todayDisplay = formatDisplayDate();
  const joinDateDisplay = formatDisplayDate(staff?.joinDate);
  const endDateDisplay = addYearsToDate(staff?.joinDate, 2);
  const refNo = getReferenceNumber(staff);
  const assignedSummary = getAssignedSummary(staff);

  const renderExecutiveA4Letter = (withRef?: React.RefObject<HTMLDivElement | null>) => (
    <div
      ref={withRef}
      style={{
        width: "794px",
        height: "1123px",
        backgroundColor: "#ffffff",
        color: "#1e293b",
        fontFamily: FONT_SANS,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      {/* Faint Academy Emblem Watermark */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          zIndex: 0,
        }}
      >
        <img
          src={logoSrc}
          alt=""
          crossOrigin={imgCrossOrigin}
          style={{ width: "360px", height: "360px", objectFit: "contain", opacity: 0.04 }}
        />
      </div>

      {/* Top Triple Navy & Gold Accent Bar */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 2 }}>
        <div
          style={{
            height: "9px",
            background: "linear-gradient(90deg, #0b1f4d 0%, #1d4ed8 60%, #0b1f4d 100%)",
          }}
        />
        <div style={{ height: "2px", backgroundColor: "#ffffff" }} />
        <div
          style={{
            height: "3.5px",
            background: "linear-gradient(90deg, #c59b27 0%, #f0d270 50%, #c59b27 100%)",
          }}
        />
      </div>

      {/* Executive White Corporate Letterhead */}
      <div
        style={{
          padding: "20px 44px 14px 44px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          position: "relative",
          zIndex: 2,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "84px",
              height: "84px",
              borderRadius: "50%",
              padding: "3px",
              border: "2.5px solid #c59b27",
              backgroundColor: "#ffffff",
              boxShadow: "0 4px 14px rgba(11, 31, 77, 0.14)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              flexShrink: 0,
            }}
          >
            <img
              src={logoSrc}
              alt="Agaram Dhines Online Academy Logo"
              crossOrigin={imgCrossOrigin}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                borderRadius: "50%",
              }}
            />
          </div>
          <div>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: "20px",
                fontWeight: 700,
                color: "#0b1f4d",
                letterSpacing: "0.03em",
                lineHeight: 1.18,
              }}
            >
              {instituteName}
            </div>
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#1d4ed8", marginTop: "3px" }}>
              {ACADEMY_IDENTITY.nameTa}
            </div>
            <div
              style={{
                fontSize: "9.2px",
                color: "#475569",
                marginTop: "5px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <span>{ACADEMY_IDENTITY.email}</span>
              <span style={{ color: "#c59b27", fontWeight: 800 }}>◆</span>
              <span>{ACADEMY_IDENTITY.website}</span>
              <span style={{ color: "#c59b27", fontWeight: 800 }}>◆</span>
              <span>{ACADEMY_IDENTITY.country}</span>
            </div>
          </div>
        </div>

        {/* Right Ref & Date Card */}
        <div
          style={{
            backgroundColor: "#f8fafc",
            border: "1px solid #cbd5e1",
            borderTop: "3px solid #0b1f4d",
            borderRadius: "6px",
            padding: "8px 13px",
            textAlign: "right",
            minWidth: "180px",
            flexShrink: 0,
          }}
        >
          {isDemo ? (
            <div
              style={{
                display: "inline-block",
                backgroundColor: "#fef3c7",
                color: "#92400e",
                border: "1px solid #f59e0b",
                fontSize: "8px",
                fontWeight: 800,
                padding: "1px 6px",
                borderRadius: "3px",
                letterSpacing: "0.08em",
                marginBottom: "4px",
              }}
            >
              DEMO DRAFT
            </div>
          ) : (
            <div
              style={{
                fontSize: "8px",
                textTransform: "uppercase",
                letterSpacing: "0.12em",
                color: "#9a7412",
                fontWeight: 800,
              }}
            >
              Official Document
            </div>
          )}
          <div style={{ fontSize: "9px", color: "#475569", marginTop: "2px" }}>
            Ref: <strong style={{ fontFamily: "monospace", color: "#0b1f4d" }}>{refNo}</strong>
          </div>
          <div style={{ fontSize: "9px", color: "#475569", marginTop: "2px" }}>
            Date: <strong style={{ color: "#0b1f4d" }}>{todayDisplay}</strong>
          </div>
        </div>
      </div>

      {/* Double Navy & Gold Divider */}
      <div style={{ padding: "0 44px", position: "relative", zIndex: 2 }}>
        <div style={{ height: "2px", backgroundColor: "#0b1f4d" }} />
        <div style={{ height: "2px" }} />
        <div style={{ height: "1px", backgroundColor: "#c59b27" }} />
      </div>

      {/* Main Content */}
      <div
        style={{
          padding: "16px 44px 12px 44px",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          position: "relative",
          zIndex: 2,
        }}
      >
        {/* Title Banner */}
        <div
          style={{
            background: "linear-gradient(135deg, #0b1f4d 0%, #163374 100%)",
            color: "#ffffff",
            textAlign: "center",
            padding: "9px 16px",
            borderRadius: "6px",
            borderBottom: "3px solid #c59b27",
            marginBottom: "13px",
          }}
        >
          <div
            style={{
              fontFamily: FONT_SERIF,
              fontSize: "13.2px",
              fontWeight: 700,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            Official Joining Confirmation &amp; 2-Year Service Agreement
          </div>
          <div style={{ fontSize: "10px", fontWeight: 600, color: "#f8e396", marginTop: "2px" }}>
            பணி நியமன உறுதிப்படுத்தல் மற்றும் 2 வருடப் பணி ஒப்பந்தக் கடிதம்
          </div>
        </div>

        {hasCustomEdit ? (
          <div
            style={{
              backgroundColor: "rgba(255,255,255,0.92)",
              border: "1px solid #cbd5e1",
              borderLeft: "4px solid #0b1f4d",
              borderRadius: "6px",
              padding: "16px 20px",
              fontSize: "10.2px",
              lineHeight: 1.65,
              whiteSpace: "pre-wrap",
              color: "#1e293b",
              flex: 1,
              overflow: "hidden",
            }}
          >
            {letterBody}
          </div>
        ) : (
          <>
            {/* Recipient Card */}
            <div
              style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderLeft: "3.5px solid #c59b27",
                borderRadius: "5px",
                padding: "8px 14px",
                marginBottom: "11px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ fontSize: "8px", fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  பெறுநர் / Addressed To
                </div>
                <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0b1f4d", marginTop: "1px" }}>
                  {staff?.name || "Teacher"}
                </div>
                <div style={{ fontSize: "9.5px", color: "#334155", fontWeight: 600 }}>
                  {staff?.role || "Teacher"} &nbsp;•&nbsp; Staff ID:{" "}
                  <strong style={{ fontFamily: "monospace", color: "#1d4ed8" }}>
                    {staff?.id || "-"}
                  </strong>
                </div>
              </div>
              <div style={{ textAlign: "right", fontSize: "9.2px", color: "#475569" }}>
                <div>
                  <strong style={{ color: "#0b1f4d" }}>To:</strong> {recipientEmail || staff?.email || "-"}
                </div>
                <div style={{ marginTop: "2px", fontWeight: 700, color: "#1d4ed8" }}>
                  2-Year Engagement (24 Months)
                </div>
              </div>
            </div>

            {/* Welcome Salutation */}
            <div style={{ marginBottom: "11px", fontSize: "9.8px", lineHeight: 1.54, color: "#1e293b" }}>
              <strong style={{ color: "#0b1f4d" }}>வணக்கம் {staff?.name || "ஆசிரியர்"},</strong>
              <p style={{ margin: "3px 0 0 0", textAlign: "justify" }}>
                <strong>{instituteName}</strong>-இல் நீங்கள் &ldquo;<strong>{staff?.role || "Teacher"}</strong>&rdquo; ஆக
                இணைந்திருப்பதை மிகுந்த மகிழ்ச்சியுடன் உறுதிப்படுத்துகிறோம். உங்கள் பணி விபரங்களும் 2 வருடப் பணி
                ஒப்பந்தத்தின் முக்கிய விதிமுறைகளும் கீழே வரிசையாக வழங்கப்பட்டுள்ளன.
              </p>
            </div>

            {/* Structured Employee Details Table */}
            <div style={{ marginBottom: "12px", borderRadius: "6px", overflow: "hidden", border: "1px solid #cbd5e1" }}>
              <div
                style={{
                  backgroundColor: "#0b1f4d",
                  color: "#ffffff",
                  fontSize: "9px",
                  fontWeight: 700,
                  padding: "5px 12px",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  borderBottom: "2px solid #c59b27",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>Employee &amp; Appointment Details</span>
                <span style={{ color: "#f8e396" }}>பணியாளர் விபரங்கள்</span>
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "9.2px" }}>
                <tbody>
                  {[
                    ["Full Name / முழுப் பெயர்", staff?.name || "-"],
                    ["Designation / பதவி", staff?.role || "Teacher"],
                    ["Staff ID / பணியாளர் எண்", String(staff?.id || "-")],
                    ["Email Address / மின்னஞ்சல்", recipientEmail || staff?.email || "-"],
                    ["Date of Joining / இணைந்த தேதி", joinDateDisplay],
                    ["Agreement Period / ஒப்பந்தக் காலம்", `${joinDateDisplay}  →  ${endDateDisplay} (2 Years)`],
                    ["Assigned Classes / ஒதுக்கப்பட்ட பாடங்கள்", assignedSummary],
                  ].map(([label, value], idx, arr) => (
                    <tr
                      key={label}
                      style={{
                        backgroundColor: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                        borderBottom: idx === arr.length - 1 ? "none" : "1px solid #e2e8f0",
                      }}
                    >
                      <td
                        style={{
                          width: "42%",
                          padding: "5.5px 12px",
                          fontWeight: 700,
                          color: "#0b1f4d",
                          borderRight: "1px solid #e2e8f0",
                        }}
                      >
                        {label}
                      </td>
                      <td style={{ padding: "5.5px 12px", color: "#0f172a", fontWeight: idx < 2 ? 700 : 500 }}>
                        {value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Ordered Clauses 01–05 */}
            <div style={{ marginBottom: "8px" }}>
              <div
                style={{
                  fontSize: "9.2px",
                  fontWeight: 800,
                  color: "#0b1f4d",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  borderBottom: "2px solid #c59b27",
                  paddingBottom: "3px",
                  marginBottom: "8px",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>Key Terms of the 2-Year Service Agreement</span>
                <span style={{ color: "#1d4ed8" }}>2 வருட ஒப்பந்த முக்கிய விதிமுறைகள்</span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                {SUMMARY_CLAUSES.map((clause) => (
                  <div
                    key={clause.num}
                    style={{
                      display: "flex",
                      gap: "10px",
                      alignItems: "flex-start",
                      padding: "7px 11px",
                      backgroundColor: "rgba(248, 250, 252, 0.92)",
                      border: "1px solid #dbe3ef",
                      borderLeft: "3.5px solid #0b1f4d",
                      borderRadius: "5px",
                    }}
                  >
                    <span
                      style={{
                        backgroundColor: "#0b1f4d",
                        color: "#f8e396",
                        border: "1px solid #c59b27",
                        borderRadius: "4px",
                        fontSize: "9px",
                        fontWeight: 800,
                        padding: "2px 6px",
                        flexShrink: 0,
                        marginTop: "1px",
                      }}
                    >
                      {clause.num}
                    </span>
                    <div style={{ fontSize: "9px", lineHeight: 1.48 }}>
                      <div style={{ fontWeight: 800, color: "#0b1f4d", marginBottom: "1px" }}>
                        {clause.titleTa}{" "}
                        <span style={{ color: "#1d4ed8", fontWeight: 600 }}>({clause.titleEn})</span>
                      </div>
                      <div style={{ color: "#334155" }}>{clause.bodyTa}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Executive Signature Section */}
        <div
          style={{
            marginTop: "auto",
            paddingTop: "12px",
            display: "grid",
            gridTemplateColumns: "1.15fr 0.85fr 1.15fr",
            gap: "18px",
            alignItems: "end",
          }}
        >
          {/* Director */}
          <div>
            <div style={{ fontSize: "8.8px", fontWeight: 700, color: "#475569", marginBottom: "38px" }}>
              For {instituteName},
            </div>
            <div style={{ borderTop: "1.5px solid #0b1f4d", paddingTop: "4px" }}>
              <div style={{ fontSize: "10.5px", fontWeight: 800, color: "#0b1f4d" }}>
                {ACADEMY_IDENTITY.director}
              </div>
              <div style={{ fontSize: "8.8px", color: "#475569", fontWeight: 600 }}>
                Director / இயக்குனர்
              </div>
              <div style={{ fontSize: "8px", color: "#64748b" }}>Date: ___________________</div>
            </div>
          </div>

          {/* Blank Official Seal Box */}
          <div
            style={{
              border: "1.5px dashed #94a3b8",
              borderRadius: "6px",
              height: "74px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#f8fafc",
              color: "#64748b",
              fontSize: "8px",
              textAlign: "center",
            }}
          >
            <div style={{ fontWeight: 800, letterSpacing: "0.06em" }}>OFFICIAL SEAL</div>
            <div style={{ fontSize: "7.5px", marginTop: "1px" }}>அதிகாரப்பூர்வ முத்திரை</div>
          </div>

          {/* Teacher */}
          <div>
            <div style={{ fontSize: "8.8px", fontWeight: 700, color: "#475569", marginBottom: "38px" }}>
              Accepted &amp; Agreed By,
            </div>
            <div style={{ borderTop: "1.5px solid #1d4ed8", paddingTop: "4px" }}>
              <div style={{ fontSize: "10.5px", fontWeight: 800, color: "#0b1f4d" }}>
                {staff?.name || "Teacher"}
              </div>
              <div style={{ fontSize: "8.8px", color: "#475569", fontWeight: 600 }}>
                Teacher Signature / கையொப்பம்
              </div>
              <div style={{ fontSize: "8px", color: "#64748b" }}>Date: ___________________</div>
            </div>
          </div>
        </div>
      </div>

      {/* Locked Executive Footer */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 2 }}>
        <div
          style={{
            margin: "0 44px",
            height: "1.5px",
            background: "linear-gradient(90deg, #0b1f4d 0%, #c59b27 50%, #0b1f4d 100%)",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "9px 44px 14px 44px",
            fontSize: "9px",
            color: "#475569",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span>
              <strong style={{ color: "#0b1f4d" }}>Email:</strong> {ACADEMY_IDENTITY.email}
            </span>
            <span style={{ color: "#c59b27", fontWeight: 800 }}>◆</span>
            <span>
              <strong style={{ color: "#0b1f4d" }}>Web:</strong> {ACADEMY_IDENTITY.website}
            </span>
          </div>
          <div
            style={{
              fontWeight: 700,
              color: "#0b1f4d",
              backgroundColor: "#f1f5f9",
              border: "1px solid #cbd5e1",
              borderRadius: "4px",
              padding: "2px 8px",
              fontSize: "8.5px",
            }}
          >
            Official Copy • {isDemo ? "DEMO" : "Page 1 of 1"}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#0b1f4d] via-[#163374] to-[#1d4ed8] border-b-2 border-[#c59b27] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white p-0.5 border-2 border-[#c59b27] flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src={logoSrc}
                alt="Logo"
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold truncate">
                Confirmation &amp; 2-Year Agreement Letter
              </h3>
              <p className="text-xs text-blue-100 truncate">
                {staff?.name} • {staff?.role || "Teacher"} • Executive A4 Letterhead PDF
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 transition-colors"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-100">
          {/* Controls Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  அனுப்ப வேண்டிய மின்னஞ்சல் முகவரி (Recipient Email) *
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="teacher@example.com"
                    className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                  {recipientEmail.trim() &&
                    recipientEmail.trim() !== String(staff?.email || "").trim() && (
                      <button
                        type="button"
                        onClick={handleSaveEmailToEmployee}
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold whitespace-nowrap"
                      >
                        Save Email
                      </button>
                    )}
                </div>
              </div>
              <label className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isDemo}
                  onChange={(e) => setIsDemo(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <span className="text-xs font-bold text-amber-900">DEMO மாதிரிப் பிரதி</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="text-xs">
                {smtpStatus.checked ? (
                  smtpStatus.configured ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <CheckCircle2 size={14} /> நேரடி மின்னஞ்சல் (SMTP) தயாராக உள்ளது
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                      <AlertCircle size={14} /> சர்வர் SMTP இணைக்கப்படவில்லை — Gmail/Email App அல்லது PDF மூலம் உடனே அனுப்பலாம்
                    </span>
                  )
                ) : (
                  <span className="text-slate-400">மின்னஞ்சல் நிலை சரிபார்க்கப்படுகிறது...</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/admin/teacher-agreements?staffId=${encodeURIComponent(String(staff.id))}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0b1f4d] hover:bg-[#163374] text-[#f8e396] rounded-xl text-xs font-bold transition-colors"
                >
                  <FileText size={13} /> Open Full 4-Page Agreement
                </button>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode("preview")}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      viewMode === "preview"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Eye size={13} /> Preview A4
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("edit")}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      viewMode === "edit"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Edit3 size={13} /> Edit Text
                  </button>
                </div>
              </div>
            </div>

            {staff?.confirmationLetterSentAt && (
              <p className="text-[11px] text-emerald-700 font-medium">
                கடைசியாக அனுப்பப்பட்டது: {new Date(staff.confirmationLetterSentAt).toLocaleString()} (
                {staff.confirmationLetterEmail || staff.email})
              </p>
            )}
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : feedback.type === "warning"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : "bg-red-50 border-red-200 text-red-800"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Executive A4 Preview or Custom Text Editor */}
          {viewMode === "edit" ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-600">
                  Email Subject (தலைப்பு)
                </label>
                {hasCustomEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setLetterBody(buildDefaultLetter(staff, instituteName));
                      setHasCustomEdit(false);
                    }}
                    className="text-xs font-bold text-blue-700 hover:underline"
                  >
                    Restore Structured A4 Table Layout
                  </button>
                )}
              </div>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  கடிதம் &amp; 2 வருட ஒப்பந்த விபரங்கள் (மின்னஞ்சல் மற்றும் தனிப்பயன் PDF-க்கு)
                </label>
                <textarea
                  value={letterBody}
                  onChange={(e) => {
                    setLetterBody(e.target.value);
                    setHasCustomEdit(true);
                  }}
                  rows={15}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-3 text-sm leading-relaxed font-sans focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="bg-slate-300/70 rounded-2xl border border-slate-300 p-4 flex justify-center overflow-x-auto">
              <div
                className="shadow-xl border border-slate-300 rounded-xs overflow-hidden bg-white"
                style={{ width: "794px", minWidth: "794px" }}
              >
                {renderExecutiveA4Letter()}
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSendServerEmail}
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0b1f4d] hover:bg-[#163374] text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50"
            >
              <Send size={14} />
              {sending ? "அனுப்பப்படுகிறது..." : "Send Email"}
            </button>

            <a
              href={mailtoHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold"
            >
              <ExternalLink size={14} />
              Open Email App
            </a>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#c59b27] hover:bg-[#b58d1f] text-[#0b1f4d] rounded-xl text-xs font-extrabold shadow-sm disabled:opacity-50"
            >
              <Download size={14} />
              {downloadingPdf ? "Generating A4 PDF..." : "Download Beautiful A4 PDF"}
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 rounded-xl text-xs font-bold"
          >
            <MessageCircle size={14} />
            WhatsApp (Optional)
          </a>
        </div>
      </div>

      {/* Hidden 1:1 unscaled A4 node exclusively for razor-sharp PDF generation */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          width: "794px",
          height: "1123px",
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        {renderExecutiveA4Letter(exportRef)}
      </div>
    </div>
  );
}
