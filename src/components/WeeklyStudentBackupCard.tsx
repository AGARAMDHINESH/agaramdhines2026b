import React, { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  Database,
  Download,
  RotateCcw,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from "lucide-react";
import {
  getWeeklyStudentBackupMeta,
  listWeeklyStudentBackups,
  createWeeklyStudentBackup,
  deleteWeeklyStudentBackup,
  restoreStudentsFromBackup,
  WEEKLY_BACKUP_INTERVAL_MS,
  WeeklyStudentBackupMeta,
  WeeklyStudentBackupDoc,
} from "../lib/db";

export default function WeeklyStudentBackupCard() {
  const [meta, setMeta] = useState<WeeklyStudentBackupMeta | null>(null);
  const [backups, setBackups] = useState<WeeklyStudentBackupDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [m, list] = await Promise.all([
        getWeeklyStudentBackupMeta(),
        listWeeklyStudentBackups(),
      ]);
      setMeta(m);
      setBackups(list);
    } catch (e) {
      console.warn("Failed to load weekly backups:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBackupNow = async () => {
    setCreating(true);
    setStatusMsg(null);
    try {
      const created = await createWeeklyStudentBackup("manual");
      if (created) {
        setStatusMsg({
          type: "ok",
          text: `இன்றைய மாணவர் காப்புப்பிரதி வெற்றிகரமாக சேமிக்கப்பட்டது! (${created.totalStudents} மாணவர்கள்)`,
        });
        await loadData();
      } else {
        setStatusMsg({
          type: "err",
          text: "காப்புப்பிரதி எடுக்க முடியவில்லை. இணைய இணைப்பைச் சரிபார்க்கவும்.",
        });
      }
    } catch (err: any) {
      setStatusMsg({
        type: "err",
        text: err?.message || "காப்புப்பிரதி எடுப்பதில் பிழை.",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadJson = (snap: WeeklyStudentBackupDoc) => {
    const payload = {
      system: "Agaram Dhines Online Academy",
      type: "weekly_student_backup",
      backupId: snap.id,
      weekKey: snap.weekKey,
      createdAt: snap.createdAtIso,
      createdAtFormatted: snap.createdAtFormatted,
      totalStudents: snap.totalStudents,
      gradeCounts: snap.gradeCounts,
      data: {
        students: snap.students || [],
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agaram-students-backup-${snap.weekKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = async (snap: WeeklyStudentBackupDoc) => {
    const firstOk = window.confirm(
      `இந்த காப்புப்பிரதியிலிருந்து (${snap.createdAtFormatted} — ${snap.totalStudents} மாணவர்கள்) மாணவர் பட்டியலை மீட்டமைக்க விரும்புகிறீர்களா?\n\nஇது தற்போதைய மாணவர் பட்டியலை இந்த Backup-க்கு மாற்றும்.`
    );
    if (!firstOk) return;
    const secondOk = window.confirm(
      `மீண்டும் உறுதிப்படுத்தவும்: "${snap.totalStudents} மாணவர்கள்" கொண்ட ${snap.weekKey} Backup-ஐ மீட்டமைக்கவா?`
    );
    if (!secondOk) return;

    setRestoringId(snap.id);
    setStatusMsg(null);
    try {
      const restored = await restoreStudentsFromBackup(snap.students || []);
      setStatusMsg({
        type: "ok",
        text: `வெற்றிகரமாக மீட்டமைக்கப்பட்டது! மொத்தம் ${restored.length} மாணவர்கள் இப்போது உள்ளன.`,
      });
      await loadData();
    } catch (err: any) {
      setStatusMsg({
        type: "err",
        text: err?.message || "மீட்டமைப்பதில் பிழை ஏற்பட்டது.",
      });
    } finally {
      setRestoringId(null);
    }
  };

  const handleDelete = async (snap: WeeklyStudentBackupDoc) => {
    const ok = window.confirm(
      `"${snap.createdAtFormatted}" (${snap.totalStudents} மாணவர்கள்) காப்புப்பிரதியை நீக்க விரும்புகிறீர்களா?`
    );
    if (!ok) return;
    try {
      await deleteWeeklyStudentBackup(snap.id);
      setBackups((prev) => prev.filter((b) => b.id !== snap.id));
    } catch (err: any) {
      setStatusMsg({ type: "err", text: err?.message || "நீக்குவதில் பிழை." });
    }
  };

  const nextBackupFormatted = meta?.lastBackupAt
    ? new Date(meta.lastBackupAt + WEEKLY_BACKUP_INTERVAL_MS).toLocaleDateString("en-GB")
    : "அடுத்த முறை திறக்கும்போது தானாகவே";

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-emerald-200 p-6 md:p-8 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">
              மாணவர் தரவு பாதுகாப்பு & வாராந்திர தானியங்கி Backup
            </h3>
          </div>
          <p className="text-xs text-gray-600 mt-1">
            ஆசிரியர் நேரடியாக மாற்றாமல் அல்லது நீக்காமல் எந்த மாணவர் தரவும், எண்ணிக்கையும் ஒருபோதும் தானாக மாறாது. ஒவ்வொரு 7 நாட்களுக்கும் ஒருமுறை தானியங்கி Cloud Backup எடுக்கப்படும்.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBackupNow}
          disabled={creating}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
        >
          {creating ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Database className="w-4 h-4" />
          )}
          {creating ? "Backup எடுக்கப்படுகிறது..." : "இப்போதே Backup எடு"}
        </button>
      </div>

      {/* Strict Lock Status Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3.5">
          <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>தரவு பாதுகாப்பு பூட்டு (Active)</span>
          </div>
          <p className="text-[11px] text-emerald-700 mt-1">
            பழைய cache overwrite நிரந்தரமாகத் தடுக்கப்பட்டது.
          </p>
        </div>

        <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3.5">
          <div className="flex items-center gap-2 text-indigo-800 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>கடைசி Backup</span>
          </div>
          <p className="text-[11px] text-indigo-700 mt-1 font-medium">
            {meta?.lastBackupFormatted
              ? `${meta.lastBackupFormatted} (${meta.lastStudentCount} மாணவர்கள்)`
              : "இன்னும் எடுக்கப்படவில்லை"}
          </p>
        </div>

        <div className="rounded-xl bg-amber-50 border border-amber-100 p-3.5">
          <div className="flex items-center gap-2 text-amber-800 text-xs font-bold">
            <Clock className="w-4 h-4" />
            <span>அடுத்த தானியங்கி Backup</span>
          </div>
          <p className="text-[11px] text-amber-700 mt-1 font-medium">
            {nextBackupFormatted} (7 நாட்களுக்கு ஒருமுறை)
          </p>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 p-3 rounded-xl text-xs font-medium border ${
            statusMsg.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {statusMsg.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Weekly Backup History Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
            சேமிக்கப்பட்ட வாராந்திர Backup பட்டியல் (கடைசி 16 வாரங்கள்)
          </h4>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            புதுப்பி
          </button>
        </div>

        {loading ? (
          <div className="text-center py-6 text-xs text-gray-500">ஏற்றப்படுகிறது...</div>
        ) : backups.length === 0 ? (
          <div className="text-center py-6 text-xs text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-200">
            இன்னும் வாராந்திர Backup இல்லை. மேலே உள்ள <b>“இப்போதே Backup எடு”</b> பொத்தானை அழுத்தவும்.
          </div>
        ) : (
          <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
            {backups.map((snap) => {
              const gradeEntries = Object.entries(snap.gradeCounts || {}).sort(([a], [b]) =>
                a.localeCompare(b)
              );
              const triggerLabel =
                snap.trigger === "manual"
                  ? "Manual"
                  : snap.trigger === "cron"
                  ? "Weekly Cron"
                  : "Auto";
              return (
                <div
                  key={snap.id}
                  className="p-3.5 bg-white hover:bg-gray-50 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-xs font-bold text-gray-900">
                        {snap.createdAtFormatted}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        {snap.totalStudents} மாணவர்கள்
                      </span>
                      <span className="text-[10px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                        {triggerLabel}
                      </span>
                    </div>
                    {gradeEntries.length > 0 && (
                      <p className="text-[11px] text-gray-500 mt-1 truncate">
                        {gradeEntries.map(([g, c]) => `${g}: ${c}`).join(" • ")}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownloadJson(snap)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-semibold cursor-pointer"
                      title="Download JSON"
                    >
                      <Download className="w-3.5 h-3.5" />
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRestore(snap)}
                      disabled={restoringId === snap.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {restoringId === snap.id ? "மீட்டமைக்கிறது..." : "மீட்டமை"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(snap)}
                      className="inline-flex items-center p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      title="நீக்கு"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
