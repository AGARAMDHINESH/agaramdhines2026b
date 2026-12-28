import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getStaffs, saveStaffs, getClasses, getSubjects, getStudents } from '../../lib/db';
import {
  TeacherClassAssignment,
  isTeacherRole,
  normalizeAssignedClasses,
  computeTeacherStudentStats,
} from '../../lib/teacherAssignments';
import { BookOpen, Plus, X, Users, GraduationCap } from 'lucide-react';

const DEFAULT_GRADES = [
  'Grade 06',
  'Grade 07',
  'Grade 08',
  'Grade 09',
  'Grade 10',
  'Grade 11',
  'Grade 12',
  'Grade 13',
];

export default function AddEmployee() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    role: '',
    image: '',
    joinDate: '',
    salary: '',
    fatherName: '',
    gender: '',
    experience: '',
    nationalId: '',
    religion: '',
    email: '',
    education: '',
    bloodGroup: '',
    address: '',
    username: '',
    password: '',
    assignedClasses: [] as TeacherClassAssignment[],
    specialization: '',
    monthlyTarget: '',
    workNotes: ''
  });

  const [availableGrades, setAvailableGrades] = useState<string[]>(DEFAULT_GRADES);
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [pickerSubject, setPickerSubject] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [pickerGrades, setPickerGrades] = useState<string[]>([]);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [clsData, subData, stdData] = await Promise.all([
          getClasses(),
          getSubjects(),
          getStudents(),
        ]);

        const gradeNames = Array.from(
          new Set(
            (Array.isArray(clsData) ? clsData : [])
              .map((c: any) => String(c?.name || '').trim())
              .filter(Boolean)
          )
        );
        if (gradeNames.length > 0) {
          gradeNames.sort((a, b) => {
            const nA = parseInt(a.replace(/\D/g, ''), 10);
            const nB = parseInt(b.replace(/\D/g, ''), 10);
            if (!Number.isNaN(nA) && !Number.isNaN(nB) && nA !== nB) return nA - nB;
            return a.localeCompare(b);
          });
          setAvailableGrades(gradeNames);
        }

        const subNames = Array.from(
          new Set(
            (Array.isArray(subData) ? subData : [])
              .map((s: any) => String(s?.name || '').trim())
              .filter(Boolean)
          )
        ).sort((a, b) => a.localeCompare(b));
        setAvailableSubjects(subNames);
        setAllStudents(Array.isArray(stdData) ? stdData : []);
      } catch (err) {
        console.warn('Failed to load classes/subjects/students:', err);
      }
    };
    loadCatalog();

    if (id) {
      loadStaffData();
    }
  }, [id]);

  const teacherStats = useMemo(
    () => computeTeacherStudentStats({ assignedClasses: formData.assignedClasses }, allStudents),
    [formData.assignedClasses, allStudents]
  );

  const handleTogglePickerGrade = (grade: string) => {
    setPickerGrades((prev) =>
      prev.includes(grade) ? prev.filter((g) => g !== grade) : [...prev, grade]
    );
  };

  const handleAddAssignedClasses = () => {
    const finalSubject = (customSubject.trim() || pickerSubject.trim());
    if (!finalSubject) {
      alert('தயவுசெய்து பாடத்தைத் தேர்ந்தெடுக்கவும் அல்லது உள்ளிடவும்! (Please select or enter a Subject)');
      return;
    }
    if (pickerGrades.length === 0) {
      alert('குறைந்தது ஒரு தரத்தைத் (Grade) தேர்ந்தெடுக்கவும்! (Please select at least one Grade)');
      return;
    }

    const existing = normalizeAssignedClasses({ assignedClasses: formData.assignedClasses });
    const next = [...existing];
    for (const grade of pickerGrades) {
      const exists = next.some(
        (item) =>
          item.grade.toLowerCase() === grade.toLowerCase() &&
          item.subject.toLowerCase() === finalSubject.toLowerCase()
      );
      if (!exists) {
        next.push({ grade, subject: finalSubject });
      }
    }

    setFormData((prev) => ({
      ...prev,
      assignedClasses: normalizeAssignedClasses({ assignedClasses: next }),
    }));
    setPickerGrades([]);
    if (customSubject.trim()) {
      const trimmed = customSubject.trim();
      if (!availableSubjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
        setAvailableSubjects((prev) => [...prev, trimmed].sort((a, b) => a.localeCompare(b)));
      }
      setPickerSubject(trimmed);
      setCustomSubject('');
    }
  };

  const handleRemoveAssignedClass = (grade: string, subject: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedClasses: prev.assignedClasses.filter(
        (item) =>
          !(
            item.grade.toLowerCase() === grade.toLowerCase() &&
            item.subject.toLowerCase() === subject.toLowerCase()
          )
      ),
    }));
  };

  const loadStaffData = async () => {
    const staffs = await getStaffs();
    const staff = staffs.find((s: any) => s.id === id);
    if (staff) {
      setFormData({
        name: staff.name || '',
        phone: staff.phone || '',
        role: staff.role || '',
        image: staff.image || '',
        joinDate: staff.joinDate || '',
        salary: staff.salary || '',
        fatherName: staff.fatherName || '',
        gender: staff.gender || '',
        experience: staff.experience || '',
        nationalId: staff.nationalId || '',
        religion: staff.religion || '',
        email: staff.email || '',
        education: staff.education || '',
        bloodGroup: staff.bloodGroup || '',
        address: staff.address || '',
        username: staff.username || '',
        password: staff.password || '',
        assignedClasses: normalizeAssignedClasses(staff),
        specialization: staff.specialization || '',
        monthlyTarget: staff.monthlyTarget || '',
        workNotes: staff.workNotes || ''
      });
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, image: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Input Validation
    if (!formData.name.trim()) {
      alert("Please enter employee name");
      return;
    }
    if (!formData.phone.trim() || !/^\d{10}$/.test(formData.phone.trim())) {
      alert("Please enter a valid 10-digit phone number");
      return;
    }
    if (!formData.role.trim()) {
      alert("Please select a role");
      return;
    }
    if (!formData.joinDate) {
      alert("Please select a join date");
      return;
    }
    if (!formData.username.trim()) {
      alert("Please enter a username");
      return;
    }
    if (!formData.password.trim() || formData.password.length < 6) {
      alert("Please enter a password with at least 6 characters");
      return;
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      alert("Please enter a valid email address");
      return;
    }
    if (formData.salary && isNaN(Number(formData.salary))) {
      alert("Please enter a valid salary amount");
      return;
    }

    const currentStaffs = await getStaffs();
    let updatedStaffs: any[] = [];
    
    const cleanAssignedClasses = isTeacherRole(formData.role)
      ? normalizeAssignedClasses({ assignedClasses: formData.assignedClasses })
      : formData.assignedClasses;
    const derivedGrades = Array.from(new Set(cleanAssignedClasses.map((c) => c.grade)));
    const derivedSubjects = Array.from(new Set(cleanAssignedClasses.map((c) => c.subject)));
    const payload = {
      ...formData,
      assignedClasses: cleanAssignedClasses,
      assignedGrades: derivedGrades,
      assignedSubjects: derivedSubjects,
    };

    if (id) {
      const exists = currentStaffs.some((s: any) => String(s.id) === String(id));
      if (exists) {
        updatedStaffs = currentStaffs.map((s: any) => String(s.id) === String(id) ? { ...s, ...payload, id } : s);
      } else {
        updatedStaffs = [...currentStaffs, { ...payload, id }];
      }
    } else {
      const newStaff = {
        id: `staff_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        ...payload,
        createdAt: Date.now()
      };
      // Keep existing staffs and append new employee
      const existingWithoutDupe = currentStaffs.filter((s: any) => s && String(s.id) !== newStaff.id);
      updatedStaffs = [...existingWithoutDupe, newStaff];
    }

    await saveStaffs(updatedStaffs);
    alert(`Employee ${id ? 'updated' : 'added'} successfully!`);
    navigate('/admin/staffs');
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">{id ? 'Edit Employee' : 'Add New Employee'}</h1>
      
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <form className="p-6" onSubmit={handleSubmit}>
          {/* Basic Information Section */}
          <div className="mb-8">
            <h2 className="text-lg font-bold text-gray-700 mb-4 pb-2 border-b border-gray-100">Basic Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employee Name <span className="text-red-500">*</span></label>
                <input name="name" value={formData.name} onChange={handleChange} type="text" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Enter name" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile No <span className="text-red-500">*</span></label>
                <input name="phone" value={formData.phone} onChange={handleChange} type="tel" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Enter mobile number" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address (மின்னஞ்சல்)</label>
                <input name="email" value={formData.email} onChange={handleChange} type="email" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="teacher@example.com" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employee Role <span className="text-red-500">*</span></label>
                <select name="role" value={formData.role} onChange={handleChange} className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500 bg-white" required>
                  <option value="">Select Role</option>
                  <option value="Teacher">Teacher (ஆசிரியர்)</option>
                  <option value="Management">Management Staff (நிர்வாக பணியாளர்)</option>
                  <option value="Design Worker">Design Worker / Typist (வடிவமைப்பு & தட்டச்சு பணியாளர்)</option>
                  <option value="Technical Staff">Technical & Media Staff (தொழில்நுட்ப பணியாளர்)</option>
                  <option value="Admin">Admin (முதன்மை நிர்வாகி)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Picture Upload</label>
                <input type="file" onChange={handleImageUpload} accept="image/*" className="w-full border border-gray-300 rounded-md px-3 py-1.5 focus:ring-blue-500 focus:border-blue-500 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date of Joining <span className="text-red-500">*</span></label>
                <input name="joinDate" value={formData.joinDate} onChange={handleChange} type="date" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Monthly Salary (LKR)</label>
                <input name="salary" value={formData.salary} onChange={handleChange} type="number" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="0.00" />
              </div>
            </div>
          </div>

          {/* Teacher Subject & Grade Assignment Section */}
          {isTeacherRole(formData.role) && (
            <div className="mb-8 p-5 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-emerald-200/70">
                <div>
                  <h2 className="text-base font-bold text-emerald-950 flex items-center gap-2">
                    <GraduationCap size={18} className="text-emerald-700" />
                    பாடம் & தரம் ஒதுக்கீடு (Assign Subjects & Grades)
                  </h2>
                  <p className="text-xs text-emerald-800/80 mt-0.5">
                    ஒரே தரத்தில் வெவ்வேறு பாடங்களுக்கு வெவ்வேறு ஆசிரியர்களை நியமிக்கலாம். (ஒவ்வொரு பாடத்திற்கும் உரிய தரங்களைத் தேர்ந்தெடுக்கவும்.)
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-bold text-emerald-800 shrink-0">
                  <Users size={14} className="text-emerald-600" />
                  மொத்த மாணவர்கள்: {teacherStats.totalUniqueStudents}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    பாடத்தைத் தேர்ந்தெடுக்கவும் (Select Subject)
                  </label>
                  <select
                    value={pickerSubject}
                    onChange={(e) => setPickerSubject(e.target.value)}
                    className="w-full border border-gray-300 bg-white rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  >
                    <option value="">-- Select Subject --</option>
                    {availableSubjects.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    அல்லது புதிய பாடம் (Or type custom subject)
                  </label>
                  <input
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="e.g. தமிழ், கணிதம், Science, English"
                    className="w-full border border-gray-300 bg-white rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-gray-700">
                    தரங்களைத் தேர்ந்தெடுக்கவும் (Select Grades for this Subject)
                  </label>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPickerGrades([...availableGrades])}
                      className="text-emerald-700 font-semibold hover:underline"
                    >
                      அனைத்தையும் தேர்வு
                    </button>
                    {pickerGrades.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPickerGrades([])}
                        className="text-gray-500 hover:underline"
                      >
                        அழி
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  {availableGrades.map((grade) => {
                    const checked = pickerGrades.includes(grade);
                    return (
                      <button
                        type="button"
                        key={grade}
                        onClick={() => handleTogglePickerGrade(grade)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                          checked
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-400'
                        }`}
                      >
                        <span className="truncate">{grade}</span>
                        {checked && <span className="ml-1">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddAssignedClasses}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
                >
                  <Plus size={15} />
                  வகுப்புகளைச் சேர் (Add Grade + Subject)
                </button>
              </div>

              {/* Assigned Grade + Subject List with live student counts */}
              <div className="pt-3 border-t border-emerald-200/70">
                <p className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                  <BookOpen size={14} className="text-emerald-700" />
                  ஒதுக்கப்பட்ட வகுப்புகள் ({teacherStats.assignments.length})
                </p>
                {teacherStats.assignments.length === 0 ? (
                  <div className="p-4 bg-white/80 rounded-xl border border-dashed border-emerald-300 text-xs text-gray-500 text-center">
                    இன்னும் எந்த பாடமும் தரமும் ஒதுக்கப்படவில்லை. மேலே பாடம் & தரங்களைத் தேர்ந்தெடுத்து சேர்க்கவும்.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {teacherStats.byAssignment.map((item) => (
                      <div
                        key={`${item.grade}||${item.subject}`}
                        className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-emerald-200 rounded-xl text-xs shadow-xs"
                      >
                        <span className="font-bold text-gray-900">{item.grade}</span>
                        <span className="text-gray-400">•</span>
                        <span className="font-semibold text-emerald-700">{item.subject}</span>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                          {item.count} மாணவர்
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAssignedClass(item.grade, item.subject)}
                          className="text-gray-400 hover:text-red-600 transition-colors"
                          title="Remove assignment"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Work & Technical Responsibilities (For Design Workers / Staff) */}
          {(formData.role === "Design Worker" || formData.role === "Technical Staff" || formData.role === "Management") && (
            <div className="mb-8 p-5 bg-blue-50/70 rounded-xl border border-blue-100">
              <h2 className="text-base font-bold text-blue-900 mb-3 flex items-center gap-2">
                🎨 Work & Responsibilities (பணிகள் மற்றும் பொறுப்புகள்)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Specialization / Primary Work</label>
                  <input 
                    name="specialization" 
                    value={formData.specialization} 
                    onChange={handleChange} 
                    type="text" 
                    className="w-full border border-gray-300 bg-white rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500 text-sm" 
                    placeholder="e.g. Question Paper Typing, Graphic Design, Thumbnails, Course Materials" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Target Monthly Tasks / Output</label>
                  <input 
                    name="monthlyTarget" 
                    value={formData.monthlyTarget} 
                    onChange={handleChange} 
                    type="number" 
                    className="w-full border border-gray-300 bg-white rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500 text-sm" 
                    placeholder="e.g. 25 tasks / month" 
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Work Scope / Instructions</label>
                  <textarea 
                    name="workNotes" 
                    value={formData.workNotes} 
                    onChange={handleChange} 
                    rows={2} 
                    className="w-full border border-gray-300 bg-white rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500 text-sm" 
                    placeholder="Enter specific duties, daily typing assignments, graphic design requirements..." 
                  />
                </div>
              </div>
            </div>
          )}

          {/* Other Information Section */}
          <div className="mb-8">
            <h2 className="text-lg font-bold text-gray-700 mb-4 pb-2 border-b border-gray-100">Other Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Father/Husband Name</label>
                <input name="fatherName" value={formData.fatherName} onChange={handleChange} type="text" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Enter name" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                <select name="gender" value={formData.gender} onChange={handleChange} className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500 bg-white">
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Experience</label>
                <input name="experience" value={formData.experience} onChange={handleChange} type="text" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="e.g. 5 Years" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">National ID</label>
                <input name="nationalId" value={formData.nationalId} onChange={handleChange} type="text" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Enter ID number" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Religion</label>
                <select name="religion" value={formData.religion} onChange={handleChange} className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500 bg-white">
                  <option value="">Select Religion</option>
                  <option value="Hinduism">Hinduism</option>
                  <option value="Islam">Islam</option>
                  <option value="Christianity">Christianity</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Education</label>
                <input name="education" value={formData.education} onChange={handleChange} type="text" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="e.g. B.Ed, M.Sc" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
                <select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange} className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500 bg-white">
                  <option value="">Select Blood Group</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                </select>
              </div>
            </div>
            
            <div className="mt-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <textarea name="address" value={formData.address} onChange={handleChange} rows={3} className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Enter full address"></textarea>
            </div>
          </div>
          
          {/* Login Details Section */}
          <div className="mb-8">
            <h2 className="text-lg font-bold text-gray-700 mb-4 pb-2 border-b border-gray-100">Login Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Username <span className="text-red-500">*</span></label>
                <input name="username" value={formData.username} onChange={handleChange} type="text" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Enter username" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password <span className="text-red-500">*</span></label>
                <input name="password" value={formData.password} onChange={handleChange} type="text" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Enter password" required />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={() => navigate('/admin/staffs')} className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 font-medium hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button type="submit" className="px-6 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-colors shadow-sm">
              {id ? 'Update Employee' : 'Save Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
