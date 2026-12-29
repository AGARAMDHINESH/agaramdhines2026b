import React from "react";
import type { AgreementClause, TeacherAgreement } from "../lib/db";
import {
  ACADEMY_IDENTITY,
  PAYMENT_MODEL_LABELS,
  buildAgreementPaymentSummary,
  formatReadableDate,
} from "../data/teacherAgreementTemplates";

interface TeacherAgreementDocumentProps {
  agreement: TeacherAgreement;
  logoSrc?: string;
  pageRefs?: React.MutableRefObject<(HTMLDivElement | null)[]>;
  scale?: number;
  rootId?: string;
}

const FONT_SANS = "'Plus Jakarta Sans', 'Noto Sans Tamil', system-ui, sans-serif";
const FONT_SERIF = "'Merriweather', 'Noto Sans Tamil', Georgia, serif";

const displayOrBlank = (val?: string, blank = "________________") => {
  const cleaned = String(val || "").trim();
  return cleaned.length > 0 ? cleaned : blank;
};

export default function TeacherAgreementDocument({
  agreement,
  logoSrc = "/logo.png",
  pageRefs,
  scale = 1,
  rootId = "teacher-agreement-print-root",
}: TeacherAgreementDocumentProps) {
  const lang = agreement.language;
  const showEn = lang === "en" || lang === "bilingual";
  const showTa = lang === "ta" || lang === "bilingual";
  const isBilingual = lang === "bilingual";

  const setPageRef = (index: number) => (el: HTMLDivElement | null) => {
    if (pageRefs) {
      pageRefs.current[index] = el;
    }
  };

  const clauseGroup1 = agreement.clauses.slice(0, 6);
  const clauseGroup2 = agreement.clauses.slice(6, 12);

  const pageShellStyle: React.CSSProperties = {
    width: "794px",
    height: "1123px",
    fontFamily: FONT_SANS,
    backgroundColor: "#ffffff",
    color: "#1e293b",
    position: "relative",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    boxSizing: "border-box",
  };

  const renderRunningHeader = (sectionTagEn: string, sectionTagTa: string) => (
    <div style={{ flexShrink: 0 }}>
      <div
        style={{
          height: "6px",
          background: "linear-gradient(90deg, #0f2557 0%, #1d4ed8 65%, #c59b27 100%)",
        }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 44px 10px 44px",
          borderBottom: "1px solid #cbd5e1",
          backgroundColor: "#f8fafc",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <img
            src={logoSrc}
            alt="Academy Logo"
            crossOrigin="anonymous"
            style={{
              width: "38px",
              height: "38px",
              objectFit: "contain",
              borderRadius: "6px",
              border: "1px solid #e2e8f0",
              backgroundColor: "#ffffff",
              padding: "2px",
            }}
          />
          <div>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: "13px",
                fontWeight: 700,
                color: "#0f2557",
                letterSpacing: "0.04em",
              }}
            >
              {ACADEMY_IDENTITY.name}
            </div>
            <div style={{ fontSize: "9.5px", color: "#475569", marginTop: "1px" }}>
              {showEn ? sectionTagEn : ""}
              {isBilingual ? " • " : ""}
              {showTa ? sectionTagTa : ""}
            </div>
          </div>
        </div>
        <div style={{ textAlign: "right", fontSize: "9.5px", color: "#334155", lineHeight: 1.45 }}>
          <div>
            <span style={{ color: "#64748b" }}>Ref: </span>
            <strong style={{ color: "#0f2557", fontFamily: "monospace", fontSize: "10px" }}>
              {agreement.referenceNumber || "ADOA/AGR/DRAFT"}
            </strong>
          </div>
          <div>
            <span style={{ color: "#64748b" }}>Date: </span>
            <span>{formatReadableDate(agreement.issueDate)}</span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderFooter = (pageNum: number) => (
    <div style={{ flexShrink: 0, marginTop: "auto" }}>
      <div
        style={{
          height: "2px",
          background: "linear-gradient(90deg, #0f2557 0%, #c59b27 50%, #0f2557 100%)",
          margin: "0 44px",
        }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 44px 16px 44px",
          fontSize: "9.5px",
          color: "#475569",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <span>
            <strong style={{ color: "#0f2557" }}>Email:</strong> {ACADEMY_IDENTITY.email}
          </span>
          <span style={{ color: "#c59b27" }}>|</span>
          <span>
            <strong style={{ color: "#0f2557" }}>Web:</strong> {ACADEMY_IDENTITY.website}
          </span>
        </div>
        <div style={{ fontWeight: 700, color: "#0f2557", letterSpacing: "0.02em" }}>
          Page {pageNum} of 4
        </div>
      </div>
    </div>
  );

  const renderClauseBlock = (clause: AgreementClause) => {
    const isPaymentClause = clause.number === "05";
    return (
      <div
        key={clause.id}
        style={{
          border: "1px solid #e2e8f0",
          borderLeft: "4px solid #0f2557",
          borderRadius: "4px",
          padding: isBilingual ? "8px 13px" : "12px 15px",
          backgroundColor: "#ffffff",
          marginBottom: isBilingual ? "8.5px" : "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: "8px",
            marginBottom: isBilingual ? "4px" : "6px",
            borderBottom: "1px solid #f1f5f9",
            paddingBottom: "3px",
          }}
        >
          <div style={{ fontSize: isBilingual ? "10.5px" : "12px", fontWeight: 800, color: "#0f2557" }}>
            <span
              style={{
                display: "inline-block",
                backgroundColor: "#0f2557",
                color: "#f8fafc",
                fontSize: "9px",
                fontWeight: 800,
                padding: "1px 6px",
                borderRadius: "3px",
                marginRight: "7px",
                letterSpacing: "0.04em",
              }}
            >
              CLAUSE {clause.number}
            </span>
            {showEn ? clause.titleEn : clause.titleTa}
          </div>
          {isBilingual && (
            <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#1d4ed8", textAlign: "right" }}>
              {clause.titleTa}
            </div>
          )}
        </div>

        {showEn && (
          <p
            style={{
              fontSize: isBilingual ? "9.25px" : "10.75px",
              lineHeight: isBilingual ? 1.42 : 1.58,
              color: "#1e293b",
              margin: 0,
              textAlign: "justify",
            }}
          >
            {clause.bodyEn}
          </p>
        )}

        {showTa && (
          <p
            style={{
              fontSize: isBilingual ? "8.7px" : "10.1px",
              lineHeight: isBilingual ? 1.44 : 1.62,
              color: "#334155",
              margin: isBilingual ? "4px 0 0 0" : 0,
              paddingTop: isBilingual ? "3.5px" : 0,
              borderTop: isBilingual ? "1px dashed #e2e8f0" : "none",
              textAlign: "justify",
            }}
          >
            {clause.bodyTa}
          </p>
        )}

        {isPaymentClause && (
          <div
            style={{
              marginTop: "6px",
              padding: "5px 10px",
              backgroundColor: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: "4px",
              fontSize: "8.8px",
              color: "#0f2557",
              display: "flex",
              justifyContent: "space-between",
              gap: "10px",
            }}
          >
            <span>
              <strong>Selected Model:</strong> {buildAgreementPaymentSummary(agreement, lang)}
            </span>
            <span style={{ whiteSpace: "nowrap" }}>
              <strong>Pay Date:</strong> {displayOrBlank(agreement.monthlyPaymentDate, "________")}
            </span>
          </div>
        )}
      </div>
    );
  };

  const employeeRows: Array<{ labelEn: string; labelTa: string; value: string }> = [
    { labelEn: "Teacher Full Name", labelTa: "ஆசிரியர் முழுப் பெயர்", value: displayOrBlank(agreement.teacherFullName) },
    { labelEn: "Staff ID", labelTa: "பணியாளர் எண்", value: displayOrBlank(agreement.staffId) },
    { labelEn: "Email Address", labelTa: "மின்னஞ்சல்", value: displayOrBlank(agreement.email) },
    { labelEn: "Mobile Number", labelTa: "தொலைபேசி எண்", value: displayOrBlank(agreement.mobile) },
    { labelEn: "Residential Address", labelTa: "வதிவிட முகவரி", value: displayOrBlank(agreement.residentialAddress) },
    { labelEn: "Designation / Position", labelTa: "பதவி", value: displayOrBlank(agreement.designation) },
    { labelEn: "Subject / Subjects", labelTa: "பாடம் / பாடங்கள்", value: displayOrBlank(agreement.subjects) },
    { labelEn: "Assigned Grades", labelTa: "ஒதுக்கப்பட்ட தரங்கள்", value: displayOrBlank(agreement.assignedGrades) },
    { labelEn: "Date of Joining", labelTa: "பணியில் இணைந்த தேதி", value: formatReadableDate(agreement.dateOfJoining) },
    {
      labelEn: "Agreement Period (2 Years)",
      labelTa: "ஒப்பந்தக் காலம் (2 வருடங்கள்)",
      value: `${formatReadableDate(agreement.agreementStartDate)}  →  ${formatReadableDate(agreement.agreementEndDate)}`,
    },
    {
      labelEn: "Payment Arrangement",
      labelTa: "மாதாந்தக் கொடுப்பனவு முறை",
      value: buildAgreementPaymentSummary(agreement, lang),
    },
    {
      labelEn: "Monthly Payment Date",
      labelTa: "மாதாந்தக் கொடுப்பனவு தேதி",
      value: displayOrBlank(agreement.monthlyPaymentDate, "________________"),
    },
    {
      labelEn: "Working Schedule",
      labelTa: "பணி நேர அட்டவணை",
      value: displayOrBlank(agreement.workingSchedule, "________________"),
    },
  ];

  const scaledWrapperStyle: React.CSSProperties =
    scale < 1
      ? {
          width: `${Math.round(794 * scale)}px`,
          display: "flex",
          flexDirection: "column",
          gap: `${Math.round(24 * scale)}px`,
        }
      : {
          display: "flex",
          flexDirection: "column",
          gap: "24px",
        };

  const pageTransformStyle: React.CSSProperties =
    scale < 1
      ? {
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          marginBottom: `${Math.round(1123 * (scale - 1))}px`,
        }
      : {};

  return (
    <div id={rootId} style={scaledWrapperStyle}>
      {/* ==================== PAGE 1: LETTERHEAD & APPOINTMENT LETTER ==================== */}
      <div
        ref={setPageRef(0)}
        className="a4-agreement-page shadow-xl border border-slate-200"
        style={{ ...pageShellStyle, ...pageTransformStyle }}
      >
        {/* Top Gold + Navy Corporate Letterhead */}
        <div
          style={{
            height: "10px",
            background: "linear-gradient(90deg, #0f2557 0%, #1d4ed8 60%, #c59b27 100%)",
            flexShrink: 0,
          }}
        />
        <div
          style={{
            background: "linear-gradient(135deg, #0f2557 0%, #163374 55%, #1d4ed8 100%)",
            color: "#ffffff",
            padding: "24px 44px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "18px",
            borderBottom: "4px solid #c59b27",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "76px",
                height: "76px",
                borderRadius: "10px",
                backgroundColor: "#ffffff",
                padding: "6px",
                border: "2px solid #c59b27",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <img
                src={logoSrc}
                alt="Agaram Dhines Online Academy Logo"
                crossOrigin="anonymous"
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            </div>
            <div>
              <div
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: "21px",
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  lineHeight: 1.2,
                  color: "#ffffff",
                }}
              >
                {ACADEMY_IDENTITY.name}
              </div>
              {showTa && (
                <div
                  style={{
                    fontSize: "12.5px",
                    fontWeight: 600,
                    color: "#f3d87a",
                    marginTop: "3px",
                  }}
                >
                  {ACADEMY_IDENTITY.nameTa}
                </div>
              )}
              <div style={{ fontSize: "10px", color: "#cbd5e1", marginTop: "5px", letterSpacing: "0.03em" }}>
                {ACADEMY_IDENTITY.email} &nbsp;•&nbsp; {ACADEMY_IDENTITY.website} &nbsp;•&nbsp; {ACADEMY_IDENTITY.country}
              </div>
            </div>
          </div>
          <div
            style={{
              textAlign: "right",
              borderLeft: "1px solid rgba(255,255,255,0.25)",
              paddingLeft: "16px",
              flexShrink: 0,
            }}
          >
            <div style={{ fontSize: "8.5px", textTransform: "uppercase", letterSpacing: "0.14em", color: "#f3d87a" }}>
              Official HR Document
            </div>
            <div style={{ fontSize: "10px", marginTop: "6px", color: "#e2e8f0" }}>
              Ref: <strong style={{ color: "#ffffff", fontFamily: "monospace" }}>{agreement.referenceNumber}</strong>
            </div>
            <div style={{ fontSize: "10px", marginTop: "3px", color: "#e2e8f0" }}>
              Issued: <strong style={{ color: "#ffffff" }}>{formatReadableDate(agreement.issueDate)}</strong>
            </div>
          </div>
        </div>

        {/* Page 1 Body */}
        <div style={{ padding: "24px 44px 14px 44px", flex: 1, display: "flex", flexDirection: "column" }}>
          {/* Subject Title Banner */}
          <div
            style={{
              textAlign: "center",
              padding: "10px 18px",
              backgroundColor: "#f8fafc",
              borderTop: "2px solid #0f2557",
              borderBottom: "2px solid #c59b27",
              marginBottom: "16px",
            }}
          >
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: "15px",
                fontWeight: 700,
                color: "#0f2557",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {lang === "ta"
                ? "அதிகாரப்பூர்வ பணி நியமன உறுதிப்படுத்தல் கடிதம்"
                : "Official Appointment Confirmation Letter"}
            </div>
            {isBilingual && (
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#1d4ed8", marginTop: "3px" }}>
                அதிகாரப்பூர்வ பணி நியமன உறுதிப்படுத்தல் கடிதம் &amp; 2 வருடப் பணி ஒப்பந்தம்
              </div>
            )}
          </div>

          {/* Addressed To */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: "12px",
              fontSize: "10.5px",
            }}
          >
            <div>
              <div style={{ fontSize: "9px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                {lang === "ta" ? "பெறுநர் / ஆசிரியர்" : "To"}
              </div>
              <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f2557", marginTop: "2px" }}>
                {displayOrBlank(agreement.teacherFullName, "________________________")}
              </div>
              <div style={{ color: "#334155", marginTop: "1px" }}>
                {displayOrBlank(agreement.designation, "Teacher")} • Staff ID:{" "}
                <strong style={{ fontFamily: "monospace" }}>{displayOrBlank(agreement.staffId, "________")}</strong>
              </div>
              <div style={{ color: "#475569", fontSize: "9.8px", marginTop: "1px" }}>
                {displayOrBlank(agreement.residentialAddress, "Residential Address: ________________________")}
              </div>
            </div>
            <div
              style={{
                backgroundColor: "#eff6ff",
                border: "1px solid #bfdbfe",
                borderRadius: "6px",
                padding: "6px 12px",
                textAlign: "right",
                fontSize: "9.5px",
                color: "#0f2557",
              }}
            >
              <div style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "8.2px", color: "#1d4ed8" }}>
                Service Commitment
              </div>
              <div style={{ fontWeight: 800, fontSize: "11px", marginTop: "1px" }}>
                2 Years / 24 Months
              </div>
              <div style={{ fontSize: "8.8px", color: "#334155" }}>
                {PAYMENT_MODEL_LABELS[agreement.paymentMethod].en}
              </div>
            </div>
          </div>

          {/* Salutation & Intro */}
          <div style={{ marginBottom: "13px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#0f2557", marginBottom: "5px" }}>
              {lang === "ta"
                ? `மதிப்பிற்குரிய ${agreement.teacherFullName || "ஆசிரியர்"} அவர்களுக்கு,`
                : `Dear ${agreement.teacherFullName || "Teacher"},`}
            </div>
            {showEn && (
              <p
                style={{
                  fontSize: isBilingual ? "9.8px" : "11px",
                  lineHeight: 1.5,
                  color: "#1e293b",
                  margin: 0,
                  textAlign: "justify",
                }}
              >
                {agreement.appointmentIntroEn}
              </p>
            )}
            {showTa && (
              <p
                style={{
                  fontSize: isBilingual ? "9.2px" : "10.5px",
                  lineHeight: 1.54,
                  color: "#334155",
                  margin: isBilingual ? "6px 0 0 0" : 0,
                  textAlign: "justify",
                }}
              >
                {agreement.appointmentIntroTa}
              </p>
            )}
          </div>

          {/* Employee & Terms Summary Table */}
          <div style={{ marginBottom: "12px" }}>
            <div
              style={{
                backgroundColor: "#0f2557",
                color: "#ffffff",
                fontSize: "9.5px",
                fontWeight: 700,
                padding: "5px 12px",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                borderTopLeftRadius: "4px",
                borderTopRightRadius: "4px",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>{lang === "ta" ? "பணியாளர் மற்றும் நியமன விபரங்கள்" : "Appointment & Employment Details"}</span>
              {isBilingual && <span style={{ color: "#f3d87a" }}>பணியாளர் மற்றும் நியமன விபரங்கள்</span>}
            </div>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "9.4px",
                border: "1px solid #cbd5e1",
              }}
            >
              <tbody>
                {employeeRows.map((row, idx) => (
                  <tr
                    key={row.labelEn}
                    style={{
                      backgroundColor: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <td
                      style={{
                        width: "39%",
                        padding: isBilingual ? "5px 10px" : "6.5px 12px",
                        fontWeight: 700,
                        color: "#0f2557",
                        borderRight: "1px solid #e2e8f0",
                        verticalAlign: "top",
                      }}
                    >
                      {showEn && <div>{row.labelEn}</div>}
                      {showTa && (
                        <div
                          style={{
                            fontSize: isBilingual ? "8.2px" : "9.4px",
                            color: isBilingual ? "#1d4ed8" : "#0f2557",
                            fontWeight: isBilingual ? 600 : 700,
                          }}
                        >
                          {row.labelTa}
                        </div>
                      )}
                    </td>
                    <td
                      style={{
                        padding: isBilingual ? "5px 10px" : "6.5px 12px",
                        color: "#0f172a",
                        fontWeight: idx < 2 || idx === 9 ? 700 : 500,
                        verticalAlign: "middle",
                      }}
                    >
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Special Conditions (if entered or blank space) */}
          <div
            style={{
              border: "1px solid #cbd5e1",
              borderLeft: "4px solid #c59b27",
              backgroundColor: "#fffbeb",
              borderRadius: "4px",
              padding: "7px 12px",
              fontSize: "9.2px",
              marginBottom: "16px",
            }}
          >
            <div style={{ fontWeight: 800, color: "#0f2557", marginBottom: "2px", fontSize: "9px", textTransform: "uppercase" }}>
              {lang === "ta" ? "சிறப்பு நிபந்தனைகள்" : "Special Conditions"}
              {isBilingual ? " / சிறப்பு நிபந்தனைகள்" : ""}
            </div>
            <div style={{ color: "#334155", lineHeight: 1.4, whiteSpace: "pre-wrap" }}>
              {agreement.specialConditions.trim()
                ? agreement.specialConditions
                : lang === "ta"
                ? "தனிப்பட்ட சிறப்பு நிபந்தனைகள் ஏதுமில்லை. பக்கம் 2 மற்றும் 3-இல் உள்ள சரத்துகள் 01–12 பொருந்தும்."
                : "No additional special conditions recorded. Standard Service Agreement Clauses 01–12 (Pages 2–3) apply in full."}
            </div>
          </div>

          {/* Director Sign-off Block (Blank handwritten signature area — NO fake signature) */}
          <div
            style={{
              marginTop: "auto",
              paddingTop: "8px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
            }}
          >
            <div style={{ maxWidth: "430px", fontSize: "9.3px", color: "#334155", lineHeight: 1.45 }}>
              {showEn && (
                <div>
                  We warmly welcome you to <strong>{ACADEMY_IDENTITY.name}</strong> and look forward to a meaningful
                  and impactful academic partnership.
                </div>
              )}
              {showTa && (
                <div style={{ marginTop: isBilingual ? "3px" : 0, color: "#475569", fontSize: "8.8px" }}>
                  அகரம் தினேஷ் ஆன்லைன் அகாடமிக்கு உங்களை அன்புடன் வரவேற்கிறோம்.
                </div>
              )}
            </div>
            <div style={{ width: "225px", textAlign: "left" }}>
              <div style={{ fontSize: "9.2px", fontWeight: 700, color: "#475569", marginBottom: "38px" }}>
                For {ACADEMY_IDENTITY.name},
              </div>
              <div style={{ borderTop: "1.5px solid #0f2557", paddingTop: "5px" }}>
                <div style={{ fontSize: "11px", fontWeight: 800, color: "#0f2557" }}>
                  {agreement.directorName || ACADEMY_IDENTITY.director}
                </div>
                <div style={{ fontSize: "9px", color: "#475569" }}>
                  {ACADEMY_IDENTITY.directorTitleEn}
                  {showTa ? ` / ${ACADEMY_IDENTITY.directorTitleTa}` : ""}
                </div>
                <div style={{ fontSize: "8.5px", color: "#64748b", marginTop: "2px" }}>
                  Authorized Signature (கையொப்பம்)
                </div>
              </div>
            </div>
          </div>
        </div>

        {renderFooter(1)}
      </div>

      {/* ==================== PAGE 2: SERVICE AGREEMENT CLAUSES 01–06 ==================== */}
      <div
        ref={setPageRef(1)}
        className="a4-agreement-page shadow-xl border border-slate-200"
        style={{ ...pageShellStyle, ...pageTransformStyle }}
      >
        {renderRunningHeader("Two-Year Service Agreement — Part I", "2 வருடப் பணி ஒப்பந்தம் — பகுதி I")}

        <div style={{ padding: "18px 44px 10px 44px", flex: 1, display: "flex", flexDirection: "column" }}>
          <div
            style={{
              backgroundColor: "#0f2557",
              color: "#ffffff",
              padding: "8px 14px",
              borderRadius: "4px",
              borderBottom: "3px solid #c59b27",
              marginBottom: "12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ fontFamily: FONT_SERIF, fontSize: "12.5px", fontWeight: 700, letterSpacing: "0.04em" }}>
              {lang === "ta"
                ? "இரண்டு வருடப் பணி ஒப்பந்த விதிமுறைகள் (சரத்துகள் 01 – 06)"
                : "TWO-YEAR SERVICE AGREEMENT (CLAUSES 01 – 06)"}
            </div>
            {isBilingual && (
              <div style={{ fontSize: "9.5px", color: "#f3d87a", fontWeight: 700 }}>
                சரத்துகள் 01 – 06
              </div>
            )}
          </div>

          <div style={{ fontSize: "9px", color: "#475569", marginBottom: "10px", lineHeight: 1.4 }}>
            {showEn && (
              <span>
                Between <strong>{ACADEMY_IDENTITY.name}</strong> (&ldquo;the Academy&rdquo;) and{" "}
                <strong>{displayOrBlank(agreement.teacherFullName, "________________")}</strong> (Staff ID:{" "}
                <strong style={{ fontFamily: "monospace" }}>{displayOrBlank(agreement.staffId, "________")}</strong>)
                (&ldquo;the Teacher&rdquo;), effective from{" "}
                <strong>{formatReadableDate(agreement.agreementStartDate)}</strong> to{" "}
                <strong>{formatReadableDate(agreement.agreementEndDate)}</strong>.
              </span>
            )}
            {lang === "ta" && (
              <span>
                <strong>{ACADEMY_IDENTITY.nameTa}</strong> (&ldquo;அகாடமி&rdquo;) மற்றும்{" "}
                <strong>{displayOrBlank(agreement.teacherFullName, "________________")}</strong> (பணியாளர் எண்:{" "}
                {displayOrBlank(agreement.staffId, "________")}) (&ldquo;ஆசிரியர்&rdquo;) ஆகியோருக்கு இடையிலான
                ஒப்பந்தம் ({formatReadableDate(agreement.agreementStartDate)} முதல்{" "}
                {formatReadableDate(agreement.agreementEndDate)} வரை).
              </span>
            )}
          </div>

          <div>{clauseGroup1.map(renderClauseBlock)}</div>
        </div>

        {renderFooter(2)}
      </div>

      {/* ==================== PAGE 3: SERVICE AGREEMENT CLAUSES 07–12 ==================== */}
      <div
        ref={setPageRef(2)}
        className="a4-agreement-page shadow-xl border border-slate-200"
        style={{ ...pageShellStyle, ...pageTransformStyle }}
      >
        {renderRunningHeader("Two-Year Service Agreement — Part II", "2 வருடப் பணி ஒப்பந்தம் — பகுதி II")}

        <div style={{ padding: "18px 44px 10px 44px", flex: 1, display: "flex", flexDirection: "column" }}>
          <div
            style={{
              backgroundColor: "#0f2557",
              color: "#ffffff",
              padding: "8px 14px",
              borderRadius: "4px",
              borderBottom: "3px solid #c59b27",
              marginBottom: "12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ fontFamily: FONT_SERIF, fontSize: "12.5px", fontWeight: 700, letterSpacing: "0.04em" }}>
              {lang === "ta"
                ? "இரண்டு வருடப் பணி ஒப்பந்த விதிமுறைகள் (சரத்துகள் 07 – 12)"
                : "TWO-YEAR SERVICE AGREEMENT (CLAUSES 07 – 12)"}
            </div>
            {isBilingual && (
              <div style={{ fontSize: "9.5px", color: "#f3d87a", fontWeight: 700 }}>
                சரத்துகள் 07 – 12
              </div>
            )}
          </div>

          <div>{clauseGroup2.map(renderClauseBlock)}</div>

          {/* Sri Lankan Employment Law Review Notice */}
          <div
            style={{
              marginTop: "auto",
              marginBottom: "6px",
              padding: "10px 14px",
              backgroundColor: "#f8fafc",
              border: "1px solid #cbd5e1",
              borderLeft: "4px solid #1d4ed8",
              borderRadius: "4px",
              fontSize: "8.8px",
              color: "#334155",
              lineHeight: 1.45,
            }}
          >
            <div style={{ fontWeight: 800, color: "#0f2557", marginBottom: "2px" }}>
              Legal Review Notice{isBilingual ? " / சட்ட ஆலோசனைக் குறிப்பு" : ""}
            </div>
            {showEn && (
              <div>
                This document is prepared as an editable administrative draft tailored to online education engagements
                in Sri Lanka and is suitable for final review by a qualified Sri Lankan employment lawyer prior to
                formal execution. Please ensure all blank figures and dates are verified before signing Page 4.
              </div>
            )}
            {showTa && (
              <div style={{ marginTop: isBilingual ? "3px" : 0, color: "#475569" }}>
                இவ்வாவணம் இலங்கையின் ஆன்லைன் கல்வி நிறுவன நடைமுறைகளுக்கு ஏற்ப உருவாக்கப்பட்ட திருத்தத்தக்க வரைவு
                ஒப்பந்தமாகும். அதிகாரப்பூர்வமாகக் கையொப்பமிடுவதற்கு முன்னர் இலங்கைத் தொழில் சட்ட வல்லுநரின் இறுதிப்
                பரிசீலனைக்கு உட்படுத்துவது பரிந்துரைக்கப்படுகிறது.
              </div>
            )}
          </div>
        </div>

        {renderFooter(3)}
      </div>

      {/* ==================== PAGE 4: EXECUTION, ACCEPTANCE & WITNESSES ==================== */}
      <div
        ref={setPageRef(3)}
        className="a4-agreement-page shadow-xl border border-slate-200"
        style={{ ...pageShellStyle, ...pageTransformStyle }}
      >
        {renderRunningHeader("Acceptance, Execution & Witness Signatures", "ஒப்பந்த ஏற்பு மற்றும் சாட்சிக் கையொப்பங்கள்")}

        <div style={{ padding: "24px 44px 12px 44px", flex: 1, display: "flex", flexDirection: "column" }}>
          {/* Execution Title */}
          <div
            style={{
              textAlign: "center",
              padding: "11px 18px",
              backgroundColor: "#0f2557",
              color: "#ffffff",
              borderBottom: "4px solid #c59b27",
              borderRadius: "4px",
              marginBottom: "18px",
            }}
          >
            <div style={{ fontFamily: FONT_SERIF, fontSize: "14px", fontWeight: 700, letterSpacing: "0.06em" }}>
              {lang === "ta"
                ? "ஒப்பந்த ஏற்பு மற்றும் கையொப்பப் பக்கம்"
                : "ACCEPTANCE, EXECUTION & WITNESS SIGNATURES"}
            </div>
            {isBilingual && (
              <div style={{ fontSize: "10.5px", color: "#f3d87a", marginTop: "3px", fontWeight: 600 }}>
                ஒப்பந்த ஏற்பு, அதிகாரப்பூர்வ கையொப்பங்கள் மற்றும் சாட்சி விபரங்கள்
              </div>
            )}
          </div>

          {/* Declaration Box */}
          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #cbd5e1",
              borderLeft: "4px solid #c59b27",
              borderRadius: "6px",
              padding: "14px 18px",
              marginBottom: "22px",
            }}
          >
            <div style={{ fontSize: "10px", fontWeight: 800, color: "#0f2557", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "5px" }}>
              Declaration of Voluntary Acceptance{isBilingual ? " / மனமுவந்த ஏற்பு உறுதிமொழி" : ""}
            </div>
            {showEn && (
              <p style={{ fontSize: "10px", lineHeight: 1.55, color: "#1e293b", margin: 0, textAlign: "justify" }}>
                IN WITNESS WHEREOF, both parties confirm that they have carefully read, understood, and voluntarily
                agreed to all terms, responsibilities, confidentiality obligations, payment arrangements, and clauses
                (01 to 12) contained in this Appointment Letter and Two-Year Service Agreement (Ref:{" "}
                <strong style={{ fontFamily: "monospace" }}>{agreement.referenceNumber}</strong>).
              </p>
            )}
            {showTa && (
              <p
                style={{
                  fontSize: "9.4px",
                  lineHeight: 1.6,
                  color: "#334155",
                  margin: isBilingual ? "7px 0 0 0" : 0,
                  textAlign: "justify",
                }}
              >
                இப்பணி நியமனக் கடிதம் மற்றும் 2 வருடப் பணி ஒப்பந்தத்தில் (ஆவண எண்:{" "}
                <strong>{agreement.referenceNumber}</strong>) உள்ள சரத்துகள் 01 முதல் 12 வரையான அனைத்து
                விதிமுறைகளையும், பொறுப்புகளையும், கொடுப்பனவு முறைகளையும் இரு தரப்பினரும் முழுமையாகப் படித்துப்
                புரிந்துகொண்டு மனமுவந்து ஏற்றுக்கொள்கிறார்கள் என்பதைக் கீழ்க்காணும் கையொப்பங்கள் மூலம்
                உறுதிப்படுத்துகிறார்கள்.
              </p>
            )}
          </div>

          {/* Side-by-Side Signature Blocks: Academy vs Teacher */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "22px", marginBottom: "24px" }}>
            {/* Left: FOR THE ACADEMY */}
            <div
              style={{
                border: "1.5px solid #0f2557",
                borderRadius: "6px",
                padding: "16px 18px",
                backgroundColor: "#ffffff",
                display: "flex",
                flexDirection: "column",
                minHeight: "335px",
              }}
            >
              <div
                style={{
                  fontSize: "10.5px",
                  fontWeight: 800,
                  color: "#0f2557",
                  borderBottom: "2px solid #c59b27",
                  paddingBottom: "5px",
                  marginBottom: "12px",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                For the Academy{showTa ? " / அகாடமி சார்பாக" : ""}
              </div>

              <div style={{ fontSize: "10px", color: "#334155", lineHeight: 1.6, marginBottom: "12px" }}>
                <div style={{ fontWeight: 800, color: "#0f2557" }}>{ACADEMY_IDENTITY.name}</div>
                <div>
                  <strong>Authorized Signatory:</strong> {agreement.directorName || ACADEMY_IDENTITY.director}
                </div>
                <div>
                  <strong>Title:</strong> {ACADEMY_IDENTITY.directorTitleEn}
                  {showTa ? ` / ${ACADEMY_IDENTITY.directorTitleTa}` : ""}
                </div>
              </div>

              {/* Handwritten Signature Blank Space */}
              <div style={{ marginTop: "24px", marginBottom: "16px" }}>
                <div style={{ height: "54px" }} />
                <div style={{ borderTop: "1.2px solid #0f2557", paddingTop: "4px", fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
                  Signature{showTa ? " / கையொப்பம்" : ""}
                </div>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <div style={{ fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
                  Date{showTa ? " / தேதி" : ""}: &nbsp;____________________________
                </div>
              </div>

              {/* Blank Official Seal Box — NEVER fake seal */}
              <div
                style={{
                  marginTop: "auto",
                  border: "1.5px dashed #94a3b8",
                  borderRadius: "6px",
                  height: "88px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#f8fafc",
                  color: "#64748b",
                  fontSize: "8.8px",
                  textAlign: "center",
                  padding: "6px",
                }}
              >
                <div style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Official Seal / Stamp
                </div>
                {showTa && <div style={{ fontSize: "8.2px", marginTop: "2px" }}>அதிகாரப்பூர்வ முத்திரை</div>}
              </div>
            </div>

            {/* Right: TEACHER ACCEPTANCE */}
            <div
              style={{
                border: "1.5px solid #1d4ed8",
                borderRadius: "6px",
                padding: "16px 18px",
                backgroundColor: "#ffffff",
                display: "flex",
                flexDirection: "column",
                minHeight: "335px",
              }}
            >
              <div
                style={{
                  fontSize: "10.5px",
                  fontWeight: 800,
                  color: "#1d4ed8",
                  borderBottom: "2px solid #c59b27",
                  paddingBottom: "5px",
                  marginBottom: "12px",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                Teacher Acceptance{showTa ? " / ஆசிரியர் ஏற்பு" : ""}
              </div>

              <div style={{ fontSize: "10px", color: "#334155", lineHeight: 1.6, marginBottom: "12px" }}>
                <div>
                  <strong>Name:</strong>{" "}
                  <span style={{ color: "#0f2557", fontWeight: 700 }}>
                    {displayOrBlank(agreement.teacherFullName, "______________________")}
                  </span>
                </div>
                <div>
                  <strong>Staff ID:</strong>{" "}
                  <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#0f2557" }}>
                    {displayOrBlank(agreement.staffId, "__________________")}
                  </span>
                </div>
                <div>
                  <strong>Designation:</strong> {displayOrBlank(agreement.designation, "Teacher")}
                </div>
              </div>

              {/* Handwritten Signature Blank Space */}
              <div style={{ marginTop: "24px", marginBottom: "16px" }}>
                <div style={{ height: "54px" }} />
                <div style={{ borderTop: "1.2px solid #1d4ed8", paddingTop: "4px", fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
                  Teacher Signature{showTa ? " / ஆசிரியர் கையொப்பம்" : ""}
                </div>
              </div>

              <div style={{ marginBottom: "16px", fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
                Date{showTa ? " / தேதி" : ""}: &nbsp;____________________________
              </div>

              <div
                style={{
                  marginTop: "auto",
                  border: "1px solid #cbd5e1",
                  borderRadius: "6px",
                  padding: "14px 12px",
                  backgroundColor: "#f8fafc",
                  fontSize: "9.2px",
                  color: "#334155",
                  lineHeight: 1.9,
                }}
              >
                <div>
                  <strong>NIC / ID No.:</strong> _______________________
                </div>
                <div>
                  <strong>Contact No.:</strong> {displayOrBlank(agreement.mobile, "_______________________")}
                </div>
              </div>
            </div>
          </div>

          {/* Witnesses Section */}
          <div style={{ marginBottom: "12px" }}>
            <div
              style={{
                backgroundColor: "#0f2557",
                color: "#ffffff",
                padding: "6px 14px",
                borderRadius: "4px",
                fontSize: "10px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "12px",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>Witnesses{isBilingual ? " / சாட்சிகள்" : ""}</span>
              <span style={{ color: "#f3d87a", fontSize: "9px" }}>Two Independent Witnesses</span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "22px" }}>
              {[
                { labelEn: "Witness 01", labelTa: "சாட்சி 01", data: agreement.witness1 },
                { labelEn: "Witness 02", labelTa: "சாட்சி 02", data: agreement.witness2 },
              ].map((w) => (
                <div
                  key={w.labelEn}
                  style={{
                    border: "1px solid #cbd5e1",
                    borderTop: "3px solid #c59b27",
                    borderRadius: "6px",
                    padding: "14px 16px",
                    backgroundColor: "#f8fafc",
                    fontSize: "9.5px",
                    color: "#334155",
                  }}
                >
                  <div style={{ fontWeight: 800, color: "#0f2557", marginBottom: "10px", fontSize: "10px" }}>
                    {w.labelEn}
                    {showTa ? ` / ${w.labelTa}` : ""}
                  </div>
                  <div style={{ marginBottom: "11px" }}>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Full Name:</span>{" "}
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {displayOrBlank(w.data?.name, "_________________________")}
                    </span>
                  </div>
                  <div style={{ marginBottom: "11px" }}>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>NIC Number:</span>{" "}
                    <span style={{ fontFamily: "monospace", fontWeight: 600, color: "#0f172a" }}>
                      {displayOrBlank(w.data?.nic, "________________________")}
                    </span>
                  </div>
                  <div style={{ marginTop: "28px", marginBottom: "10px" }}>
                    <div style={{ borderTop: "1px solid #475569", paddingTop: "3px", fontSize: "8.8px", color: "#475569" }}>
                      Signature{showTa ? " / கையொப்பம்" : ""}
                    </div>
                  </div>
                  <div>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Date{showTa ? " / தேதி" : ""}:</span>{" "}
                    {displayOrBlank(w.data?.date ? formatReadableDate(w.data.date) : "", "________________________")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: "auto",
              textAlign: "center",
              fontSize: "8.5px",
              color: "#64748b",
              paddingBottom: "4px",
            }}
          >
            Original retained by {ACADEMY_IDENTITY.name} • Copy issued to Teacher • Ref: {agreement.referenceNumber}
          </div>
        </div>

        {renderFooter(4)}
      </div>
    </div>
  );
}
