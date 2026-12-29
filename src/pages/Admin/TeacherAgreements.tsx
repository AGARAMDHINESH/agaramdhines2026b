import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  FileText,
  Download,
  Printer,
  Mail,
  Save,
  Plus,
  Search,
  Trash2,
  Copy,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Users,
  BookOpen,
  ShieldCheck,
  History,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  Edit3,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Languages,
} from "lucide-react";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import {
  AgreementLanguage,
  AgreementPaymentModel,
  TeacherAgreement,
  deleteTeacherAgreement,
  getAdminSettings,
  getStaffs,
  getTeacherAgreements,
  saveTeacherAgreements,
} from "../../lib/db";
import { resolveLogoDataUrl } from "../../lib/logoDataUrl";
import {
  ACADEMY_IDENTITY,
  PAYMENT_MODEL_LABELS,
  buildPlainTextAgreementEmail,
  calculateTwoYearEndDate,
  createBlankAgreement,
  formatReadableDate,
  generateAgreementRef,
  generateStaffId,
  getDefaultClauses,
} from "../../data/teacherAgreementTemplates";
import TeacherAgreementDocument from "../../components/TeacherAgreementDocument";

type EditorTab = "form" | "clauses" | "witnesses";
type FeedbackBanner = { type: "success" | "error" | "warning" | "info"; text: string } | null;

