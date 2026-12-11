import { doc, writeBatch } from 'firebase/firestore';
import { db, auth } from './firebase';
import {
  MOCK_TEACHERS,
  MOCK_BATCHES,
  MOCK_STUDENTS,
  MOCK_INVOICES,
  MOCK_ATTENDANCE,
  MOCK_EXAMS,
  MOCK_EXAM_RESULTS,
  MOCK_ANNOUNCEMENTS,
  MOCK_INQUIRIES,
  MOCK_EXPENSES,
  MOCK_TIMETABLE,
  MOCK_SYLLABUS_TOPICS
} from '../data/mockData';

export interface SeedDemoSummary {
  batches: number;
  teachers: number;
  students: number;
  invoices: number;
  attendance: number;
  exams: number;
  examResults: number;
  announcements: number;
  inquiries: number;
  expenses: number;
  timetableSlots: number;
  syllabusTopics: number;
}

/**
 * Populates a target organization in Firestore with realistic sample data
 * cloned from the Apex Coaching Academy mock dataset, scoped cleanly to `orgId`.
 * Intended for DEV/testing use from an authenticated Center Admin session.
 */
export async function seedDemoDataForOrg(
  orgId: string,
  branchId?: string
): Promise<SeedDemoSummary> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) {
    throw new Error('You must be signed in as Center Admin to populate demo data.');
  }

  const targetBranchId = branchId || `branch-${orgId}-main`;
  const scopeId = (rawId: string) => `${orgId}_${rawId}`;

  const teachers = MOCK_TEACHERS.filter(t => t.orgId === 'org-apex').map(t => ({
    ...t,
    id: scopeId(t.id),
    orgId,
    branchId: targetBranchId,
    assignedBatchIds: (t.assignedBatchIds || []).map(scopeId)
  }));

  const batches = MOCK_BATCHES.filter(b => b.orgId === 'org-apex').map(b => ({
    ...b,
    id: scopeId(b.id),
    orgId,
    branchId: targetBranchId,
    teacherId: scopeId(b.teacherId),
    studentIds: (b.studentIds || []).map(scopeId)
  }));

  const students = MOCK_STUDENTS.filter(s => s.orgId === 'org-apex').map(s => {
    const { userId: _omitUser, ...rest } = s;
    const guardian = s.guardian ? { ...s.guardian } : undefined;
    if (guardian) {
      delete (guardian as { parentUserId?: string }).parentUserId;
    }
    return {
      ...rest,
      ...(guardian ? { guardian } : {}),
      id: scopeId(s.id),
      orgId,
      branchId: targetBranchId,
      batchIds: (s.batchIds || []).map(scopeId)
    };
  });

  const invoices = MOCK_INVOICES.filter(i => i.orgId === 'org-apex').map(i => ({
    ...i,
    id: scopeId(i.id),
    orgId,
    branchId: targetBranchId,
    studentId: scopeId(i.studentId),
    ...(i.batchId ? { batchId: scopeId(i.batchId) } : {})
  }));

  const attendance = MOCK_ATTENDANCE.filter(a => a.orgId === 'org-apex').map(a => ({
    ...a,
    id: scopeId(a.id),
    orgId,
    branchId: targetBranchId,
    batchId: scopeId(a.batchId),
    studentId: scopeId(a.studentId),
    markedByUserId: currentUid
  }));

  const exams = MOCK_EXAMS.filter(e => e.orgId === 'org-apex').map(e => ({
    ...e,
    id: scopeId(e.id),
    orgId,
    branchId: targetBranchId,
    batchId: scopeId(e.batchId)
  }));

  const apexExamIds = new Set(MOCK_EXAMS.filter(e => e.orgId === 'org-apex').map(e => e.id));
  const examResults = MOCK_EXAM_RESULTS.filter(r => apexExamIds.has(r.examId)).map(r => ({
    ...r,
    id: scopeId(r.id),
    orgId,
    examId: scopeId(r.examId),
    studentId: scopeId(r.studentId)
  }));

  const announcements = MOCK_ANNOUNCEMENTS.filter(a => a.orgId === 'org-apex').map(a => ({
    ...a,
    id: scopeId(a.id),
    orgId,
    branchId: targetBranchId,
    createdBy: currentUid,
    ...(a.targetBatchId ? { targetBatchId: scopeId(a.targetBatchId) } : {})
  }));

  const inquiries = MOCK_INQUIRIES.filter(inq => inq.orgId === 'org-apex').map(inq => ({
    ...inq,
    id: scopeId(inq.id),
    orgId,
    branchId: targetBranchId,
    createdByUserId: currentUid,
    ...(inq.interestedBatchIds
      ? { interestedBatchIds: inq.interestedBatchIds.map(scopeId) }
      : {}),
    ...(inq.convertedStudentId ? { convertedStudentId: scopeId(inq.convertedStudentId) } : {})
  }));

  const expenses = MOCK_EXPENSES.filter(exp => exp.orgId === 'org-apex').map(exp => ({
    ...exp,
    id: scopeId(exp.id),
    orgId,
    branchId: targetBranchId,
    recordedByUserId: currentUid
  }));

  const timetableSlots = MOCK_TIMETABLE.filter(slot => slot.orgId === 'org-apex').map(slot => ({
    ...slot,
    id: scopeId(slot.id),
    orgId,
    branchId: targetBranchId,
    batchId: scopeId(slot.batchId),
    teacherId: scopeId(slot.teacherId)
  }));

  const syllabusTopics = MOCK_SYLLABUS_TOPICS.filter(top => top.orgId === 'org-apex').map(top => ({
    ...top,
    id: scopeId(top.id),
    orgId,
    batchId: scopeId(top.batchId),
    updatedByUserId: currentUid
  }));

  const ops: Array<{ collectionName: string; id: string; data: Record<string, any> }> = [
    ...teachers.map(d => ({ collectionName: 'teachers', id: d.id, data: d })),
    ...batches.map(d => ({ collectionName: 'batches', id: d.id, data: d })),
    ...students.map(d => ({ collectionName: 'students', id: d.id, data: d })),
    ...invoices.map(d => ({ collectionName: 'invoices', id: d.id, data: d })),
    ...attendance.map(d => ({ collectionName: 'attendance', id: d.id, data: d })),
    ...exams.map(d => ({ collectionName: 'exams', id: d.id, data: d })),
    ...examResults.map(d => ({ collectionName: 'examResults', id: d.id, data: d })),
    ...announcements.map(d => ({ collectionName: 'announcements', id: d.id, data: d })),
    ...inquiries.map(d => ({ collectionName: 'inquiries', id: d.id, data: d })),
    ...expenses.map(d => ({ collectionName: 'expenses', id: d.id, data: d })),
    ...timetableSlots.map(d => ({ collectionName: 'timetableSlots', id: d.id, data: d })),
    ...syllabusTopics.map(d => ({ collectionName: 'syllabusTopics', id: d.id, data: d }))
  ];

  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + CHUNK_SIZE)) {
      const cleanData = Object.fromEntries(
        Object.entries(op.data).filter(([, v]) => v !== undefined)
      );
      batch.set(doc(db, op.collectionName, op.id), cleanData);
    }
    await batch.commit();
  }

  return {
    batches: batches.length,
    teachers: teachers.length,
    students: students.length,
    invoices: invoices.length,
    attendance: attendance.length,
    exams: exams.length,
    examResults: examResults.length,
    announcements: announcements.length,
    inquiries: inquiries.length,
    expenses: expenses.length,
    timetableSlots: timetableSlots.length,
    syllabusTopics: syllabusTopics.length
  };
}
