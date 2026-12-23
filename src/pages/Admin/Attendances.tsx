import React, { useState, useEffect, useMemo } from "react";
import {
  getStudents,
  getAttendance,
  upsertAttendanceRecord,
  saveAttendance,
  getStaffs,
  getStaffAttendance,
  getZoomLinks,
  getTimeTable,
  getLocalDateKey,
  normalizeAttendanceDate,
  isGradeMatching
} from "../../lib/db";
import { areRollNumbersMatching } from "../../lib/rollUtils";
import { Calendar, Users, CheckCircle, XCircle, Clock, AlertCircle, FileText, LogOut } from "lucide-react";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function Attendances() {
  const [activeTab, setActiveTab] = useState<"students" | "staffs">("students");

  const [students, setStudents] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [zoomLinks, setZoomLinks] = useState<any[]>([]);
  const [timetable, setTimetable] = useState<any[]>([]);

  const [staffs, setStaffs] = useState<any[]>([]);
  const [staffAttendance, setStaffAttendance] = useState<any[]>([]);
  const [showReport, setShowReport] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const GRADES = [
    "தரம் 01", "தரம் 02", "தரம் 03", "தரம் 04", "தரம் 05",
    "தரம் 06", "தரம் 07", "தரம் 08", "தரம் 09", "தரம் 10",
    "தரம் 11", "தரம் 12", "தரம் 13"
  ];

  const [selectedGrade, setSelectedGrade] = useState("தரம் 10");
  const [date, setDate] = useState(() => getLocalDateKey());

  const loadData = async () => {
    const [stuData, attData, stfData, stfAttData, zoomData, ttData] = await Promise.all([
      getStudents(),
      getAttendance(),
      getStaffs(),
      getStaffAttendance(),
      getZoomLinks().catch(() => []),
      getTimeTable().catch(() => [])
    ]);
    setStudents(Array.isArray(stuData) ? stuData : []);
    setAttendance(Array.isArray(attData) ? attData : []);
    setStaffs(Array.isArray(stfData) ? stfData : []);
    setStaffAttendance(Array.isArray(stfAttData) ? stfAttData : []);
    setZoomLinks(Array.isArray(zoomData) ? zoomData : []);
    setTimetable(Array.isArray(ttData) ? ttData : []);
  };

  useEffect(() => {
    loadData();

    const handleDbUpdate = (e: any) => {
      const key = e.detail?.key;
      if (!key || ['attendance', 'students', 'staffs', 'staffAttendance', 'zoomLinks', 'timetable'].includes(key)) {
        loadData();
      }
    };
    window.addEventListener('db_updated', handleDbUpdate);
    return () => window.removeEventListener('db_updated', handleDbUpdate);
  }, []);

  const filteredStudents = useMemo(() => {
    return students
      .filter(s => s && isGradeMatching(s.grade, selectedGrade))
      .sort((a, b) => {
        const ra = String(a.rollNo || a.username || a.name || '');
        const rb = String(b.rollNo || b.username || b.name || '');
        return ra.localeCompare(rb, undefined, { numeric: true, sensitivity: 'base' });
      });
  }, [students, selectedGrade]);

  const findStudentRecordForDate = (student: any, targetDate: string) => {
    const dateKey = normalizeAttendanceDate(targetDate);
    return attendance.find((a: any) => {
      if (!a) return false;
      if (normalizeAttendanceDate(a.date) !== dateKey) return false;
      const aId = String(a.studentId || '').trim();
      const sId = String(student?.id || '').trim();
      const sAltId = String(student?.student_id || '').trim();
      if (sId && aId === sId) return true;
      if (sAltId && aId === sAltId) return true;
      if (student?.rollNo && a.rollNo && areRollNumbersMatching(a.rollNo, student.rollNo)) return true;
      return false;
    });
  };

  // Determines whether a given date (<= today) counts as a class day for auto-absent marking
  const isClassDayForGrade = (targetDate: string): boolean => {
    const todayKey = getLocalDateKey();
    if (targetDate > todayKey) return false;

    // 1. Any student in this grade already has an attendance mark on this date
    const hasGradeRecord = filteredStudents.some(s => !!findStudentRecordForDate(s, targetDate));
    if (hasGradeRecord) return true;

    // 2. Active Zoom class scheduled for this grade on this date
    const hasZoomOnDate = zoomLinks.some(z => {
      if (!z || !isGradeMatching(z.grade, selectedGrade)) return false;
      const zDate = normalizeAttendanceDate(z.datetime || z.createdAt);
      return zDate === targetDate;
    });
    if (hasZoomOnDate) return true;

    // 3. Scheduled timetable class exists for this grade on this weekday
    const [y, m, d] = targetDate.split('-').map(Number);
    if (y && m && d) {
      const dayName = DAY_NAMES[new Date(y, m - 1, d).getDay()];
      const hasTimetableClass = timetable.some(t =>
        t && isGradeMatching(t.grade, selectedGrade) &&
        String(t.day || '').trim().toLowerCase() === dayName.toLowerCase()
      );
      if (hasTimetableClass) return true;
    }

    return false;
  };

  const handleMarkAttendance = async (student: any, status: "Present" | "Absent" | "Leave" | "Late") => {
    const existing = findStudentRecordForDate(student, date);
    const nowIso = new Date().toISOString();

    const updatedList = await upsertAttendanceRecord({
      id: existing?.id || `${student.id}_${date}`,
      studentId: String(student.id),
      studentName: student.name,
      rollNo: student.rollNo || student.username || "",
      grade: selectedGrade,
      date,
      status,
      isPresent: status === "Present" || status === "Late",
      isLate: status === "Late",
      leftEarly: status === "Leave" ? (existing?.leftEarly ?? false) : false,
      joinedAt: (status === "Present" || status === "Late") ? (existing?.joinedAt || nowIso) : existing?.joinedAt,
      source: "admin"
    });

    setAttendance(updatedList);
    setStatusMessage(`${student.name} — ${status} (${date}) சேமிக்கப்பட்டது`);
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleSaveAutoAbsentsForDate = async () => {
    if (filteredStudents.length === 0) return;
    setIsSaving(true);
    try {
      const unmarked = filteredStudents.filter(s => !findStudentRecordForDate(s, date));
      if (unmarked.length === 0) {
        setStatusMessage("இந்தத் திகதியில் அனைத்து மாணவர்களும் ஏற்கனவே குறிக்கப்பட்டுள்ளனர்.");
        setTimeout(() => setStatusMessage(null), 3000);
        return;
      }
      const nowIso = new Date().toISOString();
      const newRecords = unmarked.map(student => ({
        id: `${student.id}_${date}`,
        studentId: String(student.id),
        studentName: student.name,
        rollNo: student.rollNo || student.username || "",
        grade: selectedGrade,
        date,
        status: "Absent",
        isPresent: false,
        isLate: false,
        autoAbsent: true,
        source: "auto-absent",
        updatedAt: nowIso
      }));
      const merged = [...attendance, ...newRecords];
      await saveAttendance(merged);
      const fresh = await getAttendance();
      setAttendance(fresh);
      setStatusMessage(`${unmarked.length} மாணவர்கள் Absent (Auto) என நிரந்தரமாக சேமிக்கப்பட்டனர்.`);
      setTimeout(() => setStatusMessage(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const isSelectedDateClassDay = useMemo(() => isClassDayForGrade(date), [date, filteredStudents, zoomLinks, timetable, attendance, selectedGrade]);

  const dailySummary = useMemo(() => {
    let present = 0;
    let late = 0;
    let leave = 0;
    let absent = 0;
    let leftEarly = 0;

    filteredStudents.forEach(student => {
      const rec = findStudentRecordForDate(student, date);
      if (rec) {
        if (rec.status === "Present") present++;
        else if (rec.status === "Late") { present++; late++; }
        else if (rec.status === "Leave") leave++;
        else if (rec.status === "Absent") absent++;
        if (rec.leftEarly) leftEarly++;
      } else if (isSelectedDateClassDay) {
        absent++;
      }
    });

    return { present, late, leave, absent, leftEarly };
  }, [filteredStudents, attendance, date, isSelectedDateClassDay]);

  const formatJoinTime = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderMonthlyReport = () => {
    if (!showReport) return null;

    const [yearStr, monthStr] = date.split('-');
    const yearNum = parseInt(yearStr, 10) || new Date().getFullYear();
    const monthNum = parseInt(monthStr, 10) || (new Date().getMonth() + 1);
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const monthTitle = new Date(yearNum, monthNum - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
    const todayKey = getLocalDateKey();

    const activeDayFlags = days.map(day => {
      const dKey = `${yearStr}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return dKey <= todayKey && isClassDayForGrade(dKey);
    });

    return (
      <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-7xl w-full max-h-[90vh] overflow-hidden flex flex-col">
          <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
            <div>
              <h3 className="font-bold text-gray-800 text-lg">
                Monthly Attendance Report - {selectedGrade} ({monthTitle})
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Student Name & Roll Number • Auto-Absent for missed class days • Late & Left Early tracked
              </p>
            </div>
            <button onClick={() => setShowReport(false)} className="p-2 text-gray-500 hover:bg-gray-200 rounded-lg transition-colors">
              <XCircle size={24} />
            </button>
          </div>

          <div className="p-4 overflow-auto flex-1">
            <table className="w-full text-left border-collapse min-w-max">
              <thead>
                <tr className="bg-gray-100 text-gray-700 text-xs font-bold uppercase tracking-wider">
                  <th className="p-3 border border-gray-200 sticky left-0 bg-gray-100 z-20 min-w-[160px]">Student Name</th>
                  <th className="p-3 border border-gray-200 sticky left-[160px] bg-gray-100 z-20 min-w-[100px]">Roll No</th>
                  {days.map(day => (
                    <th key={day} className="p-2 border border-gray-200 text-center w-9">{day}</th>
                  ))}
                  <th className="p-2 border border-gray-200 text-center bg-emerald-50 text-emerald-800">P</th>
                  <th className="p-2 border border-gray-200 text-center bg-orange-50 text-orange-800">Late</th>
                  <th className="p-2 border border-gray-200 text-center bg-amber-50 text-amber-800">L</th>
                  <th className="p-2 border border-gray-200 text-center bg-rose-50 text-rose-800">A</th>
                </tr>
              </thead>
              <tbody className="text-gray-800 text-sm">
                {filteredStudents.map(student => {
                  let pCount = 0;
                  let lateCount = 0;
                  let leaveCount = 0;
                  let absentCount = 0;

                  const dayCells = days.map((day, idx) => {
                    const currentDate = `${yearStr}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const record = findStudentRecordForDate(student, currentDate);
                    let statusText = "-";
                    let statusColor = "text-gray-300";
                    let tooltip = "";

                    if (record) {
                      const isLate = record.status === "Late" || record.isLate;
                      const isLeftEarly = !!record.leftEarly;

                      if (record.status === "Present" && !isLate) {
                        pCount++;
                        statusText = isLeftEarly ? "P*" : "P";
                        statusColor = isLeftEarly ? "text-amber-700 bg-amber-50/70 font-bold" : "text-emerald-700 bg-emerald-50/60 font-bold";
                        tooltip = `Present${record.joinedAt ? ` at ${formatJoinTime(record.joinedAt)}` : ''}${isLeftEarly ? ` • Left Early (${record.durationMinutes || 0}m)` : ''}`;
                      } else if (isLate) {
                        pCount++;
                        lateCount++;
                        statusText = "P/T";
                        statusColor = "text-orange-700 bg-orange-50/70 font-bold text-[11px]";
                        tooltip = `Present + Late${record.lateMinutes ? ` (+${record.lateMinutes}m)` : ''}${record.joinedAt ? ` at ${formatJoinTime(record.joinedAt)}` : ''}${isLeftEarly ? ` • Left Early (${record.durationMinutes || 0}m)` : ''}`;
                      } else if (record.status === "Leave") {
                        leaveCount++;
                        statusText = "L";
                        statusColor = "text-amber-700 bg-amber-50/70 font-bold";
                        tooltip = "Leave";
                      } else if (record.status === "Absent") {
                        absentCount++;
                        statusText = "A";
                        statusColor = "text-rose-700 bg-rose-50/60 font-bold";
                        tooltip = record.autoAbsent ? "Auto-Absent (Zoom லிங்க் கிளிக் செய்யவில்லை)" : "Absent";
                      }

                      if (isLeftEarly && record.status !== "Leave") {
                        leaveCount++;
                      }
                    } else if (activeDayFlags[idx]) {
                      absentCount++;
                      statusText = "A";
                      statusColor = "text-rose-500 bg-rose-50/40 font-semibold";
                      tooltip = "Auto-Absent (வகுப்பில் இணையவில்லை)";
                    }

                    return (
                      <td key={day} title={tooltip} className={`p-1.5 border border-gray-200 text-center whitespace-nowrap ${statusColor}`}>
                        {statusText}
                      </td>
                    );
                  });

                  return (
                    <tr key={student.id} className="hover:bg-blue-50/40">
                      <td className="p-3 border border-gray-200 sticky left-0 bg-white z-10 font-bold text-gray-800">{student.name}</td>
                      <td className="p-3 border border-gray-200 sticky left-[160px] bg-white z-10 text-blue-700 font-bold">{student.rollNo || student.username || "N/A"}</td>
                      {dayCells}
                      <td className="p-2 border border-gray-200 text-center font-black text-emerald-700 bg-emerald-50/50">{pCount}</td>
                      <td className="p-2 border border-gray-200 text-center font-black text-orange-700 bg-orange-50/50">{lateCount}</td>
                      <td className="p-2 border border-gray-200 text-center font-black text-amber-700 bg-amber-50/50">{leaveCount}</td>
                      <td className="p-2 border border-gray-200 text-center font-black text-rose-700 bg-rose-50/50">{absentCount}</td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={days.length + 6} className="p-10 text-center text-gray-400 font-medium">
                      No students found for {selectedGrade}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="p-4 border-t border-gray-100 bg-gray-50 flex flex-wrap gap-4 text-xs sm:text-sm font-medium text-gray-700">
            <span className="flex items-center gap-1.5"><span className="text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded font-bold">P</span> = Present</span>
            <span className="flex items-center gap-1.5"><span className="text-orange-700 bg-orange-100 px-1.5 py-0.5 rounded font-bold">P/T</span> = Present + Late (&gt;15m)</span>
            <span className="flex items-center gap-1.5"><span className="text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-bold">P*</span> = Left Early (&lt;1h)</span>
            <span className="flex items-center gap-1.5"><span className="text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-bold">L</span> = Leave</span>
            <span className="flex items-center gap-1.5"><span className="text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded font-bold">A</span> = Absent / Auto-Absent</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-sky-50 to-emerald-50 p-4 sm:p-6">
      {renderMonthlyReport()}
      <div className="max-w-6xl mx-auto">
        <div className="bg-white/90 backdrop-blur-md rounded-3xl shadow-xl border border-white/70 overflow-hidden">

          {/* Header */}
          <div className="p-6 md:p-8 border-b border-gray-100 bg-gradient-to-r from-white/70 to-blue-50/40">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-teal-500 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
                  <Users className="text-white" size={28} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 tracking-tight">Attendance Portal</h2>
                  <p className="text-sm text-gray-500 font-medium">Manage daily records • Late (&gt;15m) • Left Early • Auto-Absent</p>
                </div>
              </div>

              <div className="flex bg-gray-100/80 p-1.5 rounded-2xl shadow-inner">
                <button
                  onClick={() => setActiveTab("students")}
                  className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all duration-300 ${activeTab === "students" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                >
                  Students
                </button>
                <button
                  onClick={() => setActiveTab("staffs")}
                  className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all duration-300 ${activeTab === "staffs" ? "bg-white text-teal-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                >
                  Staffs
                </button>
              </div>
            </div>
          </div>

          <div className="p-5 md:p-8">
            {activeTab === "students" ? (
              <>
                {/* Filters */}
                <div className="flex flex-col md:flex-row gap-4 md:gap-6 mb-6 bg-white/80 p-5 rounded-2xl border border-gray-100 shadow-sm items-stretch md:items-end">
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-gray-600 mb-2 uppercase tracking-wider">Select Class</label>
                    <select
                      value={selectedGrade}
                      onChange={(e) => setSelectedGrade(e.target.value)}
                      className="w-full border-2 border-blue-100 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-white font-medium text-gray-700 transition-all cursor-pointer"
                    >
                      {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-gray-600 mb-2 uppercase tracking-wider">Date</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Calendar size={18} className="text-blue-500" />
                      </div>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 border-2 border-blue-100 rounded-xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 bg-white font-medium text-gray-700 transition-all cursor-pointer"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleSaveAutoAbsentsForDate}
                      disabled={isSaving}
                      className="flex items-center justify-center gap-2 bg-rose-600 text-white px-4 py-3 rounded-xl hover:bg-rose-700 transition-colors font-bold text-sm shadow-sm disabled:opacity-50"
                      title="குறிக்கப்படாத மாணவர்களை Absent என நிரந்தரமாக சேமி"
                    >
                      <XCircle size={18} />
                      Save Auto-Absent
                    </button>
                    <button
                      onClick={() => setShowReport(true)}
                      className="flex items-center justify-center gap-2 bg-blue-600 text-white px-5 py-3 rounded-xl hover:bg-blue-700 transition-colors font-bold text-sm shadow-md shadow-blue-600/20"
                    >
                      <FileText size={18} />
                      Monthly Report
                    </button>
                  </div>
                </div>

                {/* Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                    <p className="text-[11px] font-bold text-emerald-700 uppercase">Present (incl. Late)</p>
                    <p className="text-2xl font-black text-emerald-800">{dailySummary.present}</p>
                  </div>
                  <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-center">
                    <p className="text-[11px] font-bold text-orange-700 uppercase">Late (&gt;15m)</p>
                    <p className="text-2xl font-black text-orange-800">{dailySummary.late}</p>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                    <p className="text-[11px] font-bold text-amber-700 uppercase">Left Early</p>
                    <p className="text-2xl font-black text-amber-800">{dailySummary.leftEarly}</p>
                  </div>
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-center">
                    <p className="text-[11px] font-bold text-yellow-800 uppercase">Leave</p>
                    <p className="text-2xl font-black text-yellow-900">{dailySummary.leave}</p>
                  </div>
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center col-span-2 sm:col-span-1">
                    <p className="text-[11px] font-bold text-rose-700 uppercase">Absent</p>
                    <p className="text-2xl font-black text-rose-800">{dailySummary.absent}</p>
                  </div>
                </div>

                {statusMessage && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold">
                    ✓ {statusMessage}
                  </div>
                )}

                {/* Attendance Table */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gradient-to-r from-blue-50 to-teal-50 text-gray-600 text-xs font-bold uppercase tracking-wider">
                          <th className="p-4 sm:p-5 border-b border-gray-100">Student Info (Name & Roll No)</th>
                          <th className="p-4 sm:p-5 border-b border-gray-100 text-center">Mark Attendance</th>
                        </tr>
                      </thead>
                      <tbody className="text-gray-800">
                        {filteredStudents.length === 0 ? (
                          <tr>
                            <td colSpan={2} className="p-12 text-center">
                              <div className="flex flex-col items-center justify-center text-gray-400">
                                <Users size={48} className="mb-4 opacity-20" />
                                <p className="text-lg font-medium text-gray-500">No students found for this class.</p>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredStudents.map(student => {
                            const record = findStudentRecordForDate(student, date);
                            const isAutoAbsent = !record && isSelectedDateClassDay;
                            const status = record?.status || (isAutoAbsent ? "Absent" : undefined);
                            const isLate = record?.status === "Late" || !!record?.isLate;

                            return (
                              <tr key={student.id} className="hover:bg-blue-50/40 transition-colors group border-b border-gray-50 last:border-0">
                                <td className="p-4 sm:p-5">
                                  <div className="flex items-center gap-3.5">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-100 to-teal-100 flex items-center justify-center text-blue-700 font-bold shadow-sm shrink-0">
                                      {String(student.name || '?').charAt(0)}
                                    </div>
                                    <div>
                                      <p className="font-bold text-gray-800 text-sm sm:text-base">{student.name}</p>
                                      <p className="text-[11px] text-blue-600 font-bold uppercase mt-0.5">
                                        Roll No: {student.rollNo || student.username || "N/A"}
                                      </p>
                                      <div className="flex flex-wrap gap-1.5 mt-1">
                                        {record?.joinedAt && (
                                          <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded">
                                            Joined: {formatJoinTime(record.joinedAt)}
                                          </span>
                                        )}
                                        {isLate && (
                                          <span className="text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-200 px-2 py-0.5 rounded">
                                            Present + Late{record?.lateMinutes ? ` (+${record.lateMinutes}m)` : ''}
                                          </span>
                                        )}
                                        {record?.leftEarly && (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded">
                                            <LogOut size={10} /> Left Early ({record.durationMinutes || 0}m)
                                          </span>
                                        )}
                                        {(isAutoAbsent || record?.autoAbsent) && (
                                          <span className="text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded">
                                            Auto-Absent
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-4 sm:p-5">
                                  <div className="flex flex-wrap justify-center gap-2 md:gap-2.5">
                                    {/* Present */}
                                    <button
                                      type="button"
                                      onClick={() => handleMarkAttendance(student, "Present")}
                                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                                        status === "Present"
                                          ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30 scale-105"
                                          : "bg-gray-100 text-gray-600 hover:bg-emerald-50"
                                      }`}
                                    >
                                      <CheckCircle size={15} className={status === "Present" ? "text-white" : "text-emerald-500"} />
                                      Present
                                    </button>

                                    {/* Absent */}
                                    <button
                                      type="button"
                                      onClick={() => handleMarkAttendance(student, "Absent")}
                                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                                        status === "Absent"
                                          ? "bg-rose-500 text-white shadow-md shadow-rose-500/30 scale-105"
                                          : "bg-gray-100 text-gray-600 hover:bg-rose-50"
                                      }`}
                                    >
                                      <XCircle size={15} className={status === "Absent" ? "text-white" : "text-rose-500"} />
                                      Absent
                                    </button>

                                    {/* Leave */}
                                    <button
                                      type="button"
                                      onClick={() => handleMarkAttendance(student, "Leave")}
                                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                                        status === "Leave"
                                          ? "bg-amber-400 text-amber-950 shadow-md shadow-amber-400/30 scale-105"
                                          : "bg-gray-100 text-gray-600 hover:bg-amber-50"
                                      }`}
                                    >
                                      <AlertCircle size={15} className={status === "Leave" ? "text-amber-950" : "text-amber-500"} />
                                      Leave
                                    </button>

                                    {/* Late */}
                                    <button
                                      type="button"
                                      onClick={() => handleMarkAttendance(student, "Late")}
                                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                                        status === "Late"
                                          ? "bg-orange-500 text-white shadow-md shadow-orange-500/30 scale-105"
                                          : "bg-gray-100 text-gray-600 hover:bg-orange-50"
                                      }`}
                                    >
                                      <Clock size={15} className={status === "Late" ? "text-white" : "text-orange-500"} />
                                      Late
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-teal-50 to-blue-50">
                  <h3 className="text-lg font-bold text-gray-800">Staff Activity & Attendance</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50/50 text-gray-500 text-xs font-bold uppercase tracking-wider">
                        <th className="p-4 border-b border-gray-100">Date & Time</th>
                        <th className="p-4 border-b border-gray-100">Staff Name</th>
                        <th className="p-4 border-b border-gray-100">Activity Type</th>
                        <th className="p-4 border-b border-gray-100">Details</th>
                      </tr>
                    </thead>
                    <tbody className="text-gray-700 text-sm">
                      {staffAttendance.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-8 text-center text-gray-400 font-medium">No staff attendance records found.</td>
                        </tr>
                      ) : (
                        [...staffAttendance]
                          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                          .map((record, idx) => (
                            <tr key={record.id || idx} className="hover:bg-teal-50/30 transition-colors border-b border-gray-50 last:border-0">
                              <td className="p-4 font-medium text-gray-600">{new Date(record.date).toLocaleString()}</td>
                              <td className="p-4 font-bold text-gray-800">{record.staffName}</td>
                              <td className="p-4">
                                <span className="bg-teal-100 text-teal-800 px-3 py-1.5 rounded-full text-xs font-bold">
                                  {record.type}
                                </span>
                              </td>
                              <td className="p-4 text-gray-500">{record.details}</td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