export default function TeacherAgreements() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [agreements, setAgreements] = useState<TeacherAgreement[]>([]);
  const [staffs, setStaffs] = useState<any[]>([]);
  const [logoSrc, setLogoSrc] = useState<string>("/logo.png");
  const [current, setCurrent] = useState<TeacherAgreement>(() => createBlankAgreement());
  const [isDirty, setIsDirty] = useState(false);

  const [activeTab, setActiveTab] = useState<EditorTab>("form");
  const [showHistory, setShowHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Draft" | "Finalized" | "Emailed">("All");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [expandedClauseId, setExpandedClauseId] = useState<string>("clause_01");

  const [previewScale, setPreviewScale] = useState<number>(0.68);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [showEmailPanel, setShowEmailPanel] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [smtpConfigured, setSmtpConfigured] = useState<boolean | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner>(null);

  // Separate unscaled 1:1 refs exclusively for razor-sharp PDF capture & print
  const exportPageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const initializedFromQuery = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const loadAll = async () => {
      try {
        const [savedAgreements, staffList, settings] = await Promise.all([
          getTeacherAgreements(),
          getStaffs(),
          getAdminSettings(),
        ]);

        if (cancelled) return;
        const sorted = [...(savedAgreements || [])].sort(
          (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
        );
        setAgreements(sorted);
        setStaffs(Array.isArray(staffList) ? staffList : []);
        const resolvedLogo = await resolveLogoDataUrl(settings?.profileImage);
        if (!cancelled) {
          setLogoSrc(resolvedLogo);
        }

        const staffIdParam = searchParams.get("staffId");
        const agreementIdParam = searchParams.get("agreementId");

        if (!initializedFromQuery.current) {
          initializedFromQuery.current = true;
          if (agreementIdParam) {
            const match = sorted.find((a) => String(a.id) === String(agreementIdParam));
            if (match) {
              setCurrent(match);
              return;
            }
          }
          if (staffIdParam) {
            const staffMember = (staffList || []).find(
              (s: any) => String(s.id) === String(staffIdParam)
            );
            const existingDraft = sorted.find(
              (a) =>
                String(a.linkedStaffRecordId || "") === String(staffIdParam) ||
                String(a.staffId || "") === String(staffIdParam)
            );
            if (existingDraft) {
              setCurrent(existingDraft);
              setFeedback({
                type: "info",
                text: `Loaded existing agreement (${existingDraft.referenceNumber}) for ${existingDraft.teacherFullName || "teacher"}.`,
              });
            } else if (staffMember) {
              const draft = createBlankAgreement(staffMember, sorted.length);
              setCurrent(draft);
              setIsDirty(true);
              setFeedback({
                type: "info",
                text: `Pre-filled new agreement draft for ${staffMember.name}. Review terms and save.`,
              });
            }
            return;
          }
          if (sorted.length > 0) {
            setCurrent(sorted[0]);
          } else {
            setCurrent(createBlankAgreement(undefined, 0));
          }
        }
      } catch (err) {
        console.warn("Failed loading teacher agreements workspace:", err);
      }
    };

    loadAll();

    fetch("/api/email-status")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setSmtpConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (!cancelled) setSmtpConfigured(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove("printing-agreement");
    };
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("afterprint", handleAfterPrint);
      document.body.classList.remove("printing-agreement");
    };
  }, []);

  const updateField = <K extends keyof TeacherAgreement>(
    key: K,
    value: TeacherAgreement[K]
  ) => {
    setCurrent((prev) => {
      const next: TeacherAgreement = { ...prev, [key]: value };
      if (key === "agreementStartDate" && typeof value === "string") {
        next.agreementEndDate = calculateTwoYearEndDate(value);
      }
      if (key === "dateOfJoining" && typeof value === "string" && !prev.agreementStartDate) {
        next.agreementStartDate = value;
        next.agreementEndDate = calculateTwoYearEndDate(value);
      }
      return next;
    });
    setIsDirty(true);
  };

  const handleClauseChange = (
    id: string,
    field: "titleEn" | "titleTa" | "bodyEn" | "bodyTa",
    value: string
  ) => {
    setCurrent((prev) => ({
      ...prev,
      clauses: prev.clauses.map((c) => (c.id === id ? { ...c, [field]: value } : c)),
    }));
    setIsDirty(true);
  };

  const handleSelectExistingStaff = (staffRecordId: string) => {
    if (!staffRecordId) return;
    const member = staffs.find((s) => String(s.id) === String(staffRecordId));
    if (!member) return;
    const prefilled = createBlankAgreement(member, agreements.length);
    setCurrent(prefilled);
    setIsDirty(true);
    setActiveTab("form");
    setShowHistory(false);
    setFeedback({
      type: "info",
      text: `Loaded details for ${member.name}. Please enter agreed payment terms before finalizing.`,
    });
  };

  const handleNewBlank = () => {
    const fresh = createBlankAgreement(undefined, agreements.length);
    setCurrent(fresh);
    setIsDirty(true);
    setActiveTab("form");
    setShowHistory(false);
    setSearchParams({});
    setFeedback({
      type: "info",
      text: "Started a new blank teacher appointment & 2-year service agreement draft.",
    });
  };

  const handleSave = async (nextStatus?: TeacherAgreement["status"]) => {
    setSaving(true);
    setFeedback(null);
    try {
      const nowIso = new Date().toISOString();
      const record: TeacherAgreement = {
        ...current,
        status: nextStatus || current.status || "Draft",
        updatedAt: nowIso,
        createdAt: current.createdAt || nowIso,
      };
      const existsIdx = agreements.findIndex((a) => String(a.id) === String(record.id));
      const updated =
        existsIdx >= 0
          ? agreements.map((a) => (String(a.id) === String(record.id) ? record : a))
          : [record, ...agreements];
      updated.sort(
        (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );
      await saveTeacherAgreements(updated);
      setAgreements(updated);
      setCurrent(record);
      setIsDirty(false);
      setFeedback({
        type: "success",
        text: `Agreement ${record.referenceNumber} saved as ${record.status}.`,
      });
    } catch (err) {
      console.error("Error saving agreement:", err);
      setFeedback({
        type: "error",
        text: "Failed to save agreement. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAgreement = async (id: string) => {
    try {
      const updated = await deleteTeacherAgreement(id);
      setAgreements(updated);
      setPendingDeleteId(null);
      if (String(current.id) === String(id)) {
        setCurrent(updated.length > 0 ? updated[0] : createBlankAgreement(undefined, 0));
        setIsDirty(false);
      }
      setFeedback({ type: "success", text: "Agreement deleted from history." });
    } catch {
      setFeedback({ type: "error", text: "Could not delete agreement." });
    }
  };

  const handleDuplicate = (source: TeacherAgreement) => {
    const nowIso = new Date().toISOString();
    const copy: TeacherAgreement = {
      ...source,
      id: `agr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      referenceNumber: generateAgreementRef(source.staffId),
      status: "Draft",
      issueDate: nowIso.slice(0, 10),
      emailedAt: undefined,
      emailedTo: undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setCurrent(copy);
    setIsDirty(true);
    setShowHistory(false);
    setFeedback({
      type: "info",
      text: `Duplicated into new draft (${copy.referenceNumber}). Edit details and save.`,
    });
  };

  const handleDownloadPdf = async () => {
    const nodes = exportPageRefs.current.slice(0, 4);
    if (nodes.length < 4 || nodes.some((n) => !n)) {
      setFeedback({
        type: "error",
        text: "Document pages are still preparing. Please wait a moment and try again.",
      });
      return;
    }

    setExportingPdf(true);
    setFeedback({ type: "info", text: "Generating 4-page print-ready A4 PDF..." });
    try {
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      for (let i = 0; i < 4; i++) {
        const node = nodes[i] as HTMLDivElement;
        const dataUrl = await toPng(node, {
          pixelRatio: 2,
          backgroundColor: "#ffffff",
          skipFonts: true,
          width: 794,
          height: 1123,
        });
        if (i > 0) pdf.addPage("a4", "portrait");
        pdf.addImage(dataUrl, "PNG", 0, 0, 210, 297, undefined, "FAST");
      }

      const safeName = (current.teacherFullName || "Teacher")
        .replace(/[^A-Za-z0-9_-]+/g, "_")
        .slice(0, 40);
      const safeRef = (current.referenceNumber || "Agreement")
        .replace(/[^A-Za-z0-9_-]+/g, "_");
      pdf.save(`ADOA_Appointment_Agreement_${safeName}_${safeRef}.pdf`);
      setFeedback({
        type: "success",
        text: "4-page A4 PDF downloaded successfully with crisp signature spaces.",
      });
    } catch (err) {
      console.error("PDF generation failed:", err);
      setFeedback({
        type: "error",
        text: "PDF export encountered an error. You can also use 'Print A4' → 'Save as PDF'.",
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    document.body.classList.add("printing-agreement");
    window.setTimeout(() => {
      window.print();
    }, 100);
  };

  const openEmailDialog = () => {
    setEmailTo(current.email.trim());
    setEmailSubject(
      `Official Appointment Letter & 2-Year Service Agreement — ${current.teacherFullName || "Teacher"} (${current.referenceNumber})`
    );
    setShowEmailPanel(true);
  };

  const emailPlainBody = useMemo(() => buildPlainTextAgreementEmail(current), [current]);

  const mailtoHref = useMemo(() => {
    const params = new URLSearchParams({
      subject: emailSubject,
      body: emailPlainBody,
    });
    return `mailto:${encodeURIComponent(emailTo.trim())}?${params
      .toString()
      .replace(/\+/g, "%20")}`;
  }, [emailTo, emailSubject, emailPlainBody]);

  const handleSendEmail = async () => {
    const cleaned = emailTo.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setFeedback({ type: "error", text: "Please enter a valid recipient email address." });
      return;
    }

    setSendingEmail(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/send-employee-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: cleaned,
          subject: emailSubject,
          bodyText: emailPlainBody,
          employeeName: current.teacherFullName || "Teacher",
          instituteName: ACADEMY_IDENTITY.name,
          isDemo: false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.sent) {
        const sentAt = data.sentAt || new Date().toISOString();
        const updatedRecord: TeacherAgreement = {
          ...current,
          email: cleaned,
          status: "Emailed",
          emailedAt: sentAt,
          emailedTo: cleaned,
          updatedAt: sentAt,
        };
        const existsIdx = agreements.findIndex(
          (a) => String(a.id) === String(updatedRecord.id)
        );
        const updatedList =
          existsIdx >= 0
            ? agreements.map((a) =>
                String(a.id) === String(updatedRecord.id) ? updatedRecord : a
              )
            : [updatedRecord, ...agreements];
        await saveTeacherAgreements(updatedList);
        setAgreements(updatedList);
        setCurrent(updatedRecord);
        setIsDirty(false);
        setShowEmailPanel(false);
        setFeedback({
          type: "success",
          text: `Agreement emailed to ${cleaned} successfully.`,
        });
      } else {
        setFeedback({
          type: "warning",
          text:
            data?.message ||
            "SMTP email could not be sent right now. Use 'Open Email App' or 'Download PDF' to send manually.",
        });
      }
    } catch {
      setFeedback({
        type: "warning",
        text: "Could not reach email service. Use 'Open Email App' or 'Download PDF' to send manually.",
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(`${emailSubject}\n\n${emailPlainBody}`);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      setFeedback({ type: "warning", text: "Copy failed. Please select text manually." });
    }
  };

  const filteredAgreements = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return agreements.filter((a) => {
      const matchesStatus = statusFilter === "All" || a.status === statusFilter;
      const matchesQuery =
        !q ||
        (a.teacherFullName || "").toLowerCase().includes(q) ||
        (a.staffId || "").toLowerCase().includes(q) ||
        (a.referenceNumber || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [agreements, historySearch, statusFilter]);

  const statusBadgeClass = (status: TeacherAgreement["status"]) => {
    if (status === "Emailed") return "bg-emerald-100 text-emerald-800 border-emerald-200";
    if (status === "Finalized") return "bg-blue-100 text-blue-800 border-blue-200";
    return "bg-amber-100 text-amber-800 border-amber-200";
  };

  return (
    <div className="min-h-screen bg-slate-100/80 pb-12">
      {/* Executive Header Bar */}
      <div className="bg-gradient-to-r from-[#0f2557] via-[#163374] to-[#1d4ed8] text-white border-b-4 border-[#c59b27] px-4 md:px-6 py-4 shadow-md">
        <div className="max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => navigate("/admin/staffs")}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Back to All Employees"
            >
              <ArrowLeft size={18} />
            </button>
            <img
              src={logoSrc}
              alt="Academy Logo"
              className="w-11 h-11 rounded-lg bg-white p-1 border border-[#c59b27] object-contain shrink-0"
            />
            <div>
              <h1 className="text-lg md:text-xl font-extrabold tracking-tight flex flex-wrap items-center gap-2">
                <span>Teacher Appointment &amp; 2-Year Service Agreement</span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${statusBadgeClass(current.status)}`}>
                  {current.status}
                </span>
              </h1>
              <p className="text-xs text-slate-200 mt-0.5">
                {ACADEMY_IDENTITY.name} • Bilingual Tamil &amp; English • Ref:{" "}
                <span className="font-mono text-[#f3d87a] font-semibold">
                  {current.referenceNumber}
                </span>
                {isDirty && <span className="ml-2 text-amber-300 font-semibold">• Unsaved changes</span>}
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowHistory((v) => !v)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors border ${
                showHistory
                  ? "bg-[#c59b27] text-[#0f2557] border-[#c59b27]"
                  : "bg-white/10 hover:bg-white/20 text-white border-white/20"
              }`}
            >
              <History size={15} />
              Saved ({agreements.length})
            </button>
            <button
              onClick={handleNewBlank}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Plus size={15} /> New
            </button>
            <button
              onClick={() => handleSave()}
              disabled={saving}
              className="px-3.5 py-2 rounded-lg bg-white text-[#0f2557] hover:bg-slate-100 text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60"
            >
              <Save size={15} /> {saving ? "Saving..." : "Save Draft"}
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="px-3.5 py-2 rounded-lg bg-[#c59b27] hover:bg-[#b58d1f] text-[#0f2557] text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60"
            >
              <Download size={15} /> {exportingPdf ? "Exporting..." : "Download PDF (4 Pages)"}
            </button>
            <button
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Printer size={15} /> Print A4
            </button>
            <button
              onClick={openEmailDialog}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Mail size={15} /> Email
            </button>
          </div>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div className="max-w-[1600px] mx-auto px-4 md:px-6 mt-4">
          <div
            className={`px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : feedback.type === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : feedback.type === "warning"
                ? "bg-amber-50 border-amber-200 text-amber-800"
                : "bg-blue-50 border-blue-200 text-blue-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 size={16} />
              ) : (
                <AlertCircle size={16} />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              onClick={() => setFeedback(null)}
              className="text-xs font-bold opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Saved Agreement History Drawer */}
      {showHistory && (
        <div className="max-w-[1600px] mx-auto px-4 md:px-6 mt-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#0f2557]">
                  Saved Teacher Agreements History
                </h2>
                <p className="text-xs text-slate-500">
                  Search by teacher name, Staff ID, or reference number. Reopen to edit, duplicate, or export PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Search name or Staff ID..."
                    className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 w-56"
                  />
                </div>
                {(["All", "Draft", "Finalized", "Emailed"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      statusFilter === st
                        ? "bg-[#0f2557] text-white border-[#0f2557]"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredAgreements.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                No saved agreements match your search. Click <strong>Save Draft</strong> to store the current document.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                      <th className="py-2.5 px-3 font-bold">Teacher Name</th>
                      <th className="py-2.5 px-3 font-bold">Staff ID</th>
                      <th className="py-2.5 px-3 font-bold">Reference No.</th>
                      <th className="py-2.5 px-3 font-bold">Period (2 Yrs)</th>
                      <th className="py-2.5 px-3 font-bold">Status</th>
                      <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAgreements.map((agr) => (
                      <tr
                        key={agr.id}
                        className={`hover:bg-blue-50/40 transition-colors ${
                          String(agr.id) === String(current.id) ? "bg-blue-50/60" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3 font-bold text-[#0f2557]">
                          {agr.teacherFullName || "(Unnamed Teacher)"}
                          <div className="text-[11px] font-normal text-slate-500">
                            {agr.designation} {agr.subjects ? `• ${agr.subjects}` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">{agr.staffId || "-"}</td>
                        <td className="py-2.5 px-3 font-mono text-blue-700 font-semibold">
                          {agr.referenceNumber}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {formatReadableDate(agr.agreementStartDate, "-")} →{" "}
                          {formatReadableDate(agr.agreementEndDate, "-")}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${statusBadgeClass(agr.status)}`}>
                            {agr.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setCurrent(agr);
                                setIsDirty(false);
                                setShowHistory(false);
                              }}
                              className="px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold flex items-center gap-1"
                            >
                              <Edit3 size={12} /> Open
                            </button>
                            <button
                              onClick={() => handleDuplicate(agr)}
                              className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                              title="Duplicate as new draft"
                            >
                              <Copy size={13} />
                            </button>
                            {pendingDeleteId === agr.id ? (
                              <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-1.5 py-0.5">
                                <button
                                  onClick={() => handleDeleteAgreement(agr.id)}
                                  className="text-[11px] font-bold text-red-700 hover:underline"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setPendingDeleteId(null)}
                                  className="text-[11px] text-slate-500 ml-1"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setPendingDeleteId(agr.id)}
                                className="p-1.5 rounded-md bg-red-50 hover:bg-red-100 text-red-600"
                                title="Delete agreement"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 mt-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: FORM & CLAUSE EDITOR */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Quick Pre-fill from Staff */}
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
            <label className="text-xs font-bold text-[#0f2557] flex items-center gap-1.5 shrink-0">
              <Users size={14} className="text-blue-700" />
              Pre-fill Existing Teacher:
            </label>
            <select
              value=""
              onChange={(e) => handleSelectExistingStaff(e.target.value)}
              className="flex-1 text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">-- Choose staff member to auto-fill --</option>
              {staffs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role || "Teacher"}) {s.email ? `— ${s.email}` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Language Toggle Bar */}
          <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
              <Languages size={14} className="text-[#c59b27]" /> Document Language:
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(
                [
                  { id: "bilingual", label: "Bilingual (த + EN)" },
                  { id: "en", label: "English" },
                  { id: "ta", label: "தமிழ்" },
                ] as Array<{ id: AgreementLanguage; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => updateField("language", opt.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                    current.language === opt.id
                      ? "bg-[#0f2557] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0f2557]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Editor Tabs */}
          <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70">
            <button
              onClick={() => setActiveTab("form")}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                activeTab === "form"
                  ? "border-[#0f2557] text-[#0f2557] bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileText size={14} /> Teacher &amp; Terms
            </button>
            <button
              onClick={() => setActiveTab("clauses")}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                activeTab === "clauses"
                  ? "border-[#0f2557] text-[#0f2557] bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <BookOpen size={14} /> Clauses (12)
            </button>
            <button
              onClick={() => setActiveTab("witnesses")}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                activeTab === "witnesses"
                  ? "border-[#0f2557] text-[#0f2557] bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <ShieldCheck size={14} /> Sign &amp; Witness
            </button>
          </div>

          {/* Tab Body */}
          <div className="p-4 space-y-4 max-h-[calc(100vh-280px)] overflow-y-auto custom-scrollbar">
            {activeTab === "form" && (
              <>
                {/* Document Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-blue-50/50 rounded-xl border border-blue-100">
                  <div>
                    <label className="block text-[11px] font-bold text-[#0f2557] mb-1">
                      Reference Number
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={current.referenceNumber}
                        onChange={(e) => updateField("referenceNumber", e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateField("referenceNumber", generateAgreementRef(current.staffId))
                        }
                        className="p-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700"
                        title="Generate new reference number"
                      >
                        <RefreshCw size={13} />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#0f2557] mb-1">
                      Issue Date
                    </label>
                    <input
                      type="date"
                      value={current.issueDate}
                      onChange={(e) => updateField("issueDate", e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Personal Details */}
                <div className="space-y-3">
                  <div className="text-xs font-extrabold text-[#0f2557] uppercase tracking-wide border-b border-slate-100 pb-1">
                    1. Teacher Information
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Teacher Full Name
                      </label>
                      <input
                        type="text"
                        value={current.teacherFullName}
                        onChange={(e) => updateField("teacherFullName", e.target.value)}
                        placeholder="e.g., K. Priya"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Staff ID (Auto)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={current.staffId}
                          onChange={(e) => updateField("staffId", e.target.value)}
                          className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => updateField("staffId", generateStaffId(agreements.length))}
                          className="px-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-slate-700"
                          title="Auto-generate Staff ID"
                        >
                          <RefreshCw size={13} />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Designation / Position
                      </label>
                      <input
                        type="text"
                        value={current.designation}
                        onChange={(e) => updateField("designation", e.target.value)}
                        placeholder="Online Teacher / Lecturer"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={current.email}
                        onChange={(e) => updateField("email", e.target.value)}
                        placeholder="teacher@example.com"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Mobile Number
                      </label>
                      <input
                        type="text"
                        value={current.mobile}
                        onChange={(e) => updateField("mobile", e.target.value)}
                        placeholder="+94 7X XXX XXXX"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Residential Address
                      </label>
                      <textarea
                        rows={2}
                        value={current.residentialAddress}
                        onChange={(e) => updateField("residentialAddress", e.target.value)}
                        placeholder="Street, Town, District, Sri Lanka"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                {/* Teaching & Service Dates */}
                <div className="space-y-3">
                  <div className="text-xs font-extrabold text-[#0f2557] uppercase tracking-wide border-b border-slate-100 pb-1">
                    2. Assignment &amp; 2-Year Service Period
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Subject / Subjects
                      </label>
                      <input
                        type="text"
                        value={current.subjects}
                        onChange={(e) => updateField("subjects", e.target.value)}
                        placeholder="e.g., Mathematics, Tamil"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Assigned Grades
                      </label>
                      <input
                        type="text"
                        value={current.assignedGrades}
                        onChange={(e) => updateField("assignedGrades", e.target.value)}
                        placeholder="e.g., Grade 6, 7, 8, 9"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Date of Joining
                      </label>
                      <input
                        type="date"
                        value={current.dateOfJoining}
                        onChange={(e) => updateField("dateOfJoining", e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Agreement Start Date
                      </label>
                      <input
                        type="date"
                        value={current.agreementStartDate}
                        onChange={(e) => updateField("agreementStartDate", e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Agreement End Date{" "}
                        <span className="text-blue-700 font-semibold">(Auto-calculated +2 years)</span>
                      </label>
                      <input
                        type="date"
                        value={current.agreementEndDate}
                        onChange={(e) => updateField("agreementEndDate", e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-blue-300 bg-blue-50/40 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Working Schedule
                      </label>
                      <input
                        type="text"
                        value={current.workingSchedule}
                        onChange={(e) => updateField("workingSchedule", e.target.value)}
                        placeholder="e.g., Weekdays 6:00 PM – 8:30 PM & Saturday Morning"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                {/* Payment Terms */}
                <div className="space-y-3">
                  <div className="text-xs font-extrabold text-[#0f2557] uppercase tracking-wide border-b border-slate-100 pb-1">
                    3. Monthly Payment Terms (Leave blank if TBD)
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Monthly Payment Method
                    </label>
                    <select
                      value={current.paymentMethod}
                      onChange={(e) =>
                        updateField("paymentMethod", e.target.value as AgreementPaymentModel)
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-semibold text-[#0f2557]"
                    >
                      <option value="revenue_share">
                        {PAYMENT_MODEL_LABELS.revenue_share.en} — {PAYMENT_MODEL_LABELS.revenue_share.ta}
                      </option>
                      <option value="fixed_salary">
                        {PAYMENT_MODEL_LABELS.fixed_salary.en} — {PAYMENT_MODEL_LABELS.fixed_salary.ta}
                      </option>
                      <option value="per_student">
                        {PAYMENT_MODEL_LABELS.per_student.en} — {PAYMENT_MODEL_LABELS.per_student.ta}
                      </option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {current.paymentMethod === "revenue_share" && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Teacher Revenue Share (%)
                        </label>
                        <input
                          type="text"
                          value={current.revenueSharePercentage}
                          onChange={(e) => updateField("revenueSharePercentage", e.target.value)}
                          placeholder="Leave blank → shows ____%"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    )}
                    {current.paymentMethod === "fixed_salary" && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Fixed Monthly Salary (LKR)
                        </label>
                        <input
                          type="text"
                          value={current.fixedMonthlySalary}
                          onChange={(e) => updateField("fixedMonthlySalary", e.target.value)}
                          placeholder="Leave blank → shows ________"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    )}
                    {current.paymentMethod === "per_student" && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Per-Student Rate (LKR / student)
                        </label>
                        <input
                          type="text"
                          value={current.perStudentRate}
                          onChange={(e) => updateField("perStudentRate", e.target.value)}
                          placeholder="Leave blank → shows ________"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Monthly Payment Date
                      </label>
                      <input
                        type="text"
                        value={current.monthlyPaymentDate}
                        onChange={(e) => updateField("monthlyPaymentDate", e.target.value)}
                        placeholder="e.g., On or before 5th of every month"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    For legal accuracy, amounts and percentages are never invented automatically. Blank fields display clean write-in lines on the A4 document.
                  </p>
                </div>

                {/* Special Conditions */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Special Conditions (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={current.specialConditions}
                    onChange={(e) => updateField("specialConditions", e.target.value)}
                    placeholder="Add any class-specific commitments, pre-existing student declarations, or special terms..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => handleSave("Finalized")}
                    disabled={saving}
                    className="flex-1 py-2 rounded-lg bg-[#0f2557] hover:bg-[#163374] text-white text-xs font-bold transition-colors disabled:opacity-60"
                  >
                    Save &amp; Mark Finalized
                  </button>
                </div>
              </>
            )}

            {activeTab === "clauses" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">
                    Edit the Appointment Letter introduction and all 12 Service Agreement clauses in both English and Tamil.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      updateField("clauses", getDefaultClauses());
                      setFeedback({ type: "info", text: "Clauses 01–12 reset to standard Academy draft." });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 shrink-0"
                  >
                    Reset Defaults
                  </button>
                </div>

                {/* Appointment Intro */}
                <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl space-y-2">
                  <div className="text-xs font-extrabold text-[#0f2557]">
                    Appointment Letter Introduction (Page 1)
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">English</label>
                    <textarea
                      rows={3}
                      value={current.appointmentIntroEn}
                      onChange={(e) => updateField("appointmentIntroEn", e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">தமிழ் (Tamil)</label>
                    <textarea
                      rows={3}
                      value={current.appointmentIntroTa}
                      onChange={(e) => updateField("appointmentIntroTa", e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* 12 Accordion Clauses */}
                <div className="space-y-2">
                  {current.clauses.map((clause) => {
                    const isOpen = expandedClauseId === clause.id;
                    return (
                      <div
                        key={clause.id}
                        className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedClauseId(isOpen ? "" : clause.id)}
                          className="w-full px-3 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-left"
                        >
                          <div className="min-w-0 pr-2">
                            <span className="inline-block bg-[#0f2557] text-white text-[10px] font-bold px-1.5 py-0.5 rounded mr-2">
                              {clause.number}
                            </span>
                            <span className="text-xs font-bold text-slate-800">{clause.titleEn}</span>
                          </div>
                          {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </button>
                        {isOpen && (
                          <div className="p-3 space-y-2.5 border-t border-slate-100">
                            <div className="grid grid-cols-1 gap-2">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                  Title (English)
                                </label>
                                <input
                                  type="text"
                                  value={clause.titleEn}
                                  onChange={(e) =>
                                    handleClauseChange(clause.id, "titleEn", e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                  Body (English)
                                </label>
                                <textarea
                                  rows={3}
                                  value={clause.bodyEn}
                                  onChange={(e) =>
                                    handleClauseChange(clause.id, "bodyEn", e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                  தலைப்பு (Tamil Title)
                                </label>
                                <input
                                  type="text"
                                  value={clause.titleTa}
                                  onChange={(e) =>
                                    handleClauseChange(clause.id, "titleTa", e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                  விளக்கம் (Tamil Body)
                                </label>
                                <textarea
                                  rows={3}
                                  value={clause.bodyTa}
                                  onChange={(e) =>
                                    handleClauseChange(clause.id, "bodyTa", e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === "witnesses" && (
              <div className="space-y-4">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                  Signatures and the Official Academy Seal remain blank on Page 4 for genuine handwritten execution. You may optionally pre-fill witness names and NIC numbers below, or leave them blank to be filled by hand.
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#0f2557] mb-1">
                    Academy Authorized Signatory (Director)
                  </label>
                  <input
                    type="text"
                    value={current.directorName}
                    onChange={(e) => updateField("directorName", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-semibold"
                  />
                </div>

                {(["witness1", "witness2"] as const).map((wKey, idx) => (
                  <div key={wKey} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <div className="text-xs font-extrabold text-[#0f2557]">
                      Witness 0{idx + 1} / சாட்சி 0{idx + 1} (Optional)
                    </div>
                    <input
                      type="text"
                      value={current[wKey].name}
                      onChange={(e) =>
                        updateField(wKey, { ...current[wKey], name: e.target.value })
                      }
                      placeholder="Full Name (leave blank for handwritten)"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={current[wKey].nic}
                        onChange={(e) =>
                          updateField(wKey, { ...current[wKey], nic: e.target.value })
                        }
                        placeholder="NIC Number"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                      />
                      <input
                        type="date"
                        value={current[wKey].date}
                        onChange={(e) =>
                          updateField(wKey, { ...current[wKey], date: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE 4-PAGE A4 PREVIEW */}
        <div className="xl:col-span-7 flex flex-col items-center">
          <div className="w-full bg-white rounded-t-2xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
            <div className="text-xs font-bold text-[#0f2557]">
              Live Print-Ready Preview — 4 Fixed A4 Portrait Pages
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPreviewScale((s) => Math.max(0.45, Number((s - 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                title="Zoom Out"
              >
                <ZoomOut size={14} />
              </button>
              <span className="text-xs font-mono font-bold text-slate-700 w-12 text-center">
                {Math.round(previewScale * 100)}%
              </span>
              <button
                onClick={() => setPreviewScale((s) => Math.min(1, Number((s + 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                title="Zoom In"
              >
                <ZoomIn size={14} />
              </button>
              <button
                onClick={() => setPreviewScale(0.68)}
                className="ml-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
              >
                Fit
              </button>
            </div>
          </div>

          <div className="w-full bg-slate-300/70 rounded-b-2xl border-x border-b border-slate-200 p-4 md:p-6 overflow-x-auto flex justify-center min-h-[600px]">
            <TeacherAgreementDocument
              agreement={current}
              logoSrc={logoSrc}
              scale={previewScale}
              rootId="teacher-agreement-preview-root"
            />
          </div>
        </div>
      </div>

      {/* Off-screen unscaled 1:1 A4 container used exclusively for crisp PDF generation & printing */}
      <div
        aria-hidden="true"
        className="agreement-export-wrapper"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          width: "794px",
          pointerEvents: "none",
          opacity: 1,
          zIndex: -1,
        }}
      >
        <TeacherAgreementDocument
          agreement={current}
          logoSrc={logoSrc}
          pageRefs={exportPageRefs}
          scale={1}
          rootId="teacher-agreement-print-root"
        />
      </div>

      {/* Email Modal */}
      {showEmailPanel && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0f2557] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#c59b27]">
              <div>
                <h3 className="text-base font-extrabold">Email Appointment &amp; Agreement</h3>
                <p className="text-xs text-slate-200 mt-0.5">
                  Send summary &amp; clauses directly, or attach the downloaded 4-page PDF via your Email App.
                </p>
              </div>
              <button
                onClick={() => setShowEmailPanel(false)}
                className="text-white/80 hover:text-white text-lg font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="p-5 space-y-4">
              {smtpConfigured === false && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>
                    Server SMTP is not configured on this host. Use <strong>Open Email App</strong> or <strong>Copy Text</strong> alongside the downloaded 4-page PDF.
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Recipient Email Address *
                </label>
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="teacher@example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
                Tip: For the full branded 4-page A4 letterhead with blank witness signature boxes, click{" "}
                <strong>Download PDF (4 Pages)</strong> first and attach it to your email when sending.
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={handleSendEmail}
                  disabled={sendingEmail}
                  className="flex-1 px-4 py-2 rounded-lg bg-[#0f2557] hover:bg-[#163374] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Mail size={14} /> {sendingEmail ? "Sending..." : "Send via Server Email"}
                </button>
                <a
                  href={mailtoHref}
                  className="px-3.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <ExternalLink size={14} /> Open Email App
                </a>
                <button
                  onClick={handleCopyText}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <Copy size={14} /> {copiedText ? "Copied!" : "Copy Text"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
