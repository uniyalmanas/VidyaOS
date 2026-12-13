import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  Teacher,
  Exam,
  ExamResult,
  Assignment,
  StudyMaterial,
  QuestionItem,
  TestPaper,
  TestAttempt,
  TimetableSlot,
  Organization,
  User
} from '../../types';
import {
  MOCK_TEACHERS,
  MOCK_EXAMS,
  MOCK_EXAM_RESULTS,
  MOCK_ASSIGNMENTS,
  MOCK_STUDY_MATERIALS,
  MOCK_TIMETABLE
} from '../../data/mockData';
import {
  subscribeToTeachers,
  subscribeToExams,
  subscribeToExamResults,
  subscribeToAssignments,
  subscribeToStudyMaterials,
  subscribeToTimetableSlots,
  persistTeacherToFirestore,
  deleteTeacherFromFirestore,
  persistExamToFirestore,
  deleteExamFromFirestore,
  persistExamResultsToFirestore,
  persistAssignmentToFirestore,
  deleteAssignmentFromFirestore,
  persistStudyMaterialToFirestore,
  deleteStudyMaterialFromFirestore,
  persistTimetableSlotToFirestore,
  deleteTimetableSlotFromFirestore,
  subscribeToQuestions,
  persistQuestionToFirestore,
  deleteQuestionFromFirestore,
  subscribeToTestPapers,
  persistTestPaperToFirestore,
  deleteTestPaperFromFirestore,
  subscribeToTestAttempts,
  persistTestAttemptToFirestore
} from '../../lib/firestoreService';
import { gradeTestAttempt } from '../../lib/testStudio';
import { normalizeMeetUrl } from '../../lib/timetable';
import { ExternalRankRow, mergeExternalResults } from '../../lib/exams';
import { deleteFileFromStorage } from '../../lib/firebase';

export interface AcademicContextType {
  teachers: Teacher[];
  exams: Exam[];
  examResults: ExamResult[];
  assignments: Assignment[];
  studyMaterials: StudyMaterial[];
  timetableSlots: TimetableSlot[];
  questions: QuestionItem[];
  testPapers: TestPaper[];
  testAttempts: TestAttempt[];
  addTeacher: (teacher: Omit<Teacher, 'id' | 'orgId' | 'userId' | 'joiningDate'> & Partial<Pick<Teacher, 'userId' | 'joiningDate'>>) => Teacher;
  updateTeacher: (teacherId: string, updates: Partial<Teacher>) => void;
  deleteTeacher: (teacherId: string) => void;
  createExam: (exam: Omit<Exam, 'id' | 'orgId'>) => Exam;
  deleteExam: (examId: string) => void;
  saveExamResults: (examId: string, marksData: { studentId: string; marksObtained: number; remarks?: string }[]) => void;
  importExternalResults: (examId: string, rows: ExternalRankRow[]) => { updated: number; created: number };
  createAssignment: (assign: Omit<Assignment, 'id' | 'orgId' | 'submissions'>) => Assignment;
  deleteAssignment: (assignId: string) => void;
  addStudyMaterial: (mat: Omit<StudyMaterial, 'id' | 'orgId' | 'uploadedAt'>) => StudyMaterial;
  deleteStudyMaterial: (matId: string) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id' | 'orgId' | 'branchId'> & { branchId?: string }) => TimetableSlot;
  updateTimetableSlot: (slotId: string, updates: Partial<Omit<TimetableSlot, 'id' | 'orgId'>>) => void;
  deleteTimetableSlot: (slotId: string) => void;
  deduplicateTeachers: () => { removedCount: number; mergedCount: number };
  addQuestion: (q: Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>) => QuestionItem;
  bulkAddQuestions: (items: Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>[]) => QuestionItem[];
  updateQuestion: (questionId: string, updates: Partial<QuestionItem>) => void;
  deleteQuestion: (questionId: string) => void;
  createTestPaper: (paper: Omit<TestPaper, 'id' | 'orgId' | 'createdAt'>) => TestPaper;
  updateTestPaper: (paperId: string, updates: Partial<TestPaper>) => void;
  deleteTestPaper: (paperId: string) => void;
  submitTestAttempt: (paperId: string, studentId: string, answers: Record<string, string>, startedAt: string, markedForReview?: string[]) => TestAttempt | null;
  finalizeTestAttempt: (attemptId: string, finalScore: number, teacherRemarks?: string) => void;
  syncTestPaper: (paper: TestPaper) => void;
  syncTestAttempt: (attempt: TestAttempt) => void;
}

