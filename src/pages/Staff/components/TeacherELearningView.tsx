import React, { useState, useEffect, useMemo } from "react";
import {
  Youtube,
  FileText,
  Plus,
  Trash2,
  ExternalLink,
  FolderOpen,
  BookOpen,
  Search,
} from "lucide-react";
import {
  getYoutubeLinks,
  addYoutubeLink,
  deleteYoutubeLink,
  getCourseMaterials,
  saveCourseMaterials,
  deleteCourseMaterial,
  addNotification,
  isGradeMatching,
  areSubjectsMatching,
} from "../../../lib/db";
import {
  DEFAULT_ELEARNING_TERMS,
  normalizeTermLabel,
  getTermDisplayLabel,
  getItemTerm,
  compareLessonsByNumberAndCreatedDate,
  sortFolderNamesByNumberAndCreatedDate,
  getFolderStableCreatedTime,
} from "../../../lib/lessonOrder";
import {
  normalizeAssignedClasses,
  isSafeHttpUrl,
} from "../../../lib/teacherAssignments";

interface TeacherELearningViewProps {
  staff: any;
}

const resolveFolderCreatedAt = (
  items: any[],
  folderName: string,
  grade: string,
  isPublic: boolean,
  fallbackIso: string
): string => {
  const cleanFolder = folderName.trim().toLowerCase();
  const matching = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item) return false;
    if (Boolean(item.isPublic) !== isPublic) return false;
    if (!isGradeMatching(item.grade, grade)) return false;
    return String(item.folder || "").trim().toLowerCase() === cleanFolder;
  });
  const earliestMs = getFolderStableCreatedTime(matching);
  return earliestMs > 0 ? new Date(earliestMs).toISOString() : fallbackIso;
};

