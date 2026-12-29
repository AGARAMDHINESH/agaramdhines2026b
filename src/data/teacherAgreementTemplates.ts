import type {
  AgreementClause,
  AgreementLanguage,
  AgreementPaymentModel,
  TeacherAgreement,
} from "../lib/db";
import { normalizeAssignedClasses } from "../lib/teacherAssignments";

export const ACADEMY_IDENTITY = {
  name: "AGARAM DHINES ONLINE ACADEMY",
  nameTa: "அகரம் தினேஷ் ஆன்லைன் அகாடமி",
  director: "D. Dhineskumar",
  directorTitleEn: "Director",
  directorTitleTa: "இயக்குனர்",
  email: "agaramdhineslk@gmail.com",
  website: "https://www.agaramdhines.lk",
  country: "Sri Lanka",
  countryTa: "இலங்கை",
} as const;

export const PAYMENT_MODEL_LABELS: Record<
  AgreementPaymentModel,
  { en: string; ta: string }
> = {
  revenue_share: {
    en: "Revenue-Sharing Model",
    ta: "வருமானப் பகிர்வு முறை (Revenue-Sharing)",
  },
  fixed_salary: {
    en: "Fixed Monthly Salary",
    ta: "நிலையான மாதாந்த சம்பளம் (Fixed Monthly Salary)",
  },
  per_student: {
    en: "Per-Student Payment Model",
    ta: "மாணவர் எண்ணிக்கை அடிப்படைக் கொடுப்பனவு (Per-Student)",
  },
};

export const generateStaffId = (existingCount = 0): string => {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(3, "0");
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `ADOA-T-${year}-${seq}${suffix}`;
};

export const generateAgreementRef = (staffId?: string): string => {
  const year = new Date().getFullYear();
  const cleanStaff = String(staffId || "")
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(-5)
    .toUpperCase();
  const stamp = String(Date.now()).slice(-4);
  return `ADOA/AGR/${year}/${cleanStaff || "NEW"}-${stamp}`;
};

/**
 * Automatically calculates the two-year agreement end date from the start date
 * (2 years minus 1 day so the term covers exactly 24 full calendar months).
 */
export const calculateTwoYearEndDate = (startDateIso: string): string => {
  if (!startDateIso) return "";
  const parts = startDateIso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return "";
  const [y, m, d] = parts;
  const end = new Date(Date.UTC(y + 2, m - 1, d));
  end.setUTCDate(end.getUTCDate() - 1);
  return end.toISOString().slice(0, 10);
};

export const formatReadableDate = (isoDate?: string, fallback = "____ / ____ / ______"): string => {
  if (!isoDate || !isoDate.trim()) return fallback;
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
};

export const DEFAULT_INTRO_EN =
  "We are pleased to formally confirm your appointment with AGARAM DHINES ONLINE ACADEMY under a two-year service engagement. Your role is central to delivering high-quality, structured, and student-focused online education across Sri Lanka. Please review this Appointment Letter together with the attached Two-Year Service Agreement (Clauses 01 to 12) carefully before signing.";

export const DEFAULT_INTRO_TA =
  "இலங்கை முழுவதும் தரமான, ஒழுங்கமைக்கப்பட்ட ஆன்லைன் கல்வியை வழங்கி வரும் அகரம் தினேஷ் ஆன்லைன் அகாடமியில் (AGARAM DHINES ONLINE ACADEMY) இரண்டு வருடப் பணி ஒப்பந்தத்தின் கீழ் உங்கள் நியமனத்தை அதிகாரப்பூர்வமாக உறுதிப்படுத்துவதில் மகிழ்ச்சி அடைகிறோம். கையொப்பமிடுவதற்கு முன்னர் இக்கடிதத்தையும் இதனுடன் இணைக்கப்பட்ட 2 வருடப் பணி ஒப்பந்த விதிமுறைகளையும் (சரத்துகள் 01 முதல் 12 வரை) கவனமாகப் படித்துப் புரிந்துகொள்ளுமாறு கேட்டுக்கொள்கிறோம்.";