const AcademicContext = createContext<AcademicContextType | undefined>(undefined);

interface AcademicProviderProps {
  currentOrg: Organization;
  selectedBranchId: string;
  currentUser: User;
  isPlatformOwner: boolean;
  studentIds: string[];
  children: React.ReactNode;
}

/**
 * Scans teachers list, identifies duplicates with identical phone numbers or names within the same coaching center,
 * merges batch assignments into the canonical record, assigns distinct non-shared userIds,
 * and identifies redundant duplicate documents to delete from Firestore.
 */
import { normalizeAndDeduplicateTeachers, getNextTeacherIntegerId } from '../../lib/onboarding';

export function cleanAndDeduplicateTeachers(rawTeachers: Teacher[]): { cleaned: Teacher[]; removed: Teacher[] } {
  return normalizeAndDeduplicateTeachers(rawTeachers);
}

export const AcademicProvider: React.FC<AcademicProviderProps> = ({
  currentOrg,
  selectedBranchId,
  currentUser,
  isPlatformOwner,
  studentIds,
  children
}) => {
  const isLearnerAccount = currentUser.role === 'STUDENT' || currentUser.role === 'PARENT';
  const filterStudentRecords = <T extends { orgId?: string; studentId: string },>(records: T[]) =>
    isLearnerAccount
      ? records.filter(record => record.orgId === currentOrg.id && studentIds.includes(record.studentId))
      : records;
  // The localStorage mirrors below are DEV-only (mock-mode convenience).
  // Production hydrates every collection from Firestore, which persists to
  // IndexedDB via the cache configured in firebase.ts — a second, unauthenticated
  // copy in localStorage would only replay the previous tenant's data after a
  // logout and could never stay in step with writes from other devices.
  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_teachers') : null;
    const raw = saved ? JSON.parse(saved) : (import.meta.env.DEV ? MOCK_TEACHERS : []);
    const { cleaned, removed } = cleanAndDeduplicateTeachers(raw);
    if (removed.length > 0) {
      removed.forEach(r => deleteTeacherFromFirestore(r.id, r.userId));
    }
    return cleaned;
  });

  const [exams, setExams] = useState<Exam[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_exams') : null;
    return saved ? JSON.parse(saved) : (import.meta.env.DEV ? MOCK_EXAMS : []);
  });

  const [examResults, setExamResults] = useState<ExamResult[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_results') : null;
    const records = saved ? JSON.parse(saved) as ExamResult[] : (import.meta.env.DEV ? MOCK_EXAM_RESULTS : []);
    return filterStudentRecords(records);
  });

  const [assignments, setAssignments] = useState<Assignment[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_assignments') : null;
    return saved ? JSON.parse(saved) : (import.meta.env.DEV ? MOCK_ASSIGNMENTS : []);
  });

  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_materials') : null;
    return saved ? JSON.parse(saved) : (import.meta.env.DEV ? MOCK_STUDY_MATERIALS : []);
  });

  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_timetable') : null;
    return saved ? JSON.parse(saved) : (import.meta.env.DEV ? MOCK_TIMETABLE : []);
  });

  const [questions, setQuestions] = useState<QuestionItem[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_questions') : null;
    return saved ? JSON.parse(saved) : [];
  });

  const [testPapers, setTestPapers] = useState<TestPaper[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_test_papers') : null;
    return saved ? JSON.parse(saved) : [];
  });

  const [testAttempts, setTestAttempts] = useState<TestAttempt[]>(() => {
    const saved = import.meta.env.DEV ? localStorage.getItem('vidyaos_test_attempts') : null;
    const records = saved ? JSON.parse(saved) as TestAttempt[] : [];
    return filterStudentRecords(records);
  });

  // DEV-only mirrors (see the note above the state declarations).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_teachers', JSON.stringify(teachers));
  }, [teachers]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_exams', JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_results', JSON.stringify(examResults));
  }, [examResults]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_assignments', JSON.stringify(assignments));
  }, [assignments]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_materials', JSON.stringify(studyMaterials));
  }, [studyMaterials]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_timetable', JSON.stringify(timetableSlots));
  }, [timetableSlots]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_questions', JSON.stringify(questions));
  }, [questions]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_test_papers', JSON.stringify(testPapers));
  }, [testPapers]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    localStorage.setItem('vidyaos_test_attempts', JSON.stringify(testAttempts));
  }, [testAttempts]);

  // Real-time Firestore Subscriptions
  useEffect(() => {
    const targetOrg = isPlatformOwner ? undefined : currentOrg.id;

    const unsubTeachers = subscribeToTeachers(data => {
      if (data) {
        const { cleaned, removed } = cleanAndDeduplicateTeachers(data);
        setTeachers(cleaned);
        if (removed.length > 0) {
          removed.forEach(r => deleteTeacherFromFirestore(r.id, r.userId));
        }
      }
    }, targetOrg);

    const unsubExams = subscribeToExams(data => {
      if (data) setExams(data);
    }, targetOrg);

    const scopedStudentIds = isLearnerAccount ? studentIds : undefined;
    const unsubResults = subscribeToExamResults(data => {
      if (data) setExamResults(data);
    }, targetOrg, scopedStudentIds);

    const unsubAssignments = subscribeToAssignments(data => {
      if (data) setAssignments(data);
    }, targetOrg);

    const unsubMaterials = subscribeToStudyMaterials(data => {
      if (data) setStudyMaterials(data);
    }, targetOrg);

    const unsubTimetable = subscribeToTimetableSlots(data => {
      if (data) setTimetableSlots(data);
    }, targetOrg);

    const unsubQuestions = subscribeToQuestions(data => {
      if (data) setQuestions(data);
    }, targetOrg);

    const unsubTestPapers = subscribeToTestPapers(data => {
      if (data) setTestPapers(data);
    }, targetOrg);

    const unsubTestAttempts = subscribeToTestAttempts(data => {
      if (data) setTestAttempts(data);
    }, targetOrg, scopedStudentIds);

    return () => {
      unsubTeachers();
      unsubExams();
      unsubResults();
      unsubAssignments();
      unsubMaterials();
      unsubTimetable();
      unsubQuestions();
      unsubTestPapers();
      unsubTestAttempts();
    };
  }, [currentOrg.id, currentUser.role, isLearnerAccount, isPlatformOwner, studentIds]);

  // Multi-Tenant Isolation: Filtered data views
  const tenantTeachers = useMemo(() => {
    if (isPlatformOwner) return teachers;
    return teachers.filter(t => t.orgId === currentOrg.id && (selectedBranchId === 'all' || t.branchId === selectedBranchId));
  }, [teachers, currentOrg.id, isPlatformOwner, selectedBranchId]);

  const tenantExams = useMemo(() => {
    if (isPlatformOwner) return exams;
    return exams.filter(e => e.orgId === currentOrg.id && (selectedBranchId === 'all' || e.branchId === selectedBranchId));
  }, [exams, currentOrg.id, isPlatformOwner, selectedBranchId]);

  const tenantExamResults = useMemo(() => {
    const tenantExamIds = new Set(tenantExams.map(e => e.id));
    return examResults.filter(r =>
      tenantExamIds.has(r.examId) &&
      (isPlatformOwner || r.orgId === currentOrg.id) &&
      (!isLearnerAccount || studentIds.includes(r.studentId))
    );
  }, [examResults, tenantExams, isPlatformOwner, currentOrg.id, isLearnerAccount, studentIds]);

  const tenantAssignments = useMemo(() => {
    if (isPlatformOwner) return assignments;
    return assignments.filter(a => a.orgId === currentOrg.id && (selectedBranchId === 'all' || a.branchId === selectedBranchId));
  }, [assignments, currentOrg.id, isPlatformOwner, selectedBranchId]);

  const tenantStudyMaterials = useMemo(() => {
    if (isPlatformOwner) return studyMaterials;
    return studyMaterials.filter(m => m.orgId === currentOrg.id && (selectedBranchId === 'all' || m.branchId === selectedBranchId));
  }, [studyMaterials, currentOrg.id, isPlatformOwner, selectedBranchId]);

  const tenantTimetable = useMemo(() => {
    if (isPlatformOwner) return timetableSlots;
    return timetableSlots.filter(t => t.orgId === currentOrg.id && (selectedBranchId === 'all' || t.branchId === selectedBranchId));
  }, [timetableSlots, currentOrg.id, isPlatformOwner, selectedBranchId]);

  const tenantQuestions = useMemo(() => {
    if (isLearnerAccount) return [];
    if (isPlatformOwner) return questions;
    return questions.filter(q => q.orgId === currentOrg.id && (selectedBranchId === 'all' || q.branchId === selectedBranchId));
  }, [questions, currentOrg.id, isLearnerAccount, isPlatformOwner, selectedBranchId]);

  const tenantTestPapers = useMemo(() => {
    if (isPlatformOwner) return testPapers;
    return testPapers.filter(p => p.orgId === currentOrg.id && (selectedBranchId === 'all' || p.branchId === selectedBranchId));
  }, [testPapers, currentOrg.id, isPlatformOwner, selectedBranchId]);

  const tenantTestAttempts = useMemo(() => {
    return testAttempts.filter(a =>
      (isPlatformOwner || a.orgId === currentOrg.id) &&
      (!isLearnerAccount || studentIds.includes(a.studentId))
    );
  }, [testAttempts, currentOrg.id, isLearnerAccount, isPlatformOwner, studentIds]);

  const addTeacher = (data: Omit<Teacher, 'id' | 'orgId' | 'userId' | 'joiningDate'> & Partial<Pick<Teacher, 'userId' | 'joiningDate'>>): Teacher => {
    const cleanDigits = (data.phone || '').replace(/[^0-9]/g, '').slice(-10);
    // Check if teacher with same phone number already exists in currentOrg to prevent duplicates
    const existing = teachers.find(t =>
      t.orgId === currentOrg.id &&
      cleanDigits &&
      t.phone.replace(/[^0-9]/g, '').slice(-10) === cleanDigits
    );

    if (existing) {
      const mergedBatches = Array.from(new Set([...(existing.assignedBatchIds || []), ...(data.assignedBatchIds || [])]));
      const updated: Teacher = {
        ...existing,
        ...data,
        id: existing.id,
        orgId: existing.orgId,
        userId: existing.userId,
        assignedBatchIds: mergedBatches
      };
      setTeachers(prev => prev.map(t => t.id === existing.id ? updated : t));
      persistTeacherToFirestore(updated);
      return updated;
    }

    const uniqueUserId = data.userId || `user-teach-${cleanDigits || Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const nextIntegerId = data.integerId || getNextTeacherIntegerId(teachers, currentOrg.id);

    const newTeacher: Teacher = {
      userId: uniqueUserId,
      joiningDate: data.joiningDate || new Date().toISOString().split('T')[0],
      ...data,
      id: `teach-${Date.now()}`,
      orgId: currentOrg.id,
      integerId: nextIntegerId
    };
    setTeachers(prev => [...prev, newTeacher]);
    persistTeacherToFirestore(newTeacher);
    return newTeacher;
  };

  const updateTeacher = (teacherId: string, updates: Partial<Teacher>) => {
    setTeachers(prev => prev.map(t => {
      if (t.id === teacherId) {
        const updated = { ...t, ...updates };
        persistTeacherToFirestore(updated);
        return updated;
      }
      return t;
    }));
  };

  const deleteTeacher = (teacherId: string) => {
    const target = teachers.find(t => t.id === teacherId);
    setTeachers(prev => prev.filter(t => t.id !== teacherId));
    deleteTeacherFromFirestore(teacherId, target?.userId);
  };

  const deduplicateTeachers = () => {
    const { cleaned, removed } = cleanAndDeduplicateTeachers(teachers);
    if (removed.length > 0) {
      setTeachers(cleaned);
      removed.forEach(r => deleteTeacherFromFirestore(r.id, r.userId));
      cleaned.forEach(c => persistTeacherToFirestore(c));
    }
    return { removedCount: removed.length, mergedCount: cleaned.length };
  };

  const createExam = (data: Omit<Exam, 'id' | 'orgId'>): Exam => {
    const newExam: Exam = {
      ...data,
      id: `exam-${Date.now()}`,
      orgId: currentOrg.id
    };
    setExams(prev => [newExam, ...prev]);
    persistExamToFirestore(newExam);
    return newExam;
  };

  const deleteExam = (examId: string) => {
    setExams(prev => prev.filter(e => e.id !== examId));
    deleteExamFromFirestore(examId);
  };

  const saveExamResults = (examId: string, marksData: { studentId: string; marksObtained: number; remarks?: string }[]) => {
    const exam = exams.find(e => e.id === examId);
    if (!exam) return;

    // Merge incoming marks into existing results for this exam so a single-student
    // auto-grade (online test) doesn't wipe other students' marks.
    const byStudent = new Map<string, { studentId: string; marksObtained: number; remarks?: string }>();
    examResults
      .filter(r => r.examId === examId)
      .forEach(r => byStudent.set(r.studentId, { studentId: r.studentId, marksObtained: r.marksObtained, remarks: r.teacherRemarks }));
    marksData.forEach(m => byStudent.set(m.studentId, { studentId: m.studentId, marksObtained: m.marksObtained, remarks: m.remarks }));

    const merged = Array.from(byStudent.values()).sort((a, b) => b.marksObtained - a.marksObtained);

    const newResults: ExamResult[] = merged.map((item, idx) => ({
      id: `res-${examId}-${item.studentId}`,
      orgId: exam.orgId,
      examId,
      studentId: item.studentId,
      marksObtained: item.marksObtained,
      percentage: Number(((item.marksObtained / exam.maxMarks) * 100).toFixed(1)),
      rank: idx + 1,
      percentile: Number((((merged.length - idx) / merged.length) * 100).toFixed(0)),
      teacherRemarks: item.remarks,
      status: 'graded'
    }));

    setExamResults(prev => {
      const filtered = prev.filter(r => r.examId !== examId);
      return [...newResults, ...filtered];
    });

    setExams(prev => prev.map(e => e.id === examId ? { ...e, status: 'graded' } : e));
    persistExamResultsToFirestore(examId, newResults, currentOrg.id);
  };

  // F10 — merge an imported all-India ranking sheet onto existing results. New
  // rows are created for students who had no internal marks yet so the imported
  // AIR is never lost; internal rank/percentile stay untouched.
  const importExternalResults = (examId: string, rows: ExternalRankRow[]): { updated: number; created: number } => {
    const exam = exams.find(e => e.id === examId);
    if (!exam) return { updated: 0, created: 0 };

    const { results, updated, created } = mergeExternalResults(examResults, examId, rows);
    const scopedResults = results.map(result =>
      result.examId === examId ? { ...result, orgId: exam.orgId } : result
    );
    setExamResults(scopedResults);

    const examRows = scopedResults.filter(r => r.examId === examId);
    persistExamResultsToFirestore(examId, examRows, currentOrg.id);
    return { updated, created };
  };

  const createAssignment = (data: Omit<Assignment, 'id' | 'orgId' | 'submissions'>): Assignment => {
    const newAssign: Assignment = {
      ...data,
      id: `assign-${Date.now()}`,
      orgId: currentOrg.id,
      submissions: []
    };
    setAssignments(prev => [newAssign, ...prev]);
    persistAssignmentToFirestore(newAssign);
    return newAssign;
  };

  const deleteAssignment = (assignId: string) => {
    setAssignments(prev => prev.filter(a => a.id !== assignId));
    deleteAssignmentFromFirestore(assignId);
  };

  const addStudyMaterial = (data: Omit<StudyMaterial, 'id' | 'orgId' | 'uploadedAt'>): StudyMaterial => {
    const newMat: StudyMaterial = {
      ...data,
      id: `mat-${Date.now()}`,
      orgId: currentOrg.id,
      uploadedAt: new Date().toISOString().split('T')[0]
    };
    setStudyMaterials(prev => [newMat, ...prev]);
    persistStudyMaterialToFirestore(newMat);
    return newMat;
  };

  const deleteStudyMaterial = (matId: string) => {
    // Find the material to get its fileUrl before removing from state
    const material = studyMaterials.find(m => m.id === matId);
    setStudyMaterials(prev => prev.filter(m => m.id !== matId));
    deleteStudyMaterialFromFirestore(matId);

    // Also delete the associated file from Firebase Storage to prevent orphaned files.
    // Only attempt if the URL is a Firebase Storage URL (contains firebasestorage.googleapis.com).
    if (material?.fileUrl && material.fileUrl.includes('firebasestorage.googleapis.com')) {
      try {
        const url = new URL(material.fileUrl);
        const encodedPath = url.pathname.split('/o/')[1];
        if (encodedPath) {
          const storagePath = decodeURIComponent(encodedPath.split('?')[0]);
          deleteFileFromStorage(storagePath).catch(err => {
            console.warn(`Could not delete storage file for material ${matId}:`, err);
          });
        }
      } catch (e) {
        console.warn('Could not parse storage URL for cleanup:', e);
      }
    }
  };

  // --- F6 — timetable CRUD (weekly schedule + optional live class link) --------
  const addTimetableSlot = (data: Omit<TimetableSlot, 'id' | 'orgId' | 'branchId'> & { branchId?: string }): TimetableSlot => {
    const newSlot: TimetableSlot = {
      ...data,
      id: `tt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      orgId: currentOrg.id,
      branchId:
        data.branchId ||
        (selectedBranchId !== 'all' ? selectedBranchId : currentOrg.branches?.[0]?.id || 'branch-1'),
      meetUrl: normalizeMeetUrl(data.meetUrl) || undefined,
      meetPassword: data.meetPassword?.trim() || undefined
    };
    setTimetableSlots(prev => [...prev, newSlot]);
    persistTimetableSlotToFirestore(newSlot);
    return newSlot;
  };

  const updateTimetableSlot = (slotId: string, updates: Partial<Omit<TimetableSlot, 'id' | 'orgId'>>) => {
    setTimetableSlots(prev => prev.map(slot => {
      if (slot.id !== slotId) return slot;
      const updated: TimetableSlot = {
        ...slot,
        ...updates,
        id: slot.id,
        orgId: slot.orgId
      };
      // Normalise only when the caller actually touched the link, so clearing a
      // previously-saved URL (meetUrl: '') really does remove it.
      if ('meetUrl' in updates) {
        updated.meetUrl = normalizeMeetUrl(updates.meetUrl) || undefined;
      }
      if ('meetPassword' in updates) {
        updated.meetPassword = updates.meetPassword?.trim() || undefined;
      }
      persistTimetableSlotToFirestore(updated);
      return updated;
    }));
  };

  const deleteTimetableSlot = (slotId: string) => {
    setTimetableSlots(prev => prev.filter(slot => slot.id !== slotId));
    deleteTimetableSlotFromFirestore(slotId);
  };

  // --- TEST STUDIO: Question Bank, Test Papers & Online Attempts ----------
  const addQuestion = (data: Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>): QuestionItem => {
    const newQ: QuestionItem = {
      ...data,
      id: `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      orgId: currentOrg.id,
      createdAt: new Date().toISOString()
    };
    setQuestions(prev => [newQ, ...prev]);
    persistQuestionToFirestore(newQ);
    return newQ;
  };

  const bulkAddQuestions = (items: Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>[]): QuestionItem[] => {
    const now = new Date().toISOString();
    const created = items.map((item, idx) => ({
      ...item,
      id: `q-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      orgId: currentOrg.id,
      createdAt: now
    }));
    setQuestions(prev => [...created, ...prev]);
    created.forEach(q => persistQuestionToFirestore(q));
    return created;
  };

  const updateQuestion = (questionId: string, updates: Partial<QuestionItem>) => {
    setQuestions(prev => prev.map(q => {
      if (q.id !== questionId) return q;
      const updated: QuestionItem = { ...q, ...updates, id: q.id, orgId: q.orgId };
      persistQuestionToFirestore(updated);
      return updated;
    }));
  };

  const deleteQuestion = (questionId: string) => {
    setQuestions(prev => prev.filter(q => q.id !== questionId));
    deleteQuestionFromFirestore(questionId);
  };

  const createTestPaper = (data: Omit<TestPaper, 'id' | 'orgId' | 'createdAt'>): TestPaper => {
    const newPaper: TestPaper = {
      ...data,
      id: `tp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      orgId: currentOrg.id,
      createdAt: new Date().toISOString()
    };
    setTestPapers(prev => [newPaper, ...prev]);
    persistTestPaperToFirestore(newPaper);
    return newPaper;
  };

  const updateTestPaper = (paperId: string, updates: Partial<TestPaper>) => {
    setTestPapers(prev => prev.map(p => {
      if (p.id !== paperId) return p;
      const updated: TestPaper = { ...p, ...updates, id: p.id, orgId: p.orgId };
      persistTestPaperToFirestore(updated);
      return updated;
    }));
  };

  const deleteTestPaper = (paperId: string) => {
    setTestPapers(prev => prev.filter(p => p.id !== paperId));
    deleteTestPaperFromFirestore(paperId);
  };

  const submitTestAttempt = (
    paperId: string,
    studentId: string,
    answers: Record<string, string>,
    startedAt: string,
    markedForReview: string[] = []
  ): TestAttempt | null => {
    const paper = testPapers.find(p => p.id === paperId);
    if (!paper) return null;

    const paperQuestions = paper.questionIds
      .map(qid => questions.find(q => q.id === qid))
      .filter((q): q is QuestionItem => Boolean(q));

    const summary = gradeTestAttempt(paperQuestions, answers);
    const attempt: TestAttempt = {
      id: `att-${paperId}-${studentId}`,
      orgId: currentOrg.id,
      testPaperId: paperId,
      examId: paper.examId,
      studentId,
      answers,
      markedForReview,
      startedAt,
      submittedAt: new Date().toISOString(),
      score: summary.score,
      maxScore: summary.maxScore || paper.totalMarks,
      correctCount: summary.correctCount,
      wrongCount: summary.wrongCount,
      unansweredCount: summary.unansweredCount,
      status: summary.needsManualReview ? 'submitted' : 'graded'
    };

    setTestAttempts(prev => {
      const rest = prev.filter(a => a.id !== attempt.id);
      return [attempt, ...rest];
    });
    persistTestAttemptToFirestore(attempt);

    if (paper.examId && !summary.needsManualReview) {
      saveExamResults(paper.examId, [
        { studentId, marksObtained: Math.max(0, summary.score), remarks: 'Auto-graded Online Test' }
      ]);
    }

    return attempt;
  };

  // Updates local state only. Used after a server-authoritative write so the
  // client does not double-write the record back to Firestore.
  const syncTestPaper = (paper: TestPaper) => {
    setTestPapers(prev => {
      if (!prev.some(item => item.id === paper.id)) return [paper, ...prev];
      return prev.map(item => (item.id === paper.id ? { ...item, ...paper } : item));
    });
  };

  const syncTestAttempt = (attempt: TestAttempt) => {
    setTestAttempts(prev => {
      if (!prev.some(item => item.id === attempt.id)) return [attempt, ...prev];
      return prev.map(item => (item.id === attempt.id ? { ...item, ...attempt } : item));
    });
  };

  const finalizeTestAttempt = (attemptId: string, finalScore: number, teacherRemarks?: string) => {
    const attempt = testAttempts.find(a => a.id === attemptId);
    if (!attempt) return;
    const paper = testPapers.find(p => p.id === attempt.testPaperId);
    const maxScore = attempt.maxScore || paper?.totalMarks || 0;
    const clamped = Math.max(0, Math.min(maxScore, Number(finalScore) || 0));

    const updated: TestAttempt = {
      ...attempt,
      score: Math.round(clamped * 100) / 100,
      status: 'graded',
      submittedAt: attempt.submittedAt || new Date().toISOString()
    };

    setTestAttempts(prev => prev.map(a => (a.id === attemptId ? updated : a)));
    persistTestAttemptToFirestore(updated);

    if (attempt.examId) {
      saveExamResults(attempt.examId, [
        { studentId: attempt.studentId, marksObtained: updated.score ?? 0, remarks: teacherRemarks || 'Manually reviewed online test' }
      ]);
    }
  };

  return (
    <AcademicContext.Provider
      value={{
        teachers: tenantTeachers,
        exams: tenantExams,
        examResults: tenantExamResults,
        assignments: tenantAssignments,
        studyMaterials: tenantStudyMaterials,
        timetableSlots: tenantTimetable,
        questions: tenantQuestions,
        testPapers: tenantTestPapers,
        testAttempts: tenantTestAttempts,
        addTeacher,
        updateTeacher,
        deleteTeacher,
        deduplicateTeachers,
        createExam,
        deleteExam,
        saveExamResults,
        importExternalResults,
        createAssignment,
        deleteAssignment,
        addStudyMaterial,
        deleteStudyMaterial,
        addTimetableSlot,
        updateTimetableSlot,
        deleteTimetableSlot,
        addQuestion,
        bulkAddQuestions,
        updateQuestion,
        deleteQuestion,
        createTestPaper,
        updateTestPaper,
        deleteTestPaper,
        submitTestAttempt,
        finalizeTestAttempt,
        syncTestPaper,
        syncTestAttempt
      }}
    >
      {children}
    </AcademicContext.Provider>
  );
};

export const useAcademics = () => {
  const context = useContext(AcademicContext);
  if (!context) {
    throw new Error('useAcademics must be used within an AcademicProvider');
  }
  return context;
};
