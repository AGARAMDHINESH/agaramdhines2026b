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

const FONT_SANS = "'Plus Jakarta Sans', 'Noto Sans Tamil', 'Segoe UI', system-ui, sans-serif";
const FONT_SERIF = "'Merriweather', 'Noto Sans Tamil', Georgia, serif";

const displayOrBlank = (val?: string, blank = "____________________") => {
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

  const imgCrossOrigin =
    logoSrc.startsWith("data:") || logoSrc.startsWith("/") ? undefined : "anonymous";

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

  const renderWatermark = () => (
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
        style={{
          width: "360px",
          height: "360px",
          objectFit: "contain",
          opacity: 0.04,
          filter: "grayscale(20%)",
        }}
      />
    </div>
  );

  const renderTopAccentBars = (thick = false) => (
    <div style={{ flexShrink: 0, position: "relative", zIndex: 2 }}>
      <div
        style={{
          height: thick ? "8px" : "6px",
          background: "linear-gradient(90deg, #0b1f4d 0%, #1d4ed8 62%, #0b1f4d 100%)",
        }}
      />
      <div style={{ height: "2px", backgroundColor: "#ffffff" }} />
      <div
        style={{
          height: thick ? "3.5px" : "2.5px",
          background: "linear-gradient(90deg, #c59b27 0%, #f0d270 50%, #c59b27 100%)",
        }}
      />
    </div>
  );

  const renderRunningHeader = (sectionTagEn: string, sectionTagTa: string) => (
    <div style={{ flexShrink: 0, position: "relative", zIndex: 2 }}>
      {renderTopAccentBars(false)}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "13px 44px 10px 44px",
          borderBottom: "1.5px solid #cbd5e1",
          backgroundColor: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              padding: "2px",
              border: "2px solid #c59b27",
              backgroundColor: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              flexShrink: 0,
            }}
          >
            <img
              src={logoSrc}
              alt="Academy Logo"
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
                fontSize: "13px",
                fontWeight: 700,
                color: "#0b1f4d",
                letterSpacing: "0.04em",
              }}
            >
              {ACADEMY_IDENTITY.name}
            </div>
            <div style={{ fontSize: "9.2px", color: "#475569", marginTop: "1px", fontWeight: 500 }}>
              {showEn ? sectionTagEn : ""}
              {isBilingual ? "  •  " : ""}
              {showTa ? sectionTagTa : ""}
            </div>
          </div>
        </div>
        <div
          style={{
            textAlign: "right",
            fontSize: "9.2px",
            color: "#334155",
            lineHeight: 1.45,
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRight: "3px solid #c59b27",
            borderRadius: "4px",
            padding: "5px 10px",
          }}
        >
          <div>
            <span style={{ color: "#64748b", fontWeight: 600 }}>Ref: </span>
            <strong style={{ color: "#0b1f4d", fontFamily: "monospace", fontSize: "9.5px" }}>
              {agreement.referenceNumber || "ADOA/AGR/DRAFT"}
            </strong>
          </div>
          <div>
            <span style={{ color: "#64748b", fontWeight: 600 }}>Date: </span>
            <span>{formatReadableDate(agreement.issueDate)}</span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderFooter = (pageNum: number) => (
    <div style={{ flexShrink: 0, marginTop: "auto", position: "relative", zIndex: 2 }}>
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
          padding: "9px 44px 15px 44px",
          fontSize: "9.2px",
          color: "#475569",
          backgroundColor: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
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
            padding: "2px 9px",
            fontSize: "8.8px",
            letterSpacing: "0.03em",
          }}
        >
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
          border: "1px solid #dbe3ef",
          borderLeft: "4px solid #0b1f4d",
          borderRadius: "6px",
          padding: isBilingual ? "8.5px 14px" : "13px 16px",
          backgroundColor: "rgba(255,255,255,0.94)",
          marginBottom: isBilingual ? "9px" : "13px",
          boxShadow: "0 1px 2px rgba(15, 37, 87, 0.04)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            marginBottom: isBilingual ? "4.5px" : "6.5px",
            borderBottom: "1px solid #e2e8f0",
            paddingBottom: "3.5px",
          }}
        >
          <div style={{ fontSize: isBilingual ? "10.3px" : "11.8px", fontWeight: 800, color: "#0b1f4d" }}>
            <span
              style={{
                display: "inline-block",
                backgroundColor: "#0b1f4d",
                color: "#f8e396",
                fontSize: "8.5px",
                fontWeight: 800,
                padding: "1.5px 7px",
                borderRadius: "3px",
                marginRight: "8px",
                letterSpacing: "0.05em",
                border: "1px solid #c59b27",
              }}
            >
              CLAUSE {clause.number}
            </span>
            {showEn ? clause.titleEn : clause.titleTa}
          </div>
          {isBilingual && (
            <div style={{ fontSize: "9.2px", fontWeight: 700, color: "#1d4ed8", textAlign: "right" }}>
              {clause.titleTa}
            </div>
          )}
        </div>

        {showEn && (
          <p
            style={{
              fontSize: isBilingual ? "9.2px" : "10.8px",
              lineHeight: isBilingual ? 1.44 : 1.6,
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
              fontSize: isBilingual ? "8.65px" : "10.2px",
              lineHeight: isBilingual ? 1.46 : 1.64,
              color: "#334155",
              margin: isBilingual ? "4px 0 0 0" : 0,
              paddingTop: isBilingual ? "3.5px" : 0,
              borderTop: isBilingual ? "1px dashed #cbd5e1" : "none",
              textAlign: "justify",
            }}
          >
            {clause.bodyTa}
          </p>
        )}

        {isPaymentClause && (
          <div
            style={{
              marginTop: "6.5px",
              padding: "5.5px 10px",
              backgroundColor: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderLeft: "3px solid #c59b27",
              borderRadius: "4px",
              fontSize: "8.7px",
              color: "#0b1f4d",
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
    { labelEn: "Email Address", labelTa: "மின்னஞ்சல் முகவரி", value: displayOrBlank(agreement.email) },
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
      {/* ==================== PAGE 1: EXECUTIVE LETTERHEAD & APPOINTMENT LETTER ==================== */}
      <div
        ref={setPageRef(0)}
        className="a4-agreement-page shadow-xl border border-slate-200"
        style={{ ...pageShellStyle, ...pageTransformStyle }}
      >
        {renderWatermark()}
        {renderTopAccentBars(true)}

        {/* Executive White Corporate Letterhead */}
        <div
          style={{
            padding: "20px 44px 16px 44px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "18px",
            position: "relative",
            zIndex: 2,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "86px",
                height: "86px",
                borderRadius: "50%",
                backgroundColor: "#ffffff",
                padding: "3px",
                border: "2.5px solid #c59b27",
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
                  fontSize: "20.5px",
                  fontWeight: 700,
                  letterSpacing: "0.03em",
                  lineHeight: 1.18,
                  color: "#0b1f4d",
                }}
              >
                {ACADEMY_IDENTITY.name}
              </div>
              <div
                style={{
                  fontSize: "12.5px",
                  fontWeight: 700,
                  color: "#1d4ed8",
                  marginTop: "3px",
                }}
              >
                {ACADEMY_IDENTITY.nameTa}
              </div>
              <div
                style={{
                  fontSize: "9.4px",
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

          {/* Right Document Control Box */}
          <div
            style={{
              textAlign: "right",
              backgroundColor: "#f8fafc",
              border: "1px solid #cbd5e1",
              borderTop: "3px solid #0b1f4d",
              borderRadius: "6px",
              padding: "9px 14px",
              minWidth: "185px",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                fontSize: "8px",
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                color: "#9a7412",
                fontWeight: 800,
              }}
            >
              Official HR Document
            </div>
            <div style={{ fontSize: "9.5px", marginTop: "5px", color: "#475569" }}>
              Ref No.:
              <div style={{ color: "#0b1f4d", fontFamily: "monospace", fontWeight: 800, fontSize: "10px" }}>
                {agreement.referenceNumber}
              </div>
            </div>
            <div style={{ fontSize: "9.5px", marginTop: "4px", color: "#475569" }}>
              Date of Issue:{" "}
              <strong style={{ color: "#0b1f4d" }}>{formatReadableDate(agreement.issueDate)}</strong>
            </div>
          </div>
        </div>

        {/* Double Gold & Navy Divider */}
        <div style={{ padding: "0 44px", position: "relative", zIndex: 2 }}>
          <div style={{ height: "2px", backgroundColor: "#0b1f4d" }} />
          <div style={{ height: "2px" }} />
          <div style={{ height: "1px", backgroundColor: "#c59b27" }} />
        </div>

        {/* Page 1 Body */}
        <div
          style={{
            padding: "18px 44px 12px 44px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            position: "relative",
            zIndex: 2,
          }}
        >
          {/* Subject Title Banner */}
          <div
            style={{
              textAlign: "center",
              padding: "10px 18px",
              background: "linear-gradient(135deg, #0b1f4d 0%, #163374 100%)",
              color: "#ffffff",
              borderRadius: "6px",
              borderBottom: "3px solid #c59b27",
              marginBottom: "14px",
            }}
          >
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: "14px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {lang === "ta"
                ? "அதிகாரப்பூர்வ பணி நியமன உறுதிப்படுத்தல் கடிதம்"
                : "Official Appointment Confirmation Letter"}
            </div>
            {isBilingual && (
              <div style={{ fontSize: "10.5px", fontWeight: 600, color: "#f8e396", marginTop: "2.5px" }}>
                அதிகாரப்பூர்வ பணி நியமன உறுதிப்படுத்தல் கடிதம் &amp; 2 வருடப் பணி ஒப்பந்தம்
              </div>
            )}
          </div>

          {/* Addressed To + Term Badge */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "stretch",
              gap: "16px",
              marginBottom: "12px",
            }}
          >
            <div
              style={{
                flex: 1,
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderLeft: "3.5px solid #c59b27",
                borderRadius: "5px",
                padding: "9px 14px",
                fontSize: "10px",
              }}
            >
              <div
                style={{
                  fontSize: "8.2px",
                  fontWeight: 800,
                  color: "#64748b",
                  textTransform: "uppercase",
                  letterSpacing: "0.09em",
                }}
              >
                {lang === "ta" ? "பெறுநர் / ஆசிரியர்" : "Addressed To"}
              </div>
              <div style={{ fontSize: "13px", fontWeight: 800, color: "#0b1f4d", marginTop: "2px" }}>
                {displayOrBlank(agreement.teacherFullName, "________________________")}
              </div>
              <div style={{ color: "#334155", marginTop: "1px", fontWeight: 600 }}>
                {displayOrBlank(agreement.designation, "Teacher")} &nbsp;•&nbsp; Staff ID:{" "}
                <strong style={{ fontFamily: "monospace", color: "#1d4ed8" }}>
                  {displayOrBlank(agreement.staffId, "________")}
                </strong>
              </div>
              <div style={{ color: "#475569", fontSize: "9.2px", marginTop: "2px" }}>
                {displayOrBlank(agreement.residentialAddress, "Residential Address: ________________________")}
              </div>
            </div>

            <div
              style={{
                backgroundColor: "#eff6ff",
                border: "1px solid #bfdbfe",
                borderTop: "3px solid #1d4ed8",
                borderRadius: "5px",
                padding: "9px 14px",
                textAlign: "right",
                fontSize: "9.2px",
                color: "#0b1f4d",
                minWidth: "180px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <div style={{ fontWeight: 800, textTransform: "uppercase", fontSize: "8px", color: "#1d4ed8", letterSpacing: "0.06em" }}>
                Service Commitment
              </div>
              <div style={{ fontWeight: 800, fontSize: "12.5px", marginTop: "2px", color: "#0b1f4d" }}>
                2 Years / 24 Months
              </div>
              <div style={{ fontSize: "8.8px", color: "#334155", marginTop: "2px", fontWeight: 600 }}>
                {PAYMENT_MODEL_LABELS[agreement.paymentMethod].en}
              </div>
            </div>
          </div>

          {/* Salutation & Intro */}
          <div style={{ marginBottom: "11px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 800, color: "#0b1f4d", marginBottom: "4px" }}>
              {lang === "ta"
                ? `மதிப்பிற்குரிய ${agreement.teacherFullName || "ஆசிரியர்"} அவர்களுக்கு,`
                : `Dear ${agreement.teacherFullName || "Teacher"},`}
            </div>
            {showEn && (
              <p
                style={{
                  fontSize: isBilingual ? "9.5px" : "10.8px",
                  lineHeight: 1.48,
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
                  fontSize: isBilingual ? "8.9px" : "10.3px",
                  lineHeight: 1.52,
                  color: "#334155",
                  margin: isBilingual ? "5px 0 0 0" : 0,
                  textAlign: "justify",
                }}
              >
                {agreement.appointmentIntroTa}
              </p>
            )}
          </div>

          {/* Employee & Terms Summary Table */}
          <div style={{ marginBottom: "11px", borderRadius: "6px", overflow: "hidden", border: "1px solid #cbd5e1" }}>
            <div
              style={{
                backgroundColor: "#0b1f4d",
                color: "#ffffff",
                fontSize: "9.2px",
                fontWeight: 700,
                padding: "5.5px 12px",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                display: "flex",
                justifyContent: "space-between",
                borderBottom: "2px solid #c59b27",
              }}
            >
              <span>{lang === "ta" ? "பணியாளர் மற்றும் நியமன விபரங்கள்" : "Appointment & Employment Schedule"}</span>
              {isBilingual && <span style={{ color: "#f8e396" }}>பணியாளர் மற்றும் நியமன விபரங்கள்</span>}
            </div>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "9.2px",
              }}
            >
              <tbody>
                {employeeRows.map((row, idx) => (
                  <tr
                    key={row.labelEn}
                    style={{
                      backgroundColor: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: idx === employeeRows.length - 1 ? "none" : "1px solid #e2e8f0",
                    }}
                  >
                    <td
                      style={{
                        width: "39%",
                        padding: isBilingual ? "4.6px 11px" : "6.2px 12px",
                        fontWeight: 700,
                        color: "#0b1f4d",
                        borderRight: "1px solid #e2e8f0",
                        verticalAlign: "top",
                      }}
                    >
                      {showEn && <div>{row.labelEn}</div>}
                      {showTa && (
                        <div
                          style={{
                            fontSize: isBilingual ? "8px" : "9.2px",
                            color: isBilingual ? "#1d4ed8" : "#0b1f4d",
                            fontWeight: isBilingual ? 600 : 700,
                          }}
                        >
                          {row.labelTa}
                        </div>
                      )}
                    </td>
                    <td
                      style={{
                        padding: isBilingual ? "4.6px 11px" : "6.2px 12px",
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

          {/* Special Conditions */}
          <div
            style={{
              border: "1px solid #e6d5a3",
              borderLeft: "4px solid #c59b27",
              backgroundColor: "#fffdf5",
              borderRadius: "5px",
              padding: "7px 12px",
              fontSize: "9px",
              marginBottom: "10px",
            }}
          >
            <div style={{ fontWeight: 800, color: "#0b1f4d", marginBottom: "2px", fontSize: "8.8px", textTransform: "uppercase", letterSpacing: "0.04em" }}>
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
              paddingTop: "6px",
              paddingBottom: "4px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
            }}
          >
            <div style={{ maxWidth: "410px", fontSize: "9.2px", color: "#334155", lineHeight: 1.48 }}>
              {showEn && (
                <div>
                  We warmly welcome you to <strong>{ACADEMY_IDENTITY.name}</strong> and look forward to a
                  distinguished and impactful academic partnership.
                </div>
              )}
              {showTa && (
                <div style={{ marginTop: isBilingual ? "3px" : 0, color: "#475569", fontSize: "8.7px" }}>
                  அகரம் தினேஷ் ஆன்லைன் அகாடமிக்கு உங்களை அன்புடன் வரவேற்கிறோம்.
                </div>
              )}
            </div>
            <div style={{ width: "235px", textAlign: "left" }}>
              <div style={{ fontSize: "9.2px", fontWeight: 700, color: "#475569", marginBottom: "38px" }}>
                For {ACADEMY_IDENTITY.name},
              </div>
              <div style={{ borderTop: "1.5px solid #0b1f4d", paddingTop: "5px" }}>
                <div style={{ fontSize: "11px", fontWeight: 800, color: "#0b1f4d" }}>
                  {agreement.directorName || ACADEMY_IDENTITY.director}
                </div>
                <div style={{ fontSize: "9px", color: "#475569", fontWeight: 600 }}>
                  {ACADEMY_IDENTITY.directorTitleEn}
                  {showTa ? ` / ${ACADEMY_IDENTITY.directorTitleTa}` : ""}
                </div>
                <div style={{ fontSize: "8.2px", color: "#64748b", marginTop: "2px" }}>
                  Authorized Signature (அதிகாரப்பூர்வ கையொப்பம்)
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
        {renderWatermark()}
        {renderRunningHeader("Two-Year Service Agreement — Part I", "2 வருடப் பணி ஒப்பந்தம் — பகுதி I")}

        <div
          style={{
            padding: "16px 44px 10px 44px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            position: "relative",
            zIndex: 2,
          }}
        >
          <div
            style={{
              background: "linear-gradient(135deg, #0b1f4d 0%, #163374 100%)",
              color: "#ffffff",
              padding: "8.5px 15px",
              borderRadius: "6px",
              borderBottom: "3px solid #c59b27",
              marginBottom: "11px",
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
              <div style={{ fontSize: "9.5px", color: "#f8e396", fontWeight: 700 }}>
                சரத்துகள் 01 – 06
              </div>
            )}
          </div>

          <div
            style={{
              fontSize: "9px",
              color: "#334155",
              marginBottom: "10px",
              lineHeight: 1.45,
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "5px",
              padding: "6px 12px",
            }}
          >
            {showEn && (
              <span>
                Between <strong style={{ color: "#0b1f4d" }}>{ACADEMY_IDENTITY.name}</strong> (&ldquo;the Academy&rdquo;) and{" "}
                <strong style={{ color: "#0b1f4d" }}>{displayOrBlank(agreement.teacherFullName, "________________")}</strong> (Staff ID:{" "}
                <strong style={{ fontFamily: "monospace" }}>{displayOrBlank(agreement.staffId, "________")}</strong>)
                (&ldquo;the Teacher&rdquo;), effective{" "}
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
        {renderWatermark()}
        {renderRunningHeader("Two-Year Service Agreement — Part II", "2 வருடப் பணி ஒப்பந்தம் — பகுதி II")}

        <div
          style={{
            padding: "16px 44px 10px 44px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            position: "relative",
            zIndex: 2,
          }}
        >
          <div
            style={{
              background: "linear-gradient(135deg, #0b1f4d 0%, #163374 100%)",
              color: "#ffffff",
              padding: "8.5px 15px",
              borderRadius: "6px",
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
              <div style={{ fontSize: "9.5px", color: "#f8e396", fontWeight: 700 }}>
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
              borderRadius: "5px",
              fontSize: "8.7px",
              color: "#334155",
              lineHeight: 1.46,
            }}
          >
            <div style={{ fontWeight: 800, color: "#0b1f4d", marginBottom: "2px" }}>
              Legal Review Notice{isBilingual ? " / சட்ட ஆலோசனைக் குறிப்பு" : ""}
            </div>
            {showEn && (
              <div>
                This document is prepared as an editable administrative draft tailored to online education engagements
                in Sri Lanka and is suitable for final review by a qualified Sri Lankan employment lawyer prior to
                formal execution. Please verify all blank figures and dates before signing Page 4.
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
        {renderWatermark()}
        {renderRunningHeader("Acceptance, Execution & Witness Signatures", "ஒப்பந்த ஏற்பு மற்றும் சாட்சிக் கையொப்பங்கள்")}

        <div
          style={{
            padding: "22px 44px 12px 44px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            position: "relative",
            zIndex: 2,
          }}
        >
          {/* Execution Title */}
          <div
            style={{
              textAlign: "center",
              padding: "11px 18px",
              background: "linear-gradient(135deg, #0b1f4d 0%, #163374 100%)",
              color: "#ffffff",
              borderBottom: "3.5px solid #c59b27",
              borderRadius: "6px",
              marginBottom: "18px",
            }}
          >
            <div style={{ fontFamily: FONT_SERIF, fontSize: "13.8px", fontWeight: 700, letterSpacing: "0.06em" }}>
              {lang === "ta"
                ? "ஒப்பந்த ஏற்பு மற்றும் கையொப்பப் பக்கம்"
                : "ACCEPTANCE, EXECUTION & WITNESS SIGNATURES"}
            </div>
            {isBilingual && (
              <div style={{ fontSize: "10.3px", color: "#f8e396", marginTop: "3px", fontWeight: 600 }}>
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
            <div
              style={{
                fontSize: "9.8px",
                fontWeight: 800,
                color: "#0b1f4d",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                marginBottom: "5px",
              }}
            >
              Declaration of Voluntary Acceptance{isBilingual ? " / மனமுவந்த ஏற்பு உறுதிமொழி" : ""}
            </div>
            {showEn && (
              <p style={{ fontSize: "9.8px", lineHeight: 1.56, color: "#1e293b", margin: 0, textAlign: "justify" }}>
                IN WITNESS WHEREOF, both parties confirm that they have carefully read, understood, and voluntarily
                agreed to all terms, responsibilities, confidentiality obligations, payment arrangements, and clauses
                (01 to 12) contained in this Appointment Letter and Two-Year Service Agreement (Ref:{" "}
                <strong style={{ fontFamily: "monospace", color: "#0b1f4d" }}>{agreement.referenceNumber}</strong>).
              </p>
            )}
            {showTa && (
              <p
                style={{
                  fontSize: "9.2px",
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
                border: "1.5px solid #0b1f4d",
                borderRadius: "8px",
                padding: "16px 18px",
                backgroundColor: "#ffffff",
                display: "flex",
                flexDirection: "column",
                minHeight: "340px",
              }}
            >
              <div
                style={{
                  fontSize: "10.3px",
                  fontWeight: 800,
                  color: "#0b1f4d",
                  borderBottom: "2px solid #c59b27",
                  paddingBottom: "5px",
                  marginBottom: "12px",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                For the Academy{showTa ? " / அகாடமி சார்பாக" : ""}
              </div>

              <div style={{ fontSize: "10px", color: "#334155", lineHeight: 1.65, marginBottom: "12px" }}>
                <div style={{ fontWeight: 800, color: "#0b1f4d" }}>{ACADEMY_IDENTITY.name}</div>
                <div>
                  <strong>Authorized Signatory:</strong> {agreement.directorName || ACADEMY_IDENTITY.director}
                </div>
                <div>
                  <strong>Title:</strong> {ACADEMY_IDENTITY.directorTitleEn}
                  {showTa ? ` / ${ACADEMY_IDENTITY.directorTitleTa}` : ""}
                </div>
              </div>

              <div style={{ marginTop: "22px", marginBottom: "15px" }}>
                <div style={{ height: "54px" }} />
                <div style={{ borderTop: "1.2px solid #0b1f4d", paddingTop: "4px", fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
                  Signature{showTa ? " / கையொப்பம்" : ""}
                </div>
              </div>

              <div style={{ marginBottom: "15px", fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
                Date{showTa ? " / தேதி" : ""}: &nbsp;____________________________
              </div>

              {/* Blank Official Seal Box — NEVER fake seal */}
              <div
                style={{
                  marginTop: "auto",
                  border: "1.5px dashed #94a3b8",
                  borderRadius: "6px",
                  height: "90px",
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
                <div style={{ fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Official Seal / Stamp
                </div>
                {showTa && <div style={{ fontSize: "8.2px", marginTop: "2px" }}>அதிகாரப்பூர்வ முத்திரை</div>}
              </div>
            </div>

            {/* Right: TEACHER ACCEPTANCE */}
            <div
              style={{
                border: "1.5px solid #1d4ed8",
                borderRadius: "8px",
                padding: "16px 18px",
                backgroundColor: "#ffffff",
                display: "flex",
                flexDirection: "column",
                minHeight: "340px",
              }}
            >
              <div
                style={{
                  fontSize: "10.3px",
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

              <div style={{ fontSize: "10px", color: "#334155", lineHeight: 1.65, marginBottom: "12px" }}>
                <div>
                  <strong>Name:</strong>{" "}
                  <span style={{ color: "#0b1f4d", fontWeight: 700 }}>
                    {displayOrBlank(agreement.teacherFullName, "______________________")}
                  </span>
                </div>
                <div>
                  <strong>Staff ID:</strong>{" "}
                  <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#0b1f4d" }}>
                    {displayOrBlank(agreement.staffId, "__________________")}
                  </span>
                </div>
                <div>
                  <strong>Designation:</strong> {displayOrBlank(agreement.designation, "Teacher")}
                </div>
              </div>

              <div style={{ marginTop: "22px", marginBottom: "15px" }}>
                <div style={{ height: "54px" }} />
                <div style={{ borderTop: "1.2px solid #1d4ed8", paddingTop: "4px", fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
                  Teacher Signature{showTa ? " / ஆசிரியர் கையொப்பம்" : ""}
                </div>
              </div>

              <div style={{ marginBottom: "15px", fontSize: "9.2px", color: "#475569", fontWeight: 600 }}>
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
          <div style={{ marginBottom: "10px" }}>
            <div
              style={{
                backgroundColor: "#0b1f4d",
                color: "#ffffff",
                padding: "6.5px 14px",
                borderRadius: "5px",
                borderBottom: "2px solid #c59b27",
                fontSize: "9.8px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "12px",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>Witnesses{isBilingual ? " / சாட்சிகள்" : ""}</span>
              <span style={{ color: "#f8e396", fontSize: "8.8px" }}>Two Independent Witnesses</span>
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
                    borderRadius: "7px",
                    padding: "14px 16px",
                    backgroundColor: "#f8fafc",
                    fontSize: "9.5px",
                    color: "#334155",
                  }}
                >
                  <div style={{ fontWeight: 800, color: "#0b1f4d", marginBottom: "10px", fontSize: "10px" }}>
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