export const getDefaultClauses = (): AgreementClause[] => [
  {
    id: "clause_01",
    number: "01",
    titleEn: "Minimum Service Commitment (2 Years)",
    titleTa: "குறைந்தபட்சப் பணிக் காலம் (2 வருடங்கள்)",
    bodyEn:
      "The Teacher agrees to serve AGARAM DHINES ONLINE ACADEMY for a minimum term of two (02) consecutive years commencing from the Agreement Start Date stated on Page 1. Both parties may mutually review and renew this Agreement in writing prior to expiration.",
    bodyTa:
      "பக்கம் 1-இல் குறிப்பிடப்பட்டுள்ள ஒப்பந்தத் தொடக்கத் தேதியிலிருந்து தொடர்ந்து இரண்டு (02) வருடங்கள் அகரம் தினேஷ் ஆன்லைன் அகாடமியுடன் பணியாற்றுவதற்கு ஆசிரியர் உடன்படுகிறார். ஒப்பந்தக் காலம் முடிவடையும் முன்னர் இரு தரப்பினரும் பரஸ்பர எழுத்துப்பூர்வ சம்மதத்துடன் இதனைப் புதுப்பிக்கலாம்.",
  },
  {
    id: "clause_02",
    number: "02",
    titleEn: "Teaching Responsibilities",
    titleTa: "கற்பித்தல் மற்றும் பணிப் பொறுப்புகள்",
    bodyEn:
      "The Teacher shall conduct scheduled live online classes, prepare lesson plans, digital notes, revision materials, and assessments for assigned grades and subjects, evaluate student progress, provide constructive feedback, and coordinate academic updates with Academy administration on time.",
    bodyTa:
      "ஒதுக்கப்பட்ட தரம் மற்றும் பாடங்களுக்கான நேரலை ஆன்லைன் வகுப்புகளை உரிய நேரத்தில் நடத்துதல், பாடத் திட்டங்கள், டிஜிட்டல் குறிப்புகள் மற்றும் வினாத்தாள்களைத் தயாரித்தல், மாணவர்களின் கல்வி முன்னேற்றத்தை மதிப்பிடுதல் மற்றும் அகாடமி நிர்வாகத்துடன் ஒருங்கிணைந்து செயல்படுதல் ஆகியவை ஆசிரியரின் பொறுப்புகளாகும்.",
  },
  {
    id: "clause_03",
    number: "03",
    titleEn: "Student Protection & Non-Solicitation",
    titleTa: "மாணவர் பாதுகாப்பு மற்றும் நேரடி அணுகல் தடை",
    bodyEn:
      "During this Agreement and for twelve (12) months thereafter, the Teacher shall not directly or indirectly solicit, divert, or enroll students introduced through AGARAM DHINES ONLINE ACADEMY into private or competing classes outside the Academy platform. This restriction applies strictly to Academy-enrolled students and does not apply to the Teacher's pre-existing independent students documented prior to joining.",
    bodyTa:
      "ஒப்பந்தக் காலத்திலும் அது முடிவடைந்த 12 மாதங்களுக்கும், அகரம் தினேஷ் ஆன்லைன் அகாடமி மூலம் அறிமுகமான மாணவர்களைத் தனிப்பட்ட வகுப்புகளுக்கோ அல்லது போட்டி நிறுவனங்களுக்கோ நேரடியாகவோ மறைமுகமாகவோ அழைத்துச் செல்லக் கூடாது. இந்த விதி அகாடமியில் இணைந்த மாணவர்களுக்கு மட்டுமே பொருந்தும்; ஆசிரியர் இணைவதற்கு முன்பே வைத்திருந்த தனிப்பட்ட மாணவர்களுக்குப் பொருந்தாது.",
  },
  {
    id: "clause_04",
    number: "04",
    titleEn: "Online Education Platform",
    titleTa: "ஆன்லைன் கல்வித் தளம் மற்றும் தொழில்நுட்பம்",
    bodyEn:
      "All official lessons, class recordings, learning resources, attendance records, and academic communications shall be delivered exclusively through the Academy's approved online platforms and learning portal. The Teacher shall maintain reliable internet connectivity, audio/video clarity, and a quiet, professional teaching environment.",
    bodyTa:
      "அனைத்து அதிகாரப்பூர்வ வகுப்புகள், பதிவு செய்யப்பட்ட காணொளிகள், பாடக் குறிப்புகள் மற்றும் கல்வித் தொடர்பாடல்கள் அகாடமியால் அங்கீகரிக்கப்பட்ட ஆன்லைன் தளங்கள் வழியாக மட்டுமே நடைபெற வேண்டும். நிலையான இணைய வசதி, தெளிவான ஒலி-ஒளி தரம் மற்றும் அமைதியான கற்பித்தல் சூழலை ஆசிரியர் பராமரிக்க வேண்டும்.",
  },
  {
    id: "clause_05",
    number: "05",
    titleEn: "Financial & Salary Agreement",
    titleTa: "நிதி மற்றும் சம்பள ஒப்பந்தம்",
    bodyEn:
      "Compensation follows the selected payment model on Page 1: (a) Revenue-Sharing Model (percentage of net collected student tuition fees for assigned classes), (b) Fixed Monthly Salary, or (c) Per-Student Payment Model. Example formula (for revenue-share only): Net Collected Fees × Agreed Share % = Teacher Payout (e.g., if collected fees are LKR [Amount] and agreed share is [X]%, payout equals LKR [Amount] × [X] / 100). All payments are settled monthly via bank transfer with a written statement on or before the agreed Monthly Payment Date.",
    bodyTa:
      "பக்கம் 1-இல் தேர்ந்தெடுக்கப்பட்ட கொடுப்பனவு முறையின்படி ஊதியம் வழங்கப்படும்: (அ) வருமானப் பகிர்வு முறை (வசூலிக்கப்பட்ட நிகரக் கட்டணத்தில் ஒப்புக்கொண்ட சதவீதம்), (ஆ) நிலையான மாதாந்த சம்பளம், அல்லது (இ) மாணவர் எண்ணிக்கை அடிப்படைக் கொடுப்பனவு. எடுத்துக்காட்டு சூத்திரம் (வருமானப் பகிர்வுக்கு மட்டும்): வசூலிக்கப்பட்ட நிகரக் கட்டணம் × ஒப்புக்கொண்ட % ÷ 100 = ஆசிரியர் கொடுப்பனவு. அனைத்துக் கொடுப்பனவுகளும் உரிய மாதாந்தத் தேதிக்குள் வங்கிப் பரிமாற்றம் மூலம் விபரக் கணக்குடன் வழங்கப்படும்.",
  },
  {
    id: "clause_06",
    number: "06",
    titleEn: "Confidentiality & Data Protection",
    titleTa: "இரகசியக்காப்பு மற்றும் தரவுப் பாதுகாப்பு",
    bodyEn:
      "All student contact details, parent records, fee data, internal strategies, login credentials, and platform analytics remain strictly confidential. The Teacher shall not copy, publish, download for personal reuse, or disclose any confidential data to third parties during or after this Agreement, in compliance with applicable Sri Lankan data protection principles.",
    bodyTa:
      "மாணவர்களின் மற்றும் பெற்றோர்களின் தொடர்பு விபரங்கள், கட்டணத் தகவல்கள், உள் நிர்வாக உத்திகள் மற்றும் தளக் கணக்கு விபரங்கள் முற்றிலும் இரகசியமானவை. ஒப்பந்தக் காலத்திலும் அதற்குப் பின்னரும் இத்தரவுகளை மூன்றாம் தரப்பினருடன் பகிர்வதோ தனிப்பட்ட தேவைக்காகப் பயன்படுத்துவதோ தடைசெய்யப்பட்டுள்ளது.",
  },
  {
    id: "clause_07",
    number: "07",
    titleEn: "Intellectual Property & Teaching Materials",
    titleTa: "அறிவுசார் சொத்துரிமை மற்றும் பாடக் குறிப்புகள்",
    bodyEn:
      "Original lesson recordings, branded presentations, Academy-commissioned worksheets, question papers, and portal content created specifically for AGARAM DHINES ONLINE ACADEMY during the engagement remain the Academy's institutional property for ongoing educational use. The Teacher retains ownership of pre-existing personal teaching materials clearly declared before joining.",
    bodyTa:
      "ஒப்பந்தக் காலத்தில் அகரம் தினேஷ் ஆன்லைன் அகாடமிக்காகப் பிரத்யேகமாக உருவாக்கப்படும் வகுப்புப் பதிவுகள், நிறுவன முத்திரையிடப்பட்ட குறிப்புகள் மற்றும் வினாத்தாள்களின் கல்விப் பயன்பாட்டு உரிமை அகாடமிக்குரியதாகும். பணியில் சேர்வதற்கு முன்பே ஆசிரியர் உருவாக்கிய தனிப்பட்ட படைப்புகளின் உரிமை ஆசிரியரிடமே தொடரும்.",
  },
  {
    id: "clause_08",
    number: "08",
    titleEn: "Professional Conduct",
    titleTa: "தொழில்முறை ஒழுக்கம் மற்றும் நடத்தை",
    bodyEn:
      "The Teacher shall uphold respectful, inclusive, and child-safe conduct in every interaction with students, parents, and colleagues. Harassment, inappropriate messaging, discrimination, unauthorized external marketing during class time, or conduct harmful to student wellbeing or Academy reputation is strictly prohibited.",
    bodyTa:
      "மாணவர்கள், பெற்றோர்கள் மற்றும் சக பணியாளர்களுடன் மரியாதையான, பாதுகாப்பான மற்றும் தொழில்முறை நடத்தையை ஆசிரியர் கடைப்பிடிக்க வேண்டும். மாணவர்களுக்கு இடையூறான நடத்தை, வகுப்பு நேரத்தில் அங்கீகரிக்கப்படாத விளம்பரம் மற்றும் அகாடமியின் நற்பெயருக்குக் களங்கம் விளைவிக்கும் செயல்கள் முற்றிலும் தவிர்க்கப்பட வேண்டும்.",
  },
  {
    id: "clause_09",
    number: "09",
    titleEn: "Attendance & Leave",
    titleTa: "வருகைப்பதிவு மற்றும் விடுமுறைக் கொள்கை",
    bodyEn:
      "Regular punctuality is mandatory. Planned leave requests must be submitted in writing at least seven (07) days in advance so makeup classes or substitutes can be arranged. In emergencies or illness, the Teacher shall notify Administration as early as possible prior to the scheduled class start time.",
    bodyTa:
      "அனைத்து வகுப்புகளுக்கும் குறித்த நேரத்தில் வருகை தருவது கட்டாயமாகும். திட்டமிட்ட விடுமுறைகளுக்குக் குறைந்தது ஏழு (07) நாட்களுக்கு முன்பே எழுத்துப்பூர்வமாகத் தெரிவிக்க வேண்டும். அவசர நிலை அல்லது உடல்நலக் குறைவின்போது வகுப்பு தொடங்குவதற்கு முன்னதாகவே நிர்வாகத்திற்குத் தகவல் அளிக்க வேண்டும்.",
  },
  {
    id: "clause_10",
    number: "10",
    titleEn: "Termination & Resignation",
    titleTa: "பணி விலகல் மற்றும் ஒப்பந்த முடிவு (இலங்கைச் சட்டம்)",
    bodyEn:
      "Either party may terminate this Agreement in writing with thirty (30) days' prior notice, or immediate written cause for serious misconduct, safeguarding breach, or material breach left uncured after written warning. Upon cessation, the Teacher shall complete handover of pending academic records and Academy access. All earned remuneration up to the final working day shall be settled lawfully without unlawful penalties or unauthorized automatic deductions, in accordance with applicable Sri Lankan employment laws.",
    bodyTa:
      "இரு தரப்பினரும் முப்பது (30) நாட்கள் எழுத்துப்பூர்வ முன்னறிவிப்புடன் இவ்வொப்பந்தத்தை முடித்துக்கொள்ளலாம் (கடுமையான ஒழுக்க மீறல் தவிர்த்து). பணியிலிருந்து விலகும்போது நிலுவையிலுள்ள கல்வி ஆவணங்களையும் கணக்கு அணுகல்களையும் முறையாக ஒப்படைக்க வேண்டும். இறுதி வேலை நாள் வரை ஈட்டப்பட்ட அனைத்துச் சம்பளத் தொகையும் இலங்கைத் தொழில் சட்டங்களுக்கு உட்பட்டு, சட்டவிரோத அபராதங்கள் அல்லது தன்னிச்சையான பிடித்தங்கள் இன்றி வழங்கப்படும்.",
  },
  {
    id: "clause_11",
    number: "11",
    titleEn: "Conflict of Interest",
    titleTa: "நலன் முரண்பாடு தவிர்ப்பு",
    bodyEn:
      "The Teacher shall promptly disclose any outside teaching, publishing, or commercial engagement that could interfere with assigned class schedules, confidentiality obligations, or Academy student commitments. Competing promotions directed at Academy students or misuse of Academy resources are prohibited.",
    bodyTa:
      "ஒதுக்கப்பட்ட வகுப்பு நேரங்கள், இரகசியக்காப்பு அல்லது மாணவர் நலனைப் பாதிக்கக்கூடிய எந்தவொரு வெளிப்புறக் கல்வி அல்லது வணிகப் பணியையும் ஆசிரியர் நிர்வாகத்திற்கு முன்கூட்டியே தெரிவிக்க வேண்டும். அகாடமியின் மாணவர்களிடம் போட்டி நிறுவனங்களை விளம்பரப்படுத்துவதும் வளங்களைத் தவறாகப் பயன்படுத்துவதும் தடைசெய்யப்பட்டுள்ளது.",
  },
  {
    id: "clause_12",
    number: "12",
    titleEn: "Agreement, Governing Law & Acceptance",
    titleTa: "ஒப்பந்த ஏற்பு மற்றும் பொருந்தும் சட்டம்",
    bodyEn:
      "This document constitutes the entire understanding between the parties regarding this engagement and supersedes prior informal discussions. Amendments are valid only in writing and signed by both parties. This Agreement is governed by the laws of the Democratic Socialist Republic of Sri Lanka. By signing on Page 4, both parties confirm they have read, understood, and voluntarily accepted all terms.",
    bodyTa:
      "இவ்வாவணம் இரு தரப்பினருக்கும் இடையிலான முழுமையான ஒப்பந்தத்தைப் பிரதிபலிக்கிறது. இதில் செய்யப்படும் மாற்றங்கள் இரு தரப்பினராலும் எழுத்துப்பூர்வமாகக் கையொப்பமிடப்பட்டால் மட்டுமே செல்லுபடியாகும். இவ்வொப்பந்தம் இலங்கைச் ஜனநாயக சோசலிசக் குடியரசின் சட்டங்களுக்கு உட்பட்டது. பக்கம் 4-இல் கையொப்பமிடுவதன் மூலம் இரு தரப்பினரும் அனைத்து விதிமுறைகளையும் படித்துப் புரிந்து மனமுவந்து ஏற்றுக்கொள்கிறார்கள்.",
  },
];

