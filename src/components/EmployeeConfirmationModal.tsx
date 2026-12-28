import React, { useEffect, useMemo, useRef, useState } from "react";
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
} from "lucide-react";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import { normalizeAssignedClasses } from "../lib/teacherAssignments";
import { getAdminSettings, getStaffs, saveStaffs } from "../lib/db";

interface EmployeeConfirmationModalProps {
  staff: any;
  onClose: () => void;
  onStaffUpdated?: (updatedStaff: any) => void;
}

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

const buildDefaultLetter = (staff: any, instituteName: string) => {
  const today = formatDisplayDate();
  const joinDate = formatDisplayDate(staff?.joinDate);
  const endDate = addYearsToDate(staff?.joinDate, 2);
  const assignments = normalizeAssignedClasses(staff);
  const assignedSummary =
    assignments.length > 0
      ? assignments.map((a) => `${a.grade} (${a.subject})`).join(", ")
      : "நிர்வாகம் ஒதுக்கும் வகுப்புகள் / As assigned by Academy";

  return `தேதி / Date: ${today}
ஆவண எண் / Ref: ADOA/EMP/${String(staff?.id || "DEMO").slice(-6).toUpperCase()}

வணக்கம் ${staff?.name || "ஆசிரியர்"},

பொருள்: பணி நியமன உறுதிப்படுத்தல் மற்றும் 2 வருடப் பணி ஒப்பந்தம் (மாதிரி / DEMO)
Subject: Joining Confirmation & 2-Year Service Agreement (DEMO DRAFT)

${instituteName}-இல் நீங்கள் "${staff?.role || "Teacher (ஆசிரியர்)"}" ஆக இணைந்திருப்பதை மிகுந்த மகிழ்ச்சியுடன் உறுதிப்படுத்துகிறோம்.

பணியாளர் விபரங்கள் / Employee Details:
- பெயர் / Name: ${staff?.name || "-"}
- பதவி / Role: ${staff?.role || "Teacher"}
- பணியாளர் எண் / Staff ID: ${staff?.id || "-"}
- மின்னஞ்சல் / Email: ${staff?.email || "-"}
- இணைந்த தேதி / Date of Joining: ${joinDate}
- ஒப்பந்தக் காலம் / Agreement Period: ${joinDate} முதல் ${endDate} வரை (2 வருடங்கள்)
- ஒதுக்கப்பட்ட பாடங்கள் / Assigned Classes: ${assignedSummary}

========================================================
2 வருடப் பணி ஒப்பந்த விதிமுறைகள் (DEMO — மாதிரி விதிமுறைகள்)
========================================================

1. பணிக் காலம் (Minimum 2-Year Commitment):
   நிறுவனத்தில் இணைந்த தேதியிலிருந்து குறைந்தபட்சம் 2 (இரண்டு) வருடங்கள் தொடர்ந்து பணியாற்ற வேண்டும். (This is a demo clause — final terms will be confirmed by Management.)

2. வகுப்பு மற்றும் கற்றல் பொறுப்புகள் (Teaching Duties):
   ஒதுக்கப்பட்ட தரம் மற்றும் பாடங்களுக்கான நேரலை/பதிவு வகுப்புகள், YouTube Recording மற்றும் PDF பாடக்குறிப்புகளை உரிய நேரத்தில் வழங்க வேண்டும்.

3. நேரந்தவறாமை மற்றும் ஒழுக்கம் (Punctuality & Conduct):
   அகாடமியின் நேர அட்டவணை மற்றும் மாணவர் நலக் கொள்கைகளைப் பின்பற்றி, தரமான கற்பித்தலை வழங்க வேண்டும்.

4. இரகசியக்காப்பு (Confidentiality):
   அகாடமியின் மாணவர் தரவுகள், பாடக்குறிப்புகள் மற்றும் உள் தகவல்களை மூன்றாம் தரப்பினருடன் பகிரக் கூடாது.

5. ஒப்பந்த உறுதிப்படுத்தல் (Acceptance):
   மேற்கண்ட விதிமுறைகளை வாசித்து ஒப்புக்கொள்கிறீர்கள் என்றால், இந்த மின்னஞ்சலுக்கு "I AGREE / ஒப்புக்கொள்கிறேன்" எனப் பதிலளிக்கவும்.

குறிப்பு: இது தற்போதைக்குத் தயாரிக்கப்பட்ட மாதிரி (DEMO) ஒப்பந்தக் கடிதம் மட்டுமே. நிர்வாகத்தின் இறுதி விதிமுறைகள் இணைக்கப்பட்ட பின் அதிகாரப்பூர்வக் கடிதம் வழங்கப்படும்.

அன்புடன்,
இயக்குனர் / Director
${instituteName}`;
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
  const [instituteName, setInstituteName] = useState("AGARAM DHINES ONLINE ACADEMY");
  const [recipientEmail, setRecipientEmail] = useState(String(staff?.email || "").trim());
  const [isDemo, setIsDemo] = useState(true);
  const [viewMode, setViewMode] = useState<"preview" | "edit">("preview");
  const [subject, setSubject] = useState(
    `[DEMO] Joining Confirmation & 2-Year Service Agreement — ${staff?.name || "Teacher"}`
  );
  const [letterBody, setLetterBody] = useState(() =>
    buildDefaultLetter(staff, "AGARAM DHINES ONLINE ACADEMY")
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

  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getAdminSettings()
      .then((settings) => {
        if (settings?.instituteName) {
          setInstituteName(settings.instituteName);
          setLetterBody(buildDefaultLetter(staff, settings.instituteName));
        }
      })
      .catch(() => {});

    fetch("/api/email-status")
      .then((r) => r.json())
      .then((data) => {
        setSmtpStatus({
          checked: true,
          configured: Boolean(data?.configured),
          fromDomain: data?.fromDomain || null,
        });
      })
      .catch(() => {
        setSmtpStatus({ checked: true, configured: false, fromDomain: null });
      });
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
      setFeedback({ type: "success", text: `மின்னஞ்சல் (${cleaned}) பணியாளர் விபரத்தில் சேமிக்கப்பட்டது.` });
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
          text: `உறுதிப்படுத்தல் கடிதம் ${cleaned} என்ற மின்னஞ்சலுக்கு வெற்றிகரமாக அனுப்பப்பட்டது!`,
        });
      } else if (data?.configured === false) {
        setSmtpStatus({ checked: true, configured: false, fromDomain: null });
        setFeedback({
          type: "warning",
          text:
            data.error ||
            "சர்வர் SMTP இன்னும் இணைக்கப்படவில்லை. 'Email App-ல் திற' அல்லது 'PDF Download' மூலம் உடனடியாக அனுப்பலாம்.",
        });
      } else {
        setFeedback({
          type: "error",
          text: data?.error || "மின்னஞ்சல் அனுப்ப முடியவில்லை. மீண்டும் முயற்சிக்கவும்.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "சேவையகத்துடன் தொடர்பு கொள்ள முடியவில்லை. 'Email App-ல் திற' அல்லது 'PDF Download' பயன்படுத்தவும்.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${letterBody}`);
      setCopied(true);
      setFeedback({ type: "success", text: "கடிதம் நகலெடுக்கப்பட்டது (Copied to clipboard)." });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback({ type: "error", text: "நகலெடுக்க முடியவில்லை. தயவுசெய்து கையேடாக நகலெடுக்கவும்." });
    }
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current) {
      setViewMode("preview");
      setTimeout(handleDownloadPdf, 150);
      return;
    }
    setDownloadingPdf(true);
    try {
      const dataUrl = await toPng(previewRef.current, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const imgProps = pdf.getImageProperties(dataUrl);
      const pdfHeight = (imgProps.height * pageWidth) / imgProps.width;
      const maxHeight = pdf.internal.pageSize.getHeight();
      if (pdfHeight <= maxHeight) {
        pdf.addImage(dataUrl, "PNG", 0, 0, pageWidth, pdfHeight);
      } else {
        const scaledWidth = (imgProps.width * maxHeight) / imgProps.height;
        const offsetX = (pageWidth - scaledWidth) / 2;
        pdf.addImage(dataUrl, "PNG", offsetX, 0, scaledWidth, maxHeight);
      }
      const safeName = String(staff?.name || "employee").replace(/[^a-zA-Z0-9_-]+/g, "_");
      pdf.save(`${safeName}_Confirmation_Agreement_Letter.pdf`);
    } catch {
      setFeedback({ type: "error", text: "PDF உருவாக்குவதில் பிழை ஏற்பட்டது." });
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-blue-900 to-indigo-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Mail size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black truncate">
                Confirmation &amp; 2-Year Agreement Letter
              </h3>
              <p className="text-xs text-blue-200 truncate">
                {staff?.name} • {staff?.role || "Teacher"} (மாதிரி ஒப்பந்தக் கடிதம்)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-slate-50">
          {/* Recipient Email & Demo Switch */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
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
                  <Eye size={13} /> Preview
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
                  <Edit3 size={13} /> Edit Letter
                </button>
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

          {/* Letter Preview or Editor */}
          {viewMode === "edit" ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Email Subject (தலைப்பு)
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  கடிதம் &amp; 2 வருட ஒப்பந்த விபரங்கள் (நீங்கள் விரும்பியபடி திருத்தலாம்)
                </label>
                <textarea
                  value={letterBody}
                  onChange={(e) => setLetterBody(e.target.value)}
                  rows={16}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-3 text-sm leading-relaxed font-sans focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>
          ) : (
            <div
              ref={previewRef}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-900 text-white px-7 py-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-amber-300 font-bold">
                      Official Joining Confirmation &amp; Service Agreement
                    </p>
                    <h2 className="text-xl sm:text-2xl font-black mt-1">{instituteName}</h2>
                    <p className="text-xs text-blue-200 mt-0.5">
                      அகரம் தினேஷ் ஆன்லைன் அகாடமி
                    </p>
                  </div>
                  {isDemo && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-amber-950 text-[11px] font-black shrink-0">
                      DEMO DRAFT
                    </span>
                  )}
                </div>
              </div>

              <div className="p-7 space-y-5 text-sm text-slate-800">
                <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-500">
                  <span>
                    <strong className="text-slate-700">Subject:</strong> {subject}
                  </span>
                  <span>
                    <strong className="text-slate-700">To:</strong> {recipientEmail || "-"}
                  </span>
                </div>

                <div className="whitespace-pre-wrap leading-7 font-sans text-[13.5px] text-slate-800">
                  {letterBody}
                </div>

                <div className="pt-8 mt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs">
                  <div>
                    <div className="h-10 border-b border-slate-400 mb-1.5" />
                    <p className="font-bold text-slate-800">இயக்குனர் / Director</p>
                    <p className="text-slate-500">{instituteName}</p>
                  </div>
                  <div>
                    <div className="h-10 border-b border-slate-400 mb-1.5" />
                    <p className="font-bold text-slate-800">
                      ஆசிரியர் கையொப்பம் / Teacher Signature
                    </p>
                    <p className="text-slate-500">{staff?.name}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="px-5 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSendServerEmail}
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50"
            >
              <Send size={14} />
              {sending ? "அனுப்பப்படுகிறது..." : "Send Email"}
            </button>

            <a
              href={mailtoHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold"
            >
              <ExternalLink size={14} />
              Open Email App
            </a>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold disabled:opacity-50"
            >
              <Download size={14} />
              {downloadingPdf ? "PDF..." : "Download PDF"}
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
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
            title="Optional: Send via WhatsApp directly without API"
          >
            <MessageCircle size={14} />
            WhatsApp (Optional)
          </a>
        </div>
      </div>
    </div>
  );
}
