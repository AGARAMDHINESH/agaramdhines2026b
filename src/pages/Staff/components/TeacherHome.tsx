import React, { useState, useEffect } from "react";
import { 
  BookOpen, 
  Calendar, 
  UserCheck, 
  DollarSign, 
  Clock, 
  Plus, 
  CheckCircle2, 
  ExternalLink, 
  Award, 
  Users, 
  Sparkles,
  ChevronRight,
  Download,
  Youtube,
  FileText,
  GraduationCap
} from "lucide-react";
import { 
  getTimeTable, 
  getHomework, 
  getAttendance, 
  getStaffAttendance, 
  saveStaffAttendance,
  getStudents,
  getYoutubeLinks,
  getCourseMaterials,
  isGradeMatching,
  areSubjectsMatching
} from "../../../lib/db";
import { computeTeacherStudentStats } from "../../../lib/teacherAssignments";

interface TeacherHomeProps {
  staff: any;
  adminSettings: any;
  onNavigateTab: (tabId: string) => void;
}

export default function TeacherHome({ staff, adminSettings, onNavigateTab }: TeacherHomeProps) {
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const currentMonthName = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayDayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const [timetable, setTimetable] = useState<any[]>([]);
  const [homeworkList, setHomeworkList] = useState<any[]>([]);
  const [staffAttendance, setStaffAttendance] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [youtubeLinks, setYoutubeLinks] = useState<any[]>([]);
  const [courseMaterials, setCourseMaterials] = useState<any[]>([]);
  const [selectedClassKey, setSelectedClassKey] = useState<string | null>(null);

  useEffect(() => {
    loadTeacherData();

    const handleDbUpdate = () => {
      loadTeacherData();
    };
    window.addEventListener('db_updated', handleDbUpdate);
    return () => window.removeEventListener('db_updated', handleDbUpdate);
  }, [staff.id]);

  const loadTeacherData = async () => {
    try {
      const [allTt, allHw, allAtt, allStd, allYt, allMats] = await Promise.all([
        getTimeTable(),
        getHomework(),
        getStaffAttendance(),
        getStudents(),
        getYoutubeLinks(),
        getCourseMaterials()
      ]);

      setTimetable((allTt || []).filter(t => t.staffId === staff.id || t.staffName === staff.name || t.day === todayDayName));
      setHomeworkList((allHw || []).filter(h => h.staffId === staff.id || h.staffName === staff.name));
      setStaffAttendance((allAtt || []).filter((a: any) => a.staffId === staff.id || a.staffName === staff.name));
      setStudents(allStd || []);
      setYoutubeLinks(allYt || []);
      setCourseMaterials(allMats || []);
    } catch (err) {
      console.warn("Failed to load teacher data:", err);
    }
  };

  const teacherStats = React.useMemo(
    () => computeTeacherStudentStats(staff, students),
    [staff, students]
  );

  const myYoutubeCount = React.useMemo(() => {
    if (teacherStats.assignments.length === 0) return 0;
    return youtubeLinks.filter((y) => {
      if (!y || y.isPublic) return false;
      const ySubs = Array.isArray(y.subjects) && y.subjects.length > 0 ? y.subjects : y.subject ? [y.subject] : [];
      return teacherStats.assignments.some(
        (a) => isGradeMatching(y.grade, a.grade) && ySubs.some((s: string) => areSubjectsMatching(a.subject, String(s)))
      );
    }).length;
  }, [youtubeLinks, teacherStats.assignments]);

  const myPdfCount = React.useMemo(() => {
    if (teacherStats.assignments.length === 0) return 0;
    return courseMaterials.filter((m) => {
      if (!m) return false;
      return teacherStats.assignments.some(
        (a) => isGradeMatching(m.grade, a.grade) && areSubjectsMatching(a.subject, String(m.subject || ""))
      );
    }).length;
  }, [courseMaterials, teacherStats.assignments]);

  // Salary & Attendance
  const baseSalary = Number(staff.salary) || 0;
  const payments = staff.payments || [];
  const isPaidThisMonth = payments.some((p: any) => p && (p.month === currentMonthStr || p.month === currentMonthName));

  const thisMonthAtt = staffAttendance.filter((a: any) => a.date?.startsWith(currentMonthStr));
  const isCheckedInToday = staffAttendance.some((a: any) => a.date?.startsWith(todayStr));

  const handleToggleAttendanceToday = async () => {
    try {
      const now = new Date();
      const allAtt = await getStaffAttendance() || [];

      if (!isCheckedInToday) {
        const newRecord = {
          id: `att_${Date.now()}`,
          staffId: staff.id,
          staffName: staff.name,
          date: todayStr,
          checkInTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: 'Present',
          type: 'Teacher Check-in',
          createdAt: now.toISOString()
        };
        const updated = [newRecord, ...allAtt];
        await saveStaffAttendance(updated);
        setStaffAttendance(updated.filter((a: any) => a.staffId === staff.id || a.staffName === staff.name));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Today's Timetable classes
  const todayClasses = timetable.filter(t => t.day === todayDayName);

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      {/* 1. Hero Greeting Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 md:p-8 shadow-xl border border-blue-800">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-bold uppercase tracking-wider">
              <Sparkles size={14} className="text-yellow-300" />
              Teacher & Faculty Portal
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white">
              வணக்கம், {staff.name}!
            </h1>
            <p className="text-blue-200 text-sm max-w-xl">
              உங்களுக்கு ஒதுக்கப்பட்ட பாடங்கள், தரவாரியான மாணவர் எண்ணிக்கை, YouTube / PDF பாடங்கள், வீட்டுப்பாடம் மற்றும் சம்பள விபரங்களைப் பார்வையிடுங்கள்.
            </p>
            {teacherStats.assignedSubjects.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {teacherStats.assignedSubjects.map((sub) => (
                  <span
                    key={sub}
                    className="px-2.5 py-0.5 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-bold"
                  >
                    {sub}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleToggleAttendanceToday}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-xs transition-all shadow-md ${
                isCheckedInToday 
                  ? "bg-emerald-500 text-white" 
                  : "bg-white hover:bg-blue-50 text-blue-900"
              }`}
            >
              <CheckCircle2 size={16} />
              <span>{isCheckedInToday ? "Checked-in Today ✓" : "Mark Today Check-in"}</span>
            </button>

            <button
              onClick={() => onNavigateTab("elearning")}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-bold text-xs shadow-md transition-all"
            >
              <Youtube size={16} />
              <span>E-Learning (YouTube &amp; PDF)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Today's Classes */}
        <div 
          onClick={() => onNavigateTab("timetable")}
          className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 group-hover:scale-105 transition-transform">
              <Calendar size={22} />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
              {todayDayName}
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Today's Classes</p>
            <p className="text-2xl font-black text-gray-900 mt-0.5">
              {todayClasses.length} <span className="text-xs font-bold text-gray-500">Sessions</span>
            </p>
            <p className="text-xs text-blue-600 font-semibold mt-1 flex items-center gap-1">
              View full timetable <ChevronRight size={14} />
            </p>
          </div>
        </div>

        {/* Metric 2: Total My Students */}
        <div 
          onClick={() => {
            const el = document.getElementById("teacher-my-classes-section");
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }}
          className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 group-hover:scale-105 transition-transform">
              <Users size={22} />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
              {teacherStats.assignments.length} வகுப்பு
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">எனது மாணவர்கள் (Total)</p>
            <p className="text-2xl font-black text-emerald-700 mt-0.5">
              {teacherStats.totalUniqueStudents} <span className="text-xs font-bold text-gray-500">மாணவர்கள்</span>
            </p>
            <p className="text-xs text-emerald-700 font-semibold mt-1 flex items-center gap-1">
              தரவாரியாகப் பார்க்க <ChevronRight size={14} />
            </p>
          </div>
        </div>

        {/* Metric 3: Active Homework */}
        <div 
          onClick={() => onNavigateTab("homework")}
          className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 group-hover:scale-105 transition-transform">
              <BookOpen size={22} />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
              Tasks
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Assigned Homework</p>
            <p className="text-2xl font-black text-gray-900 mt-0.5">
              {homeworkList.length} <span className="text-xs font-bold text-gray-500">Tasks</span>
            </p>
            <p className="text-xs text-amber-700 font-semibold mt-1 flex items-center gap-1">
              Assign new homework <ChevronRight size={14} />
            </p>
          </div>
        </div>

        {/* Metric 4: E-Learning Content */}
        <div 
          onClick={() => onNavigateTab("elearning")}
          className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 group-hover:scale-105 transition-transform">
              <Youtube size={22} />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-100">
              E-Learning
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">YouTube &amp; PDF</p>
            <p className="text-2xl font-black text-gray-900 mt-0.5">
              {myYoutubeCount} <span className="text-xs font-bold text-gray-500">Video</span> • {myPdfCount} <span className="text-xs font-bold text-gray-500">PDF</span>
            </p>
            <p className="text-xs text-rose-700 font-semibold mt-1 flex items-center gap-1">
              Manage YouTube &amp; PDF <ChevronRight size={14} />
            </p>
          </div>
        </div>
      </div>

      {/* 2.5 My Assigned Subjects & Grade-wise Student Counts */}
      <div
        id="teacher-my-classes-section"
        className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-4">
          <div>
            <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
              <GraduationCap size={20} className="text-emerald-600" />
              எனது பாடங்கள் &amp; தரவாரியான மாணவர் எண்ணிக்கை
            </h2>
            <p className="text-xs text-gray-500">
              உங்களுக்கு ஒதுக்கப்பட்ட ஒவ்வொரு தரம் மற்றும் பாடத்தில் உள்ள மாணவர்களின் துல்லியமான எண்ணிக்கை
            </p>
          </div>
          <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black self-start sm:self-auto">
            மொத்த தனிப்பட்ட மாணவர்கள்: {teacherStats.totalUniqueStudents}
          </span>
        </div>

        {teacherStats.byAssignment.length === 0 ? (
          <div className="py-8 text-center text-gray-500 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-sm">
            இன்னும் உங்களுக்கு எந்த பாடமும் தரமும் ஒதுக்கப்படவில்லை. நிர்வாகியை (Admin) தொடர்பு கொள்ளவும்.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {teacherStats.byAssignment.map((cls) => {
                const key = `${cls.grade}||${cls.subject}`;
                const isSelected = selectedClassKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedClassKey(isSelected ? null : key)}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? "bg-emerald-50 border-emerald-500 shadow-sm"
                        : "bg-gray-50/70 border-gray-200 hover:border-emerald-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                        {cls.grade}
                      </span>
                      <span className="text-lg font-black text-emerald-700">{cls.count}</span>
                    </div>
                    <p className="font-bold text-sm text-gray-900 mt-2 truncate">{cls.subject}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {cls.count} மாணவர்கள் பதிவு செய்துள்ளனர்
                    </p>
                  </button>
                );
              })}
            </div>

            {selectedClassKey && (() => {
              const active = teacherStats.byAssignment.find(
                (a) => `${a.grade}||${a.subject}` === selectedClassKey
              );
              if (!active) return null;
              return (
                <div className="mt-2 border border-emerald-200 rounded-2xl overflow-hidden">
                  <div className="bg-emerald-50 px-4 py-2.5 flex items-center justify-between">
                    <p className="text-xs font-black text-emerald-900">
                      {active.grade} • {active.subject} — மாணவர் பட்டியல் ({active.count})
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedClassKey(null)}
                      className="text-xs font-bold text-emerald-700 hover:underline"
                    >
                      மூடு ✕
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100 text-xs">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-bold text-gray-500">#</th>
                          <th className="px-4 py-2.5 text-left font-bold text-gray-500">பெயர் (Name)</th>
                          <th className="px-4 py-2.5 text-left font-bold text-gray-500">Roll No</th>
                          <th className="px-4 py-2.5 text-left font-bold text-gray-500">Grade</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-100">
                        {active.students.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-6 text-center text-gray-500">
                              இன்னும் மாணவர்கள் இல்லை.
                            </td>
                          </tr>
                        ) : (
                          active.students.map((stu: any, i: number) => (
                            <tr key={stu.id || i} className="hover:bg-gray-50">
                              <td className="px-4 py-2 text-gray-400">{i + 1}</td>
                              <td className="px-4 py-2 font-bold text-gray-900">{stu.name || "Student"}</td>
                              <td className="px-4 py-2 font-mono text-gray-600">{stu.rollNo || stu.studentCode || "-"}</td>
                              <td className="px-4 py-2 text-blue-700 font-semibold">{stu.grade || "-"}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* 3. Main Action Hub: E-Learning & Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: E-Learning Quick Access */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <Youtube size={20} className="text-red-600" />
                E-Learning (YouTube &amp; PDF)
              </h2>
              <p className="text-xs text-gray-500">உங்கள் வகுப்புகளுக்கான வீடியோ &amp; PDF குறிப்புகளைச் சேர்க்கவும்</p>
            </div>
            <button
              onClick={() => onNavigateTab("elearning")}
              className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1"
            >
              திறக்க <ChevronRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onNavigateTab("elearning")}
              className="p-4 rounded-2xl bg-red-50 border border-red-100 hover:border-red-300 text-left transition-all"
            >
              <Youtube size={22} className="text-red-600 mb-2" />
              <p className="text-xl font-black text-gray-900">{myYoutubeCount}</p>
              <p className="text-xs font-bold text-red-700">YouTube வீடியோக்கள்</p>
            </button>
            <button
              onClick={() => onNavigateTab("elearning")}
              className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 hover:border-indigo-300 text-left transition-all"
            >
              <FileText size={22} className="text-indigo-600 mb-2" />
              <p className="text-xl font-black text-gray-900">{myPdfCount}</p>
              <p className="text-xs font-bold text-indigo-700">PDF பாடக்குறிப்புகள்</p>
            </button>
          </div>
        </div>

        {/* Right Column: Quick Timetable & Student Shortcuts */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <Calendar size={20} className="text-indigo-600" />
                Today's Timetable ({todayDayName})
              </h2>
              <p className="text-xs text-gray-500">Your scheduled periods for today</p>
            </div>
            <button
              onClick={() => onNavigateTab("timetable")}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
            >
              View All <ChevronRight size={14} />
            </button>
          </div>

          <div className="space-y-3">
            {todayClasses.length > 0 ? (
              todayClasses.map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl bg-indigo-50/40 border border-indigo-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                      #{idx + 1}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-gray-900">{item.subject}</p>
                      <p className="text-xs text-gray-500 font-medium">{item.grade}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
                      {item.startTime || "N/A"} - {item.endTime || "N/A"}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-gray-400 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                <Calendar size={28} className="mx-auto text-gray-300 mb-2" />
                <p className="text-sm font-semibold">No classes scheduled for today ({todayDayName}).</p>
                <button
                  onClick={() => onNavigateTab("timetable")}
                  className="text-xs text-indigo-600 font-bold hover:underline mt-1 inline-block"
                >
                  Manage Timetable
                </button>
              </div>
            )}
          </div>

          {/* Quick Actions Bar */}
          <div className="pt-2 border-t border-gray-100 grid grid-cols-2 gap-2">
            <button
              onClick={() => onNavigateTab("student-attendance")}
              className="p-3 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <UserCheck size={16} />
              <span>Mark Student Attendance</span>
            </button>

            <button
              onClick={() => onNavigateTab("homework")}
              className="p-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <BookOpen size={16} />
              <span>Assign Homework</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