export default function TeacherELearningView({ staff }: TeacherELearningViewProps) {
  const assignments = useMemo(() => normalizeAssignedClasses(staff), [staff]);

  const assignedGrades = useMemo(
    () => Array.from(new Set(assignments.map((a) => a.grade))),
    [assignments]
  );

  const [selectedGrade, setSelectedGrade] = useState<string>("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [subTab, setSubTab] = useState<"youtube" | "pdf">("youtube");

  const [youtubeLinks, setYoutubeLinks] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // YouTube form
  const [ytForm, setYtForm] = useState({
    term: DEFAULT_ELEARNING_TERMS[0],
    customTerm: "",
    folder: "",
    newFolder: "",
    title: "",
    link: "",
  });

  // PDF / Material form
  const [pdfForm, setPdfForm] = useState({
    title: "",
    link: "",
  });

  const subjectsForGrade = useMemo(() => {
    if (!selectedGrade) return [];
    return Array.from(
      new Set(
        assignments
          .filter((a) => isGradeMatching(a.grade, selectedGrade))
          .map((a) => a.subject)
      )
    );
  }, [assignments, selectedGrade]);

  useEffect(() => {
    if (assignedGrades.length > 0 && (!selectedGrade || !assignedGrades.includes(selectedGrade))) {
      setSelectedGrade(assignedGrades[0]);
    }
  }, [assignedGrades, selectedGrade]);

  useEffect(() => {
    if (subjectsForGrade.length > 0 && (!selectedSubject || !subjectsForGrade.includes(selectedSubject))) {
      setSelectedSubject(subjectsForGrade[0]);
    }
  }, [subjectsForGrade, selectedSubject]);

  const loadContent = async () => {
    setLoading(true);
    try {
      const [yt, mats] = await Promise.all([
        getYoutubeLinks(),
        getCourseMaterials(),
      ]);
      setYoutubeLinks(Array.isArray(yt) ? yt : []);
      setMaterials(Array.isArray(mats) ? mats : []);
    } catch (err) {
      console.warn("Failed to load e-learning content:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContent();
    const onDbUpdate = (e: any) => {
      const key = e.detail?.key;
      if (!key || key === "youtubeLinks" || key === "courseMaterials") {
        loadContent();
      }
    };
    window.addEventListener("db_updated", onDbUpdate);
    return () => window.removeEventListener("db_updated", onDbUpdate);
  }, []);

  const scopedYoutubeLinks = useMemo(() => {
    if (!selectedGrade || !selectedSubject) return [];
    const filtered = youtubeLinks.filter((item) => {
      if (!item || item.isPublic) return false;
      if (!isGradeMatching(item.grade, selectedGrade)) return false;
      const itemSubs = Array.isArray(item.subjects) && item.subjects.length > 0
        ? item.subjects
        : item.subject
          ? [item.subject]
          : [];
      const subjectMatch = itemSubs.some((s: string) =>
        areSubjectsMatching(selectedSubject, String(s))
      );
      if (!subjectMatch) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          String(item.title || "").toLowerCase().includes(q) ||
          String(item.folder || "").toLowerCase().includes(q) ||
          String(item.term || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
    return [...filtered].sort(compareLessonsByNumberAndCreatedDate);
  }, [youtubeLinks, selectedGrade, selectedSubject, searchQuery]);

  const existingFolders = useMemo(() => {
    const names = Array.from(
      new Set<string>(
        scopedYoutubeLinks
          .map((item) => String(item.folder || "").trim())
          .filter(Boolean)
      )
    );
    return sortFolderNamesByNumberAndCreatedDate(names, scopedYoutubeLinks);
  }, [scopedYoutubeLinks]);

  const scopedMaterials = useMemo(() => {
    if (!selectedGrade || !selectedSubject) return [];
    const filtered = materials.filter((item) => {
      if (!item) return false;
      if (!isGradeMatching(item.grade, selectedGrade)) return false;
      if (!areSubjectsMatching(selectedSubject, String(item.subject || ""))) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return String(item.title || "").toLowerCase().includes(q);
      }
      return true;
    });
    return [...filtered].sort(compareLessonsByNumberAndCreatedDate);
  }, [materials, selectedGrade, selectedSubject, searchQuery]);

  const handleAddYoutube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGrade || !selectedSubject) return;

    const cleanTitle = ytForm.title.trim();
    const cleanLink = ytForm.link.trim();
    const finalFolder = (ytForm.newFolder.trim() || ytForm.folder.trim() || "பொதுப் பாடம்");
    const finalTerm = normalizeTermLabel(ytForm.customTerm.trim() || ytForm.term);

    if (!cleanTitle || !cleanLink) {
      alert("தலைப்பு மற்றும் YouTube இணைப்பை உள்ளிடவும்! (Title & Link required)");
      return;
    }
    if (!isSafeHttpUrl(cleanLink)) {
      alert("சரியான https:// அல்லது http:// YouTube இணைப்பை உள்ளிடவும்.");
      return;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const lockedFolderCreatedAt = resolveFolderCreatedAt(
        youtubeLinks,
        finalFolder,
        selectedGrade,
        false,
        nowIso
      );
      const newLink = {
        id: Date.now().toString(),
        grade: selectedGrade,
        isPublic: false,
        subject: selectedSubject,
        subjects: [selectedSubject],
        folder: finalFolder,
        term: finalTerm,
        folderCreatedAt: lockedFolderCreatedAt,
        title: cleanTitle,
        link: cleanLink,
        createdAt: nowIso,
        date: nowIso,
        addedByStaffId: staff.id,
        addedByStaffName: staff.name,
      };

      const updated = await addYoutubeLink(newLink);
      setYoutubeLinks(updated);

      await addNotification({
        grade: selectedGrade,
        subject: selectedSubject,
        subjects: [selectedSubject],
        title: "புதிய வீடியோ பாடம்!",
        message: `${selectedSubject}${finalTerm ? ` (${finalTerm})` : ""}: ${cleanTitle} வீடியோ ${staff.name} அவர்களால் சேர்க்கப்பட்டுள்ளது.`,
        type: "youtube",
        createdAt: nowIso,
      });

      setYtForm((prev) => ({ ...prev, title: "", link: "", newFolder: "", folder: finalFolder }));
      alert("YouTube வீடியோ இணைப்பு வெற்றிகரமாகச் சேர்க்கப்பட்டது!");
    } catch (err: any) {
      alert("வீடியோ சேர்ப்பதில் பிழை: " + (err?.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteYoutube = async (item: any) => {
    if (!window.confirm(`"${item.title}" வீடியோ இணைப்பை நீக்க விரும்புகிறீர்களா?`)) return;
    try {
      const updated = await deleteYoutubeLink(item.id);
      setYoutubeLinks(updated);
    } catch (err: any) {
      alert("நீக்குவதில் பிழை: " + (err?.message || err));
    }
  };

  const handleAddPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGrade || !selectedSubject) return;

    const cleanTitle = pdfForm.title.trim();
    const cleanLink = pdfForm.link.trim();

    if (!cleanTitle || !cleanLink) {
      alert("PDF தலைப்பு மற்றும் இணைப்பை உள்ளிடவும்! (Title & Link required)");
      return;
    }
    if (!isSafeHttpUrl(cleanLink)) {
      alert("சரியான https:// அல்லது http:// PDF / Google Drive இணைப்பை உள்ளிடவும்.");
      return;
    }

    setSaving(true);
    try {
      const nowMs = Date.now();
      const newItem = {
        id: nowMs.toString() + Math.random().toString().slice(2, 5),
        grade: selectedGrade,
        subject: selectedSubject,
        title: cleanTitle,
        link: cleanLink,
        createdAt: nowMs,
        addedByStaffId: staff.id,
        addedByStaffName: staff.name,
      };
      const latest = await getCourseMaterials();
      const updated = [...(Array.isArray(latest) ? latest : []), newItem];
      await saveCourseMaterials(updated);
      setMaterials(updated);

      await addNotification({
        grade: selectedGrade,
        subject: selectedSubject,
        subjects: [selectedSubject],
        title: "புதிய PDF / பாடக்குறிப்பு!",
        message: `${selectedSubject}: ${cleanTitle} பாடக்குறிப்பு ${staff.name} அவர்களால் சேர்க்கப்பட்டுள்ளது.`,
        type: "course_material",
        createdAt: new Date(nowMs).toISOString(),
      });

      setPdfForm({ title: "", link: "" });
      alert("PDF / Course Material வெற்றிகரமாகச் சேர்க்கப்பட்டது!");
    } catch (err: any) {
      alert("PDF சேர்ப்பதில் பிழை: " + (err?.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePdf = async (item: any) => {
    if (!window.confirm(`"${item.title}" PDF இணைப்பை நீக்க விரும்புகிறீர்களா?`)) return;
    try {
      const updated = await deleteCourseMaterial(item.id, materials);
      setMaterials(updated || []);
    } catch (err: any) {
      alert("நீக்குவதில் பிழை: " + (err?.message || err));
    }
  };

  if (assignments.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center max-w-2xl mx-auto">
        <BookOpen size={40} className="mx-auto text-gray-300 mb-3" />
        <h3 className="text-lg font-bold text-gray-800">பாடங்களும் தரங்களும் ஒதுக்கப்படவில்லை</h3>
        <p className="text-sm text-gray-500 mt-1">
          நிர்வாகி (Admin) உங்களுக்குப் பாடங்களையும் தரங்களையும் (Grade &amp; Subject) ஒதுக்கிய பின்னரே YouTube மற்றும் PDF இணைப்புகளைச் சேர்க்க முடியும்.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header Notice */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
        <h2 className="text-xl font-black text-gray-900">E-Learning (YouTube &amp; PDF)</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          உங்களுக்கு ஒதுக்கப்பட்ட தரங்களுக்கும் பாடங்களுக்கும் மட்டும் Recording YouTube இணைப்புகளையும் PDF குறிப்புகளையும் சேர்க்கலாம்.
        </p>
      </div>

      {/* Grade & Subject Selector */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            1. தரம் தேர்வு செய்க (Select Grade)
          </label>
          <div className="flex flex-wrap gap-2">
            {assignedGrades.map((grade) => (
              <button
                key={grade}
                onClick={() => setSelectedGrade(grade)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                  selectedGrade === grade
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                    : "bg-gray-50 text-gray-700 border-gray-200 hover:border-blue-300"
                }`}
              >
                {grade}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            2. பாடம் தேர்வு செய்க (Select Subject)
          </label>
          <div className="flex flex-wrap gap-2">
            {subjectsForGrade.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubject(sub)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                  selectedSubject === sub
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-300"
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
          <div className="flex gap-2">
            <button
              onClick={() => setSubTab("youtube")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                subTab === "youtube"
                  ? "bg-red-600 text-white shadow-sm"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <Youtube size={16} />
              YouTube வீடியோ ({scopedYoutubeLinks.length})
            </button>
            <button
              onClick={() => setSubTab("pdf")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                subTab === "pdf"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <FileText size={16} />
              PDF / Course Materials ({scopedMaterials.length})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="தேடு..."
              className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
            />
          </div>
        </div>
      </div>

      {/* Content Area */}
      {subTab === "youtube" ? (
        <div className="space-y-6">
          <form
            onSubmit={handleAddYoutube}
            className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4"
          >
            <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
              <Plus size={16} className="text-red-600" />
              புதிய YouTube Recording இணைப்பு சேர் ({selectedGrade} • {selectedSubject})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">தவணை (Term)</label>
                <select
                  value={ytForm.term}
                  onChange={(e) => setYtForm({ ...ytForm, term: e.target.value })}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
                >
                  {DEFAULT_ELEARNING_TERMS.map((t) => (
                    <option key={t} value={t}>{getTermDisplayLabel(t)}</option>
                  ))}
                  <option value="தவணை 4">தவணை 4 (Term 4)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">
                  உள்ள கோப்புறை (Existing Folder)
                </label>
                <select
                  value={ytForm.folder}
                  onChange={(e) => setYtForm({ ...ytForm, folder: e.target.value })}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
                >
                  <option value="">-- புதிய கோப்புறை --</option>
                  {existingFolders.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">
                  அல்லது புதிய கோப்புறை பெயர் (New Folder)
                </label>
                <input
                  type="text"
                  value={ytForm.newFolder}
                  onChange={(e) => setYtForm({ ...ytForm, newFolder: e.target.value })}
                  placeholder="எ.கா: 01. இலக்கணம்"
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">வீடியோ தலைப்பு *</label>
                <input
                  type="text"
                  required
                  value={ytForm.title}
                  onChange={(e) => setYtForm({ ...ytForm, title: e.target.value })}
                  placeholder="எ.கா: பாடம் 01 - அறிமுகம்"
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-gray-600 mb-1">YouTube இணைப்பு (URL) *</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={ytForm.link}
                    onChange={(e) => setYtForm({ ...ytForm, link: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50 shrink-0"
                  >
                    {saving ? "சேர்க்கப்படுகிறது..." : "சேர் (Add)"}
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
              <FolderOpen size={16} className="text-red-500" />
              சேர்க்கப்பட்ட வீடியோக்கள் ({scopedYoutubeLinks.length})
            </h3>
            {loading ? (
              <p className="text-xs text-gray-500 py-6 text-center">ஏற்றப்படுகிறது...</p>
            ) : scopedYoutubeLinks.length === 0 ? (
              <p className="text-xs text-gray-500 py-8 text-center border border-dashed border-gray-200 rounded-xl">
                {selectedGrade} • {selectedSubject} பாடத்திற்கு இன்னும் வீடியோக்கள் சேர்க்கப்படவில்லை.
              </p>
            ) : (
              <div className="space-y-2.5">
                {scopedYoutubeLinks.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-gray-200 hover:border-red-200 bg-gray-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-gray-900">{item.title}</span>
                        {getItemTerm(item) && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[10px] font-bold">
                            {getItemTerm(item)}
                          </span>
                        )}
                        {item.folder && (
                          <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[10px] font-bold">
                            {item.folder}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1 truncate">{item.link}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isSafeHttpUrl(item.link) && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-blue-700 text-xs font-bold hover:bg-blue-50"
                        >
                          <ExternalLink size={13} /> திற
                        </a>
                      )}
                      <button
                        onClick={() => handleDeleteYoutube(item)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleAddPdf}
            className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4"
          >
            <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
              <Plus size={16} className="text-indigo-600" />
              புதிய PDF / Course Material சேர் ({selectedGrade} • {selectedSubject})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">PDF தலைப்பு *</label>
                <input
                  type="text"
                  required
                  value={pdfForm.title}
                  onChange={(e) => setPdfForm({ ...pdfForm, title: e.target.value })}
                  placeholder="எ.கா: அலகு 01 - பயிற்சித்தாள் PDF"
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-gray-600 mb-1">PDF / Google Drive இணைப்பு (URL) *</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={pdfForm.link}
                    onChange={(e) => setPdfForm({ ...pdfForm, link: e.target.value })}
                    placeholder="https://drive.google.com/..."
                    className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50 shrink-0"
                  >
                    {saving ? "சேர்க்கப்படுகிறது..." : "சேர் (Add)"}
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
              <FileText size={16} className="text-indigo-600" />
              சேர்க்கப்பட்ட PDF குறிப்புகள் ({scopedMaterials.length})
            </h3>
            {loading ? (
              <p className="text-xs text-gray-500 py-6 text-center">ஏற்றப்படுகிறது...</p>
            ) : scopedMaterials.length === 0 ? (
              <p className="text-xs text-gray-500 py-8 text-center border border-dashed border-gray-200 rounded-xl">
                {selectedGrade} • {selectedSubject} பாடத்திற்கு இன்னும் PDF குறிப்புகள் சேர்க்கப்படவில்லை.
              </p>
            ) : (
              <div className="space-y-2.5">
                {scopedMaterials.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-gray-200 hover:border-indigo-200 bg-gray-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-gray-900">{item.title}</p>
                      <p className="text-[11px] text-gray-500 mt-1 truncate">{item.link}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isSafeHttpUrl(item.link) && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-indigo-700 text-xs font-bold hover:bg-indigo-50"
                        >
                          <ExternalLink size={13} /> திற
                        </a>
                      )}
                      <button
                        onClick={() => handleDeletePdf(item)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
