import { isGradeMatching, areSubjectsMatching } from './db';

export interface TeacherClassAssignment {
  grade: string;
  subject: string;
}

export interface AssignmentStudentBreakdown {
  grade: string;
  subject: string;
  count: number;
  students: any[];
}

export interface GradeStudentBreakdown {
  grade: string;
  totalStudents: number;
  subjects: { subject: string; count: number }[];
  students: any[];
}

export interface TeacherStudentStats {
  assignments: TeacherClassAssignment[];
  totalUniqueStudents: number;
  uniqueStudents: any[];
  byAssignment: AssignmentStudentBreakdown[];
  byGrade: GradeStudentBreakdown[];
  assignedGrades: string[];
  assignedSubjects: string[];
}

/**
 * Checks whether an employee record represents a Teacher role.
 */
export const isTeacherRole = (role?: string): boolean => {
  const r = String(role || '').trim().toLowerCase();
  if (!r) return false;
  return r === 'teacher' || r.includes('teacher') || r.includes('ஆசிரியர்');
};

/**
 * Deduplicates and normalizes a teacher's (grade, subject) assignments.
 */
export const normalizeAssignedClasses = (staff: any): TeacherClassAssignment[] => {
  const rawList = Array.isArray(staff?.assignedClasses) ? staff.assignedClasses : [];
  const seen = new Set<string>();
  const normalized: TeacherClassAssignment[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const grade = String(item.grade || '').trim();
    const subject = String(item.subject || '').trim();
    if (!grade || !subject) continue;

    const key = `${grade.toLowerCase()}||${subject.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({ grade, subject });
  }

  // Natural sort by grade number then subject name
  normalized.sort((a, b) => {
    const numA = parseInt(a.grade.replace(/\D/g, ''), 10);
    const numB = parseInt(b.grade.replace(/\D/g, ''), 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    const gCmp = a.grade.localeCompare(b.grade);
    if (gCmp !== 0) return gCmp;
    return a.subject.localeCompare(b.subject);
  });

  return normalized;
};

/**
 * Extracts a student's enrolled subjects as a flat string array.
 */
export const getStudentSubjectList = (student: any): string[] => {
  if (!student) return [];
  const result: string[] = [];

  const pushRaw = (val: any) => {
    if (!val) return;
    if (Array.isArray(val)) {
      val.forEach(pushRaw);
      return;
    }
    if (typeof val === 'object') {
      const name = val.name || val.subject || val.title;
      if (name) result.push(String(name).trim());
      return;
    }
    const str = String(val).trim();
    if (str) {
      str.split(',').forEach((part) => {
        const cleaned = part.trim();
        if (cleaned) result.push(cleaned);
      });
    }
  };

  pushRaw(student.enrolledClasses);
  pushRaw(student.subjects);
  if (student.subject) pushRaw(student.subject);

  return Array.from(new Set(result));
};

/**
 * Returns true if a student belongs to the given (grade, subject) assignment.
 */
export const studentMatchesAssignment = (
  student: any,
  assignment: TeacherClassAssignment
): boolean => {
  if (!student || !assignment?.grade || !assignment?.subject) return false;
  if (!isGradeMatching(student.grade, assignment.grade)) return false;

  const studentSubs = getStudentSubjectList(student);
  if (studentSubs.length === 0) return false;

  return studentSubs.some((sub) => areSubjectsMatching(assignment.subject, sub));
};

/**
 * Returns true if a student belongs to ANY of the teacher's assigned (grade, subject) pairs.
 */
export const studentMatchesAnyAssignment = (
  student: any,
  assignments: TeacherClassAssignment[]
): boolean => {
  if (!student || !Array.isArray(assignments) || assignments.length === 0) return false;
  return assignments.some((a) => studentMatchesAssignment(student, a));
};

/**
 * Computes exact Grade+Subject student counts and unique student lists for a Teacher.
 */
export const computeTeacherStudentStats = (
  staff: any,
  allStudents: any[]
): TeacherStudentStats => {
  const assignments = normalizeAssignedClasses(staff);
  const students = Array.isArray(allStudents) ? allStudents.filter(Boolean) : [];

  const uniqueMap = new Map<string, any>();
  const byAssignment: AssignmentStudentBreakdown[] = [];
  const gradeMap = new Map<
    string,
    {
      grade: string;
      studentMap: Map<string, any>;
      subjects: { subject: string; count: number }[];
    }
  >();

  const getStudentKey = (s: any, idx: number): string => {
    const id = String(s?.id || s?.rollNo || s?.studentCode || '').trim();
    return id || `row_${idx}_${String(s?.name || '').trim()}`;
  };

  for (const assignment of assignments) {
    const matchedStudents: any[] = [];
    const matchedKeys = new Set<string>();

    students.forEach((student, idx) => {
      if (studentMatchesAssignment(student, assignment)) {
        const key = getStudentKey(student, idx);
        if (!matchedKeys.has(key)) {
          matchedKeys.add(key);
          matchedStudents.push(student);
        }
        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, student);
        }
      }
    });

    byAssignment.push({
      grade: assignment.grade,
      subject: assignment.subject,
      count: matchedStudents.length,
      students: matchedStudents,
    });

    const gKey = assignment.grade.toLowerCase();
    let gradeBucket = gradeMap.get(gKey);
    if (!gradeBucket) {
      gradeBucket = {
        grade: assignment.grade,
        studentMap: new Map<string, any>(),
        subjects: [],
      };
      gradeMap.set(gKey, gradeBucket);
    }

    matchedStudents.forEach((student, idx) => {
      gradeBucket!.studentMap.set(getStudentKey(student, idx), student);
    });
    gradeBucket.subjects.push({
      subject: assignment.subject,
      count: matchedStudents.length,
    });
  }

  const byGrade: GradeStudentBreakdown[] = Array.from(gradeMap.values())
    .map((bucket) => ({
      grade: bucket.grade,
      totalStudents: bucket.studentMap.size,
      subjects: bucket.subjects,
      students: Array.from(bucket.studentMap.values()),
    }))
    .sort((a, b) => {
      const numA = parseInt(a.grade.replace(/\D/g, ''), 10);
      const numB = parseInt(b.grade.replace(/\D/g, ''), 10);
      if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
        return numA - numB;
      }
      return a.grade.localeCompare(b.grade);
    });

  const assignedGrades = byGrade.map((g) => g.grade);
  const assignedSubjects = Array.from(
    new Set(assignments.map((a) => a.subject))
  );

  return {
    assignments,
    totalUniqueStudents: uniqueMap.size,
    uniqueStudents: Array.from(uniqueMap.values()),
    byAssignment,
    byGrade,
    assignedGrades,
    assignedSubjects,
  };
};

/**
 * Allows only safe http/https URLs (blocks javascript:, data:, vbscript:, etc.).
 */
export const isSafeHttpUrl = (rawUrl: string): boolean => {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};
