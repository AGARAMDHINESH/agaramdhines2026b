import React, { useState, useEffect } from "react";
import { getHomework, saveHomework, getClasses, addNotification, isGradeMatching, getLocalDateKey } from "../../lib/db";
import {
  Book,
  Calculator,
  FlaskConical,
  Globe,
  Palette,
  Music,
  FileText,
  ArrowLeft,
  Plus,
  Calendar,
  Clock,
  ChevronRight,
  Trash2,
  Code2,
  Link2,
  ExternalLink,
  Copy,
  Check,
  X,
  Paperclip
} from "lucide-react";

const CODE_LANGUAGES = ["Python", "JavaScript", "HTML/CSS", "C / C++", "Java", "SQL", "Other"];

const isSafeHttpUrl = (url: string): boolean => /^https?:\/\//i.test(String(url || '').trim());

const renderTextWithLinks = (text: string) => {
  const safeText = String(text || "");
  if (!safeText) return "No description provided.";
  const parts = safeText.split(/(https?:\/\/[^\s]+)/gi);
  return parts.map((part, idx) => {
    if (isSafeHttpUrl(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:underline font-semibold break-all inline-flex items-center gap-0.5"
        >
          {part}
          <ExternalLink size={12} className="shrink-0" />
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

export default function Homework() {
  const [view, setView] = useState<"menu" | "add" | "view">("menu");
  const [homeworkList, setHomeworkList] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [referenceLink, setReferenceLink] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("Python");
  const [dueDate, setDueDate] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentDataUrl, setAttachmentDataUrl] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeHomework, setActiveHomework] = useState<any | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const GRADES = [
    "தரம் 01", "தரம் 02", "தரம் 03", "தரம் 04", "தரம் 05",
    "தரம் 06", "தரம் 07", "தரம் 08", "தரம் 09", "தரம் 10",
    "தரம் 11", "தரம் 12", "தரம் 13"
  ];

  const availableSubjects = selectedGrade
    ? (classes.find(c => c && (c.name === selectedGrade || isGradeMatching(c.name, selectedGrade)))?.subjects || [])
    : [];

  const loadData = async () => {
    try {
      const [hw, cls] = await Promise.all([getHomework(), getClasses()]);
      setHomeworkList(Array.isArray(hw) ? hw.filter(Boolean) : []);
      setClasses(Array.isArray(cls) ? cls.filter(Boolean) : []);
    } catch (err) {
      console.error("Failed to load homework data:", err);
      setHomeworkList([]);
    }
  };

  useEffect(() => {
    loadData();
  }, [view]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachmentName("");
      setAttachmentDataUrl("");
      return;
    }
    setAttachmentName(file.name);
    if (file.size <= 350 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setAttachmentDataUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setAttachmentDataUrl("");
      setErrorMsg("கோப்பு 350KB-க்கு மேல் உள்ளதால் பெயர் மட்டும் சேமிக்கப்படும். சிறிய கோப்பாக அல்லது லிங்காக இணைக்கவும்.");
      setTimeout(() => setErrorMsg(null), 5000);
    }
  };

  const handleAddHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGrade || !selectedSubject || !title.trim()) return;

    setIsPublishing(true);
    setErrorMsg(null);
    try {
      let finalDueDate = dueDate;
      if (!finalDueDate) {
        const d = new Date();
        d.setDate(d.getDate() + 3);
        finalDueDate = getLocalDateKey(d);
      } else {
        const parsed = new Date(finalDueDate);
        finalDueDate = isNaN(parsed.getTime()) ? getLocalDateKey() : finalDueDate;
      }

      const trimmedLink = referenceLink.trim();
      const safeLink = trimmedLink && isSafeHttpUrl(trimmedLink) ? trimmedLink : (trimmedLink ? `https://${trimmedLink}` : "");

      const newHomework: any = {
        id: Date.now().toString(),
        grade: selectedGrade,
        subject: selectedSubject,
        title: title.trim(),
        description: description.trim(),
        date: getLocalDateKey(),
        dueDate: finalDueDate,
        createdAt: new Date().toISOString()
      };
      if (safeLink) newHomework.link = safeLink;
      if (codeSnippet.trim()) {
        newHomework.code = codeSnippet;
        newHomework.codeLanguage = codeLanguage;
      }
      if (attachmentName) {
        newHomework.attachmentName = attachmentName;
        if (attachmentDataUrl) newHomework.attachmentUrl = attachmentDataUrl;
      }

      const latestList = await getHomework();
      const safeCurrent = Array.isArray(latestList) ? latestList.filter(Boolean) : [];
      const updatedList = [newHomework, ...safeCurrent];
      setHomeworkList(updatedList);
      await saveHomework(updatedList);

      // Send real-time notification to ALL students in the selected grade
      try {
        await addNotification({
          grade: selectedGrade,
          subject: selectedSubject,
          title: `புதிய வீட்டுப்பாடம்! (${selectedGrade})`,
          message: `${selectedSubject}: ${newHomework.title} — புதிய Homework வழங்கப்பட்டுள்ளது. (Due: ${finalDueDate})`,
          type: 'homework',
          createdAt: new Date().toISOString()
        });
      } catch (notifErr) {
        console.warn("Notification dispatch warning:", notifErr);
      }

      setFeedbackMsg(`"${newHomework.title}" வெற்றிகரமாக வெளியிடப்பட்டு ${selectedGrade} மாணவர்களுக்கு அறிவிப்பு அனுப்பப்பட்டது!`);
      setTimeout(() => setFeedbackMsg(null), 5000);

      setSelectedGrade("");
      setSelectedSubject("");
      setTitle("");
      setDescription("");
      setReferenceLink("");
      setCodeSnippet("");
      setCodeLanguage("Python");
      setDueDate("");
      setAttachmentName("");
      setAttachmentDataUrl("");
      setView("view");
    } catch (err: any) {
      setErrorMsg("Homework சேமிப்பதில் பிழை: " + (err?.message || "Unknown error"));
    } finally {
      setIsPublishing(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    try {
      const updatedList = homeworkList.filter(h => h && h.id !== id);
      setHomeworkList(updatedList);
      await saveHomework(updatedList);
      setPendingDeleteId(null);
      if (activeHomework?.id === id) setActiveHomework(null);
      setFeedbackMsg("Homework நீக்கப்பட்டது.");
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg("நீக்குவதில் பிழை: " + (err?.message || ""));
    }
  };

  const handleCopyCode = (code: string, id: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  // Safe helpers that never crash on null/undefined subjects
  const getSubjectIcon = (subjectName?: any) => {
    const name = String(subjectName || '').toLowerCase();
    if (name.includes('math') || name.includes('கணித')) return <Calculator size={24} />;
    if (name.includes('sci') || name.includes('விஞ்ஞான')) return <FlaskConical size={24} />;
    if (name.includes('his') || name.includes('geo') || name.includes('வரலாறு')) return <Globe size={24} />;
    if (name.includes('art') || name.includes('சித்திர')) return <Palette size={24} />;
    if (name.includes('music') || name.includes('இசை')) return <Music size={24} />;
    if (name.includes('eng') || name.includes('lang') || name.includes('தமிழ்')) return <Book size={24} />;
    if (name.includes('ict') || name.includes('code') || name.includes('comp')) return <Code2 size={24} />;
    return <FileText size={24} />;
  };

  const getSubjectGradient = (subjectName?: any) => {
    const safeName = String(subjectName || 'general');
    const colors = [
      "from-pink-500 to-rose-500",
      "from-blue-500 to-cyan-500",
      "from-emerald-500 to-teal-500",
      "from-amber-500 to-orange-500",
      "from-sky-500 to-indigo-500"
    ];
    let hash = 0;
    for (let i = 0; i < safeName.length; i++) {
      hash = safeName.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const safeHomeworkList = Array.isArray(homeworkList)
    ? homeworkList.filter(h => h && typeof h === 'object')
    : [];

  const filteredHomeworkList = safeHomeworkList.filter(
    h => !selectedGrade || h.grade === selectedGrade || isGradeMatching(h.grade, selectedGrade)
  );

  if (view === "menu") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-gradient-to-br from-sky-50 via-white to-emerald-50 rounded-3xl p-6">
        <div className="max-w-2xl w-full text-center">
          <div className="w-24 h-24 bg-white rounded-3xl shadow-xl flex items-center justify-center mx-auto mb-8 transform rotate-6 border border-gray-100">
            <Book size={48} className="text-blue-600" />
          </div>
          <h1 className="text-4xl font-extrabold text-gray-800 mb-4 tracking-tight">Assignments & Homework</h1>
          <p className="text-gray-500 font-medium mb-12 text-lg">Manage student tasks, links, coding assignments, and daily homework.</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              onClick={() => setView("add")}
              className="group relative bg-white p-8 rounded-3xl shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-2 overflow-hidden text-left border-2 border-transparent hover:border-blue-200 cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100 rounded-full blur-3xl -mr-10 -mt-10 transition-all group-hover:bg-blue-200"></div>
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-2xl flex items-center justify-center mb-6 shadow-md text-white">
                <Plus size={28} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-2">Create New</h3>
              <p className="text-gray-500 font-medium">Assign homework with instructions, links, coding & files.</p>
            </button>

            <button
              onClick={() => setView("view")}
              className="group relative bg-white p-8 rounded-3xl shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-2 overflow-hidden text-left border-2 border-transparent hover:border-emerald-200 cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-full blur-3xl -mr-10 -mt-10 transition-all group-hover:bg-emerald-200"></div>
              <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-2xl flex items-center justify-center mb-6 shadow-md text-white">
                <FileText size={28} />
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-2">View All</h3>
              <p className="text-gray-500 font-medium">Check existing assignments, code tasks, and deadlines.</p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === "add") {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">
        <div className="bg-gradient-to-r from-blue-600 to-teal-600 p-8 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-10 rounded-full blur-3xl -mr-20 -mt-20"></div>
          <button
            onClick={() => setView("menu")}
            className="flex items-center gap-2 text-white/90 hover:text-white font-medium mb-6 transition-colors bg-white/15 px-4 py-2 rounded-full w-fit backdrop-blur-sm cursor-pointer"
          >
            <ArrowLeft size={18} /> Back to Menu
          </button>
          <h2 className="text-3xl font-extrabold tracking-tight">Create Assignment</h2>
          <p className="text-blue-100 mt-2 font-medium">Publish homework with links, coding tasks & files — all students in the grade will be notified.</p>
        </div>

        <form onSubmit={handleAddHomework} className="p-6 sm:p-8 space-y-6">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Class / Grade</label>
              <select
                value={selectedGrade}
                onChange={(e) => {
                  setSelectedGrade(e.target.value);
                  setSelectedSubject("");
                }}
                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-gray-50 font-medium text-gray-800 transition-all cursor-pointer"
                required
              >
                <option value="">Select Class</option>
                {GRADES.map(grade => (
                  <option key={grade} value={grade}>{grade}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Subject</label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-gray-50 font-medium text-gray-800 transition-all cursor-pointer"
                required
              >
                <option value="">Select Subject</option>
                {availableSubjects.map((s: string) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Assignment Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Chapter 4 Algebra Exercises"
              className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-gray-50 font-medium text-gray-800 transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Description / Instructions</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="மாணவர்களுக்கான விவரங்களை உள்ளிடவும்... (இதில் லிங்க்குகளையும் நேரடியாகப் போடலாம்)"
              rows={4}
              className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-gray-50 font-medium text-gray-800 transition-all resize-y"
            />
          </div>

          {/* Reference Link Field */}
          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">
              <Link2 size={16} className="text-blue-600" />
              Link / லிங்க் (Optional)
            </label>
            <input
              type="text"
              value={referenceLink}
              onChange={(e) => setReferenceLink(e.target.value)}
              placeholder="https://example.com/resource (அல்லது YouTube / Google Drive லிங்க்)"
              className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-gray-50 font-medium text-gray-800 transition-all"
            />
          </div>

          {/* Coding Homework Field */}
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm font-bold text-slate-800 uppercase tracking-wider">
                <Code2 size={18} className="text-emerald-600" />
                Coding / கோடிங் (Optional)
              </label>
              <select
                value={codeLanguage}
                onChange={(e) => setCodeLanguage(e.target.value)}
                className="border border-slate-300 bg-white rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
              >
                {CODE_LANGUAGES.map(lang => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
            </div>
            <textarea
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder={`// தேவைப்பட்டால் கோடிங் ஹோம்வொர்க்கை இங்கே எழுதுங்கள்...\nprint("Hello Agaram Students!")`}
              rows={5}
              spellCheck={false}
              className="w-full rounded-xl bg-slate-900 text-emerald-300 font-mono text-sm px-4 py-3 border border-slate-700 focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-400 outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Due Date</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Calendar size={18} className="text-gray-400" />
                </div>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-gray-50 font-medium text-gray-800 transition-all cursor-pointer"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Attachment (Optional)</label>
              <input
                type="file"
                onChange={handleFileChange}
                className="w-full border-2 border-gray-200 rounded-xl px-4 py-2.5 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-gray-50 font-medium text-gray-600 transition-all file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200 cursor-pointer"
              />
              {attachmentName && (
                <p className="text-xs text-emerald-700 font-semibold mt-1.5 flex items-center gap-1">
                  <Paperclip size={12} /> {attachmentName}
                </p>
              )}
            </div>
          </div>

          <div className="pt-6 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              disabled={isPublishing}
              className="bg-gradient-to-r from-blue-600 to-teal-600 text-white px-10 py-3.5 rounded-xl hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-300 font-bold text-lg flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Plus size={20} /> {isPublishing ? "Publishing..." : "Publish Assignment"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Detail Modal */}
      {activeHomework && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-xs font-bold bg-blue-100 text-blue-800 px-3 py-1 rounded-full">{activeHomework.grade || "General"}</span>
                  <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">{activeHomework.subject || "Subject"}</span>
                </div>
                <h3 className="text-2xl font-extrabold text-gray-800">{activeHomework.title || "Untitled Assignment"}</h3>
              </div>
              <button
                onClick={() => setActiveHomework(null)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X size={22} />
              </button>
            </div>

            <div className="bg-gray-50 rounded-2xl p-4 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed border border-gray-100">
              {renderTextWithLinks(activeHomework.description)}
            </div>

            {activeHomework.link && isSafeHttpUrl(activeHomework.link) && (
              <a
                href={activeHomework.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-sm rounded-xl border border-blue-200 transition-colors"
              >
                <Link2 size={16} />
                Open Reference Link
                <ExternalLink size={14} />
              </a>
            )}

            {activeHomework.code && (
              <div className="rounded-2xl overflow-hidden border border-slate-700">
                <div className="bg-slate-800 text-slate-200 px-4 py-2 flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    <Code2 size={14} className="text-emerald-400" />
                    {activeHomework.codeLanguage || "Code"}
                  </span>
                  <button
                    onClick={() => handleCopyCode(activeHomework.code, activeHomework.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white cursor-pointer"
                  >
                    {copiedCodeId === activeHomework.id ? <Check size={12} /> : <Copy size={12} />}
                    {copiedCodeId === activeHomework.id ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="bg-slate-900 text-emerald-300 p-4 text-xs sm:text-sm overflow-x-auto font-mono whitespace-pre">
                  {activeHomework.code}
                </pre>
              </div>
            )}

            {activeHomework.attachmentName && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-amber-900 flex items-center gap-2">
                  <Paperclip size={16} /> {activeHomework.attachmentName}
                </span>
                {activeHomework.attachmentUrl && (
                  <a
                    href={activeHomework.attachmentUrl}
                    download={activeHomework.attachmentName}
                    className="text-xs font-bold bg-amber-600 text-white px-3 py-1.5 rounded-lg hover:bg-amber-700"
                  >
                    Download
                  </a>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3 text-xs font-bold pt-2 border-t border-gray-100">
              <span className="bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg">Issued: {activeHomework.date || "-"}</span>
              <span className="bg-orange-100 text-orange-700 px-3 py-1.5 rounded-lg">Due: {activeHomework.dueDate || "Not set"}</span>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {pendingDeleteId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h4 className="text-lg font-bold text-gray-800">Delete Assignment?</h4>
            <p className="text-sm text-gray-600">இந்த வீட்டுப்பாடத்தை நிரந்தரமாக நீக்க விரும்புகிறீர்களா?</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingDeleteId(null)}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirmDelete(pendingDeleteId)}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setView("menu")}
            className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-3xl font-extrabold text-gray-800 tracking-tight">Assignments Portal</h2>
            <p className="text-gray-500 font-medium mt-1">View and manage all active homework.</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="border-2 border-gray-200 rounded-xl px-4 py-2.5 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-white font-bold text-gray-700 shadow-sm cursor-pointer min-w-[160px]"
          >
            <option value="">All Classes</option>
            {GRADES.map(grade => (
              <option key={grade} value={grade}>{grade}</option>
            ))}
          </select>
          <button
            onClick={() => setView("add")}
            className="bg-gray-900 text-white px-6 py-2.5 rounded-xl font-bold shadow-md hover:bg-gray-800 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Plus size={18} /> New
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-sm">
          ✓ {feedbackMsg}
        </div>
      )}

      {errorMsg && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 font-bold text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredHomeworkList.map((hw, idx) => (
          <div key={hw.id || idx} className="bg-white rounded-3xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 overflow-hidden group flex flex-col h-full">
            <div className={`h-24 bg-gradient-to-r ${getSubjectGradient(hw.subject)} p-6 relative`}>
              <div className="absolute -bottom-6 left-6 w-14 h-14 bg-white rounded-2xl shadow-md flex items-center justify-center text-gray-800 transform group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300">
                {getSubjectIcon(hw.subject)}
              </div>
              <div className="absolute top-4 right-4 bg-white/25 backdrop-blur-md px-3 py-1 rounded-full text-white text-xs font-bold">
                {hw.grade || "General"}
              </div>
            </div>

            <div className="p-6 pt-10 flex-1 flex flex-col">
              <h3 className="font-extrabold text-xl text-gray-800 mb-1 line-clamp-2">{hw.title || "Untitled Assignment"}</h3>
              <p className="text-sm font-bold text-blue-600 mb-3">{hw.subject || "General"}</p>

              <p className="text-sm text-gray-500 mb-4 line-clamp-3 leading-relaxed flex-1 whitespace-pre-wrap">
                {hw.description || "No description provided."}
              </p>

              {(hw.link || hw.code || hw.attachmentName) && (
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {hw.link && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md">
                      <Link2 size={10} /> Link
                    </span>
                  )}
                  {hw.code && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md">
                      <Code2 size={10} /> {hw.codeLanguage || "Code"}
                    </span>
                  )}
                  {hw.attachmentName && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-md">
                      <Paperclip size={10} /> File
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-2 mb-6">
                <div className="flex items-center gap-2 text-xs font-medium text-gray-500 bg-gray-50 p-2 rounded-lg">
                  <Calendar size={14} className="text-gray-400" />
                  <span>Issued: {hw.date || "-"}</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-orange-600 bg-orange-50 p-2 rounded-lg">
                  <Clock size={14} className="text-orange-500" />
                  <span>Due: {hw.dueDate || "Not set"}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-auto pt-4 border-t border-gray-100">
                <button
                  onClick={() => setActiveHomework(hw)}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-teal-500 text-white py-2.5 rounded-xl font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-95 transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  View Details <ChevronRight size={16} />
                </button>
                <button
                  onClick={() => setPendingDeleteId(hw.id)}
                  className="p-2.5 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                  title="Delete Assignment"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredHomeworkList.length === 0 && (
          <div className="col-span-full bg-white rounded-3xl p-12 text-center shadow-sm border border-gray-100 flex flex-col items-center justify-center min-h-[300px]">
            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
              <FileText size={40} className="text-gray-300" />
            </div>
            <h3 className="text-xl font-bold text-gray-700">No assignments found</h3>
            <p className="text-gray-500 mt-2 max-w-md">There are no active assignments for this class. Click 'New' to create one.</p>
          </div>
        )}
      </div>
    </div>
  );
}