export const createBlankAgreement = (
  staff?: any,
  existingCount = 0
): TeacherAgreement => {
  const today = new Date().toISOString().slice(0, 10);
  const joinDate = staff?.joinDate ? String(staff.joinDate).slice(0, 10) : today;
  const startDate = joinDate;
  const endDate = calculateTwoYearEndDate(startDate);
  const generatedStaffId = staff?.id
    ? String(staff.id)
    : generateStaffId(existingCount);

  const assigned = staff ? normalizeAssignedClasses(staff) : [];
  const uniqueSubjects = Array.from(
    new Set(assigned.map((a) => a.subject).filter(Boolean))
  );
  const uniqueGrades = Array.from(
    new Set(assigned.map((a) => a.grade).filter(Boolean))
  );

  const subjectsText =
    uniqueSubjects.length > 0
      ? uniqueSubjects.join(", ")
      : staff?.specialization || "";
  const gradesText = uniqueGrades.join(", ");

  // Leave monetary fields blank unless an existing staff record explicitly has a saved salary
  const nowIso = new Date().toISOString();

  return {
    id: `agr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    referenceNumber: generateAgreementRef(generatedStaffId),
    issueDate: today,
    status: "Draft",
    linkedStaffRecordId: staff?.id ? String(staff.id) : undefined,
    language: "bilingual",

    teacherFullName: staff?.name || "",
    staffId: generatedStaffId,
    email: staff?.email || "",
    mobile: staff?.phone || "",
    residentialAddress: staff?.address || "",
    designation: staff?.role || "Teacher",
    subjects: subjectsText,
    assignedGrades: gradesText,
    dateOfJoining: joinDate,
    agreementStartDate: startDate,
    agreementEndDate: endDate,
    paymentMethod: "revenue_share",
    revenueSharePercentage: "",
    fixedMonthlySalary: "",
    perStudentRate: "",
    monthlyPaymentDate: "",
    workingSchedule: "",
    specialConditions: "",

    appointmentIntroEn: DEFAULT_INTRO_EN,
    appointmentIntroTa: DEFAULT_INTRO_TA,
    clauses: getDefaultClauses(),

    directorName: ACADEMY_IDENTITY.director,
    witness1: { name: "", nic: "", date: "" },
    witness2: { name: "", nic: "", date: "" },

    createdAt: nowIso,
    updatedAt: nowIso,
  };
};

export const buildAgreementPaymentSummary = (
  agreement: TeacherAgreement,
  lang: AgreementLanguage
): string => {
  const model = agreement.paymentMethod;
  if (model === "revenue_share") {
    const pct = agreement.revenueSharePercentage.trim()
      ? `${agreement.revenueSharePercentage.trim()}%`
      : "____%";
    if (lang === "ta") {
      return `வருமானப் பகிர்வு முறை — ஆசிரியர் பங்கு: ${pct} (வசூலிக்கப்பட்ட நிகரக் கட்டணத்தில்)`;
    }
    if (lang === "en") {
      return `Revenue-Sharing Model — Teacher Share: ${pct} of net collected tuition fees`;
    }
    return `Revenue-Sharing Model (வருமானப் பகிர்வு) — Teacher Share: ${pct}`;
  }
  if (model === "fixed_salary") {
    const amt = agreement.fixedMonthlySalary.trim()
      ? `LKR ${agreement.fixedMonthlySalary.trim()}`
      : "LKR ________";
    if (lang === "ta") {
      return `நிலையான மாதாந்த சம்பளம்: ${amt}`;
    }
    if (lang === "en") {
      return `Fixed Monthly Salary: ${amt}`;
    }
    return `Fixed Monthly Salary (நிலையான மாதாந்த சம்பளம்): ${amt}`;
  }
  const perStudent = agreement.perStudentRate.trim()
    ? `LKR ${agreement.perStudentRate.trim()} / student`
    : "LKR ________ / student";
  if (lang === "ta") {
    return `மாணவர் எண்ணிக்கை அடிப்படைக் கொடுப்பனவு: ${perStudent}`;
  }
  if (lang === "en") {
    return `Per-Student Payment Model: ${perStudent}`;
  }
  return `Per-Student Payment (மாணவர் அடிப்படை): ${perStudent}`;
};

export const buildPlainTextAgreementEmail = (agreement: TeacherAgreement): string => {
  const paymentLine = buildAgreementPaymentSummary(agreement, agreement.language);
  const lines = [
    `${ACADEMY_IDENTITY.name}`,
    `Ref: ${agreement.referenceNumber} | Issue Date: ${formatReadableDate(agreement.issueDate)}`,
    ``,
    `Dear ${agreement.teacherFullName || "Teacher"},`,
    ``,
    agreement.language !== "ta" ? agreement.appointmentIntroEn : "",
    agreement.language !== "en" ? agreement.appointmentIntroTa : "",
    ``,
    `--- EMPLOYMENT SUMMARY / பணி விபரங்கள் ---`,
    `Staff ID: ${agreement.staffId || "-"}`,
    `Designation: ${agreement.designation || "-"}`,
    `Subject(s): ${agreement.subjects || "-"}`,
    `Assigned Grades: ${agreement.assignedGrades || "-"}`,
    `Date of Joining: ${formatReadableDate(agreement.dateOfJoining)}`,
    `Agreement Period: ${formatReadableDate(agreement.agreementStartDate)} to ${formatReadableDate(agreement.agreementEndDate)} (2 Years)`,
    `Payment Arrangement: ${paymentLine}`,
    `Monthly Payment Date: ${agreement.monthlyPaymentDate || "To be confirmed"}`,
    `Working Schedule: ${agreement.workingSchedule || "To be confirmed"}`,
    agreement.specialConditions ? `Special Conditions: ${agreement.specialConditions}` : "",
    ``,
    `--- SERVICE AGREEMENT CLAUSES (01–12) ---`,
  ];

  for (const c of agreement.clauses) {
    if (agreement.language === "ta") {
      lines.push(`\n${c.number}. ${c.titleTa}\n${c.bodyTa}`);
    } else if (agreement.language === "en") {
      lines.push(`\n${c.number}. ${c.titleEn}\n${c.bodyEn}`);
    } else {
      lines.push(`\n${c.number}. ${c.titleEn} / ${c.titleTa}\n${c.bodyEn}\n${c.bodyTa}`);
    }
  }

  lines.push(
    ``,
    `Note: Please review, print, and sign Page 4 of the official PDF copy together with two witnesses before returning to Academy Administration.`,
    ``,
    `Sincerely,`,
    `${agreement.directorName || ACADEMY_IDENTITY.director}`,
    `${ACADEMY_IDENTITY.directorTitleEn} — ${ACADEMY_IDENTITY.name}`,
    `Email: ${ACADEMY_IDENTITY.email} | Website: ${ACADEMY_IDENTITY.website}`
  );

  return lines.filter((l) => l !== undefined).join("\n");
};
