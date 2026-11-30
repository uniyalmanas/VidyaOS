import type {
  Assignment,
  AttendanceRecord,
  Batch,
  Exam,
  ExamResult,
  Expense,
  FeeInvoice,
  Inquiry,
  LeaveRequest,
  SalarySlip,
  Student,
  SyllabusTopic,
  TeacherAttendance,
  TimetableSlot
} from '../types';
import { getIndiaDateString } from './date';
import {
  buildProfitAndLoss,
  incomeForMonth,
  monthKeyFromDate,
  shiftMonthKey
} from './finance';
import { nextPaymentDueDate } from './installments';
import { batchCoverage } from './syllabus';

/**
 * Shared visualization calculations.
 *
 * Every function here is pure and operates only on arrays that AppContext has
 * already scoped to the active tenant. No Firestore reads, no mock values and
 * no fabricated targets. If a source collection is empty the result is an
 * honest zero/empty result, which the charts render as an empty state.
 */

export interface NamedValue {
  key: string;
  label: string;
  value: number;
  /** Explicit semantic colour; charts fall back to the categorical palette. */
  color?: string;
  /** Optional secondary measure (capacity, billed amount, record count, …). */
  secondary?: number;
  /** Short human-readable context rendered in legends and tooltips. */
  meta?: string;
}

export interface TrendPoint {
  key: string;
  label: string;
  /** `null` renders as a gap — it never means zero. */
  value: number | null;
  secondary?: number;
}

const pad = (value: number) => String(value).padStart(2, '0');

const sum = (values: number[]) => values.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0);

const safePct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** ExamResult.percentage is already 0–100, so it must be averaged, not re-scaled. */
const averagePct = (values: number[]) => (values.length > 0 ? Math.round(sum(values) / values.length) : 0);

const money = (value: number) => Math.max(0, Math.round(value));

export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatCompactINR(value: number): string {
  const amount = Number.isFinite(value) ? value : 0;
  if (Math.abs(amount) < 100000) return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  return `₹${new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(amount)}`;
}

/** India-calendar date keys, oldest first. */
export function lastDateKeys(days: number, today: string = getIndiaDateString()): string[] {
  const [year, month, day] = today.split('-').map(Number);
  if (!year || !month || !day) return [];
  const keys: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1, day - offset));
    keys.push(`${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`);
  }
  return keys;
}

/** Calendar-month keys, oldest first, ending with the current month. */
export function lastMonthKeys(count: number, today: string = getIndiaDateString()): string[] {
  const current = monthKeyFromDate(today);
  if (!current) return [];
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) keys.push(shiftMonthKey(current, -offset));
  return keys;
}

const shortMonth = (monthKey: string) => {
  const [year, month] = monthKey.split('-');
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  return new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(date);
};

const shortDate = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(date);
};

// ---------------------------------------------------------------------------
// Fees & collections
// ---------------------------------------------------------------------------

export const FEE_STATUS_COLORS: Record<FeeInvoice['status'], string> = {
  paid: '#16A34A',
  partially_paid: '#F59E0B',
  pending: '#6366F1',
  overdue: '#EF4444',
  verification_pending: '#0EA5E9'
};

export interface FeeAnalytics {
  billed: number;
  collected: number;
  outstanding: number;
  overdue: number;
  unverified: number;
  collectionPct: number;
  invoiceCount: number;
  statusDistribution: NamedValue[];
  paymentMethodDistribution: NamedValue[];
  monthlyCollections: TrendPoint[];
  batchCollections: NamedValue[];
  installmentTrend: TrendPoint[];
}

/**
 * Revenue is *only* `invoice.paidAmount` (money actually recorded as received).
 * Pending UPI submissions are reported separately as `unverified` receivables
 * and are never added to collected revenue. Payment entries are used only for
 * the method/month breakdown — they are never added on top of paidAmount.
 */
export function buildFeeAnalytics(
  invoices: FeeInvoice[],
  batches: Batch[],
  pendingSubmissions: { amount: number }[] = [],
  months = 6,
  today: string = getIndiaDateString()
): FeeAnalytics {
  const billed = money(sum(invoices.map(invoice => invoice.netAmount ?? 0)));
  const collected = money(sum(invoices.map(invoice => invoice.paidAmount ?? 0)));
  const outstanding = money(sum(invoices.map(invoice => Math.max(0, (invoice.netAmount ?? 0) - (invoice.paidAmount ?? 0)))));
  const overdue = money(sum(invoices.map(invoice => {
    const balance = Math.max(0, (invoice.netAmount ?? 0) - (invoice.paidAmount ?? 0));
    if (balance <= 0) return 0;
    const dueDate = nextPaymentDueDate(invoice);
    return invoice.status === 'overdue' || (dueDate && dueDate < today) ? balance : 0;
  })));
  const unverified = money(sum(pendingSubmissions.map(submission => submission.amount ?? 0)));

  const statusCounts = new Map<FeeInvoice['status'], { count: number; amount: number }>();
  invoices.forEach(invoice => {
    const status = invoice.status ?? 'pending';
    const entry = statusCounts.get(status) || { count: 0, amount: 0 };
    entry.count += 1;
    entry.amount += Math.max(0, (invoice.netAmount ?? 0) - (invoice.paidAmount ?? 0));
    statusCounts.set(status, entry);
  });
  const statusLabels: Record<FeeInvoice['status'], string> = {
    paid: 'Paid',
    partially_paid: 'Partially paid',
    pending: 'Pending',
    overdue: 'Overdue',
    verification_pending: 'Verification pending'
  };
  const statusDistribution: NamedValue[] = [...statusCounts.entries()]
    .map(([status, entry]) => ({
      key: status,
      label: statusLabels[status],
      value: entry.count,
      meta: `${formatCompactINR(entry.amount)} outstanding`,
      color: FEE_STATUS_COLORS[status]
    }))
    .sort((a, b) => b.value - a.value);

  const methodTotals = new Map<string, number>();
  invoices.forEach(invoice => {
    (invoice.payments || []).forEach(payment => {
      if (payment.status === 'rejected' || payment.status === 'pending_verification') return;
      const method = payment.paymentMethod || 'Cash';
      methodTotals.set(method, (methodTotals.get(method) || 0) + (payment.amount || 0));
    });
  });
  const paymentMethodDistribution: NamedValue[] = [...methodTotals.entries()]
    .map(([method, value]) => ({ key: method, label: method, value: money(value) }))
    .sort((a, b) => b.value - a.value);

  const monthlyCollections: TrendPoint[] = lastMonthKeys(months, today).map(key => ({
    key,
    label: shortMonth(key),
    value: money(incomeForMonth(invoices, key).total)
  }));

  const batchMap = new Map<string, { label: string; billed: number; collected: number }>();
  invoices.forEach(invoice => {
    const key = invoice.batchId || 'unassigned';
    const batch = batches.find(item => item.id === invoice.batchId);
    const entry = batchMap.get(key) || { label: batch?.name || 'Unassigned', billed: 0, collected: 0 };
    entry.billed += invoice.netAmount ?? 0;
    entry.collected += invoice.paidAmount ?? 0;
    batchMap.set(key, entry);
  });
  const batchCollections: NamedValue[] = [...batchMap.entries()]
    .map(([key, entry]) => ({
      key,
      label: entry.label,
      value: money(entry.collected),
      secondary: money(entry.billed),
      meta: `${formatCompactINR(entry.billed)} billed`
    }))
    .sort((a, b) => b.value - a.value);

  const installmentMap = new Map<string, { amount: number; paid: number }>();
  invoices.forEach(invoice => {
    (invoice.installments || []).forEach(installment => {
      const key = monthKeyFromDate(installment.dueDate);
      if (!key) return;
      const entry = installmentMap.get(key) || { amount: 0, paid: 0 };
      entry.amount += installment.amount || 0;
      entry.paid += installment.paidAmount || 0;
      installmentMap.set(key, entry);
    });
  });
  const installmentTrend: TrendPoint[] = [...installmentMap.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, entry]) => ({
      key,
      label: shortMonth(key),
      value: money(entry.paid),
      secondary: money(entry.amount)
    }));

  return {
    billed,
    collected,
    outstanding,
    overdue,
    unverified,
    collectionPct: safePct(collected, billed),
    invoiceCount: invoices.length,
    statusDistribution,
    paymentMethodDistribution,
    monthlyCollections,
    batchCollections,
    installmentTrend
  };
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

/** Mirrors the existing student-directory rule that colours <80% as at-risk. */
export const LOW_ATTENDANCE_THRESHOLD = 80;
const MIN_RECORDS_FOR_ATTENTION = 3;

export interface AttendanceAnalytics {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendancePct: number;
  statusDistribution: NamedValue[];
  dailyTrend: TrendPoint[];
  batchComparison: NamedValue[];
  needsAttention: { studentId: string; name: string; pct: number; marked: number }[];
}

export function buildAttendanceAnalytics(
  records: AttendanceRecord[],
  students: Student[],
  batches: Batch[],
  days = 7,
  batchId = 'all',
  today: string = getIndiaDateString()
): AttendanceAnalytics {
  const keys = lastDateKeys(days, today);
  const keySet = new Set(keys);
  const scoped = records.filter(record =>
    keySet.has(record.date) && (batchId === 'all' || record.batchId === batchId)
  );

  const present = scoped.filter(record => record.status === 'present').length;
  const late = scoped.filter(record => record.status === 'late').length;
  const absent = scoped.filter(record => record.status === 'absent').length;
  const excused = scoped.filter(record => record.status === 'excused').length;
  const total = scoped.length;

  const statusDistribution: NamedValue[] = [
    { key: 'present', label: 'Present', value: present, color: '#16A34A' },
    { key: 'late', label: 'Late', value: late, color: '#F59E0B' },
    { key: 'absent', label: 'Absent', value: absent, color: '#EF4444' },
    { key: 'excused', label: 'Excused', value: excused, color: '#94A3B8' }
  ].filter(entry => entry.value > 0);

  const dailyTrend: TrendPoint[] = keys.map(key => {
    const dayRecords = scoped.filter(record => record.date === key);
    const attended = dayRecords.filter(record => record.status === 'present' || record.status === 'late').length;
    return {
      key,
      label: shortDate(key),
      value: dayRecords.length > 0 ? safePct(attended, dayRecords.length) : null,
      secondary: dayRecords.length
    };
  });

  const batchComparison: NamedValue[] = batches
    .filter(batch => batchId === 'all' || batch.id === batchId)
    .map(batch => {
      const batchRecords = scoped.filter(record => record.batchId === batch.id);
      const attended = batchRecords.filter(record => record.status === 'present' || record.status === 'late').length;
      return {
        key: batch.id,
        label: batch.name,
        value: batchRecords.length > 0 ? safePct(attended, batchRecords.length) : 0,
        secondary: batchRecords.length,
        meta: `${batchRecords.length} marked`
      };
    })
    .filter(entry => (entry.secondary ?? 0) > 0)
    .sort((a, b) => b.value - a.value);

  const needsAttention: { studentId: string; name: string; pct: number; marked: number }[] = [];
  students.forEach(student => {
    if (student.status !== 'active') return;
    const studentRecords = records.filter(record =>
      record.studentId === student.id && (batchId === 'all' || record.batchId === batchId)
    );
    if (studentRecords.length < MIN_RECORDS_FOR_ATTENTION) return;
    const attended = studentRecords.filter(record => record.status === 'present' || record.status === 'late').length;
    const rate = safePct(attended, studentRecords.length);
    if (rate < LOW_ATTENDANCE_THRESHOLD) {
      needsAttention.push({ studentId: student.id, name: student.name, pct: rate, marked: studentRecords.length });
    }
  });
  needsAttention.sort((a, b) => a.pct - b.pct);

  return {
    total,
    present,
    absent,
    late,
    excused,
    attendancePct: safePct(present + late, total),
    statusDistribution,
    dailyTrend,
    batchComparison,
    needsAttention
  };
}

// ---------------------------------------------------------------------------
// Enrolment & capacity
// ---------------------------------------------------------------------------

export interface EnrolmentAnalytics {
  active: number;
  inactive: number;
  byBatch: NamedValue[];
  byClass: NamedValue[];
  byGender: NamedValue[];
  byAcademicYear: NamedValue[];
  monthlyAdmissions: TrendPoint[];
  capacityByBatch: NamedValue[];
  overallCapacityPct: number;
}

export function buildEnrolmentAnalytics(
  students: Student[],
  batches: Batch[],
  months = 12,
  today: string = getIndiaDateString()
): EnrolmentAnalytics {
  const activeStudents = students.filter(student => student.status === 'active');
  const activeBatches = batches.filter(batch => batch.status === 'active');

  const batchCounts = new Map<string, number>();
  activeStudents.forEach(student => {
    if (student.batchIds.length === 0) batchCounts.set('unassigned', (batchCounts.get('unassigned') || 0) + 1);
    student.batchIds.forEach(id => batchCounts.set(id, (batchCounts.get(id) || 0) + 1));
  });
  const byBatch: NamedValue[] = [
    ...batches.map(batch => ({
      key: batch.id,
      label: batch.name,
      value: batchCounts.get(batch.id) || 0,
      secondary: batch.capacity || 0
    })),
    ...(batchCounts.has('unassigned')
      ? [{ key: 'unassigned', label: 'Unassigned', value: batchCounts.get('unassigned') || 0 }]
      : [])
  ].filter(entry => entry.value > 0).sort((a, b) => b.value - a.value);

  const countBy = (choose: (student: Student) => string): NamedValue[] => {
    const map = new Map<string, number>();
    activeStudents.forEach(student => {
      const key = choose(student) || 'Unknown';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return [...map.entries()]
      .map(([key, value]) => ({ key, label: key, value }))
      .sort((a, b) => b.value - a.value);
  };

  const yearMap = new Map<string, number>();
  activeBatches.forEach(batch => {
    const year = batch.academicYear || 'Not set';
    yearMap.set(year, (yearMap.get(year) || 0) + (batch.studentIds?.length || 0));
  });

  const monthMap = new Map<string, number>();
  activeStudents.forEach(student => {
    const key = monthKeyFromDate(student.admissionDate);
    if (key) monthMap.set(key, (monthMap.get(key) || 0) + 1);
  });

  const capacityByBatch: NamedValue[] = batches
    .filter(batch => batch.status === 'active' && batch.capacity > 0)
    .map(batch => {
      const enrolled = batch.studentIds?.length || 0;
      return {
        key: batch.id,
        label: batch.name,
        value: enrolled,
        secondary: batch.capacity,
        meta: `${safePct(enrolled, batch.capacity)}% full`
      };
    })
    .sort((a, b) => safePct(b.value, b.secondary || 0) - safePct(a.value, a.secondary || 0));

  return {
    active: activeStudents.length,
    inactive: students.length - activeStudents.length,
    byBatch,
    byClass: countBy(student => student.classGrade),
    byGender: countBy(student => student.gender),
    byAcademicYear: [...yearMap.entries()]
      .map(([key, value]) => ({ key, label: key, value }))
      .sort((a, b) => (a.label < b.label ? 1 : -1)),
    monthlyAdmissions: lastMonthKeys(months, today).map(key => ({
      key,
      label: shortMonth(key),
      value: monthMap.get(key) || 0
    })),
    capacityByBatch,
    overallCapacityPct: safePct(
      sum(capacityByBatch.map(entry => entry.value)),
      sum(capacityByBatch.map(entry => entry.secondary || 0))
    )
  };
}

// ---------------------------------------------------------------------------
// Examinations
// ---------------------------------------------------------------------------

export interface ExamAnalytics {
  averagePct: number | null;
  resultsCount: number;
  passRatePct: number | null;
  examTrend: TrendPoint[];
  byBatch: NamedValue[];
  marksDistribution: NamedValue[];
  topPerformers: { studentId: string; name: string; averagePct: number; exams: number }[];
  rankingReliable: boolean;
}

export function buildExamAnalytics(
  exams: Exam[],
  results: ExamResult[],
  students: Student[],
  batches: Batch[]
): ExamAnalytics {
  const graded = results.filter(result => result.status === 'graded');
  const examMap = new Map(exams.map(exam => [exam.id, exam]));
  const gradedExams = exams.filter(exam => exam.status === 'graded');

  const examTrend: TrendPoint[] = gradedExams
    .map(exam => {
      const examResults = graded.filter(result => result.examId === exam.id);
      return {
        key: exam.id,
        label: exam.title.length > 20 ? `${exam.title.slice(0, 19)}…` : exam.title,
        value: examResults.length > 0 ? averagePct(examResults.map(result => result.percentage ?? 0)) : null,
        secondary: examResults.length
      };
    })
    .filter(point => point.value !== null)
    .sort((a, b) => {
      const examA = examMap.get(a.key);
      const examB = examMap.get(b.key);
      return (examA?.examDate || '') < (examB?.examDate || '') ? -1 : 1;
    });

  const batchScores = new Map<string, number[]>();
  graded.forEach(result => {
    const student = students.find(item => item.id === result.studentId);
    const batchId = student?.batchIds[0] || 'unassigned';
    const list = batchScores.get(batchId) || [];
    list.push(result.percentage ?? 0);
    batchScores.set(batchId, list);
  });
  const byBatch: NamedValue[] = [...batchScores.entries()]
    .map(([key, scores]) => ({
      key,
      label: batches.find(batch => batch.id === key)?.name || 'Unassigned',
      value: averagePct(scores),
      secondary: scores.length
    }))
    .sort((a, b) => b.value - a.value);

  const buckets = [
    { key: '0-40', label: '0–40%', min: 0, max: 40 },
    { key: '41-60', label: '41–60%', min: 41, max: 60 },
    { key: '61-80', label: '61–80%', min: 61, max: 80 },
    { key: '81-100', label: '81–100%', min: 81, max: 100 }
  ];
  const marksDistribution: NamedValue[] = buckets.map(bucket => ({
    key: bucket.key,
    label: bucket.label,
    value: graded.filter(result => {
      const pct = result.percentage ?? 0;
      return pct >= bucket.min && pct <= bucket.max;
    }).length
  }));

  let passCount = 0;
  let passDenominator = 0;
  graded.forEach(result => {
    const exam = examMap.get(result.examId);
    if (!exam || !exam.maxMarks || !exam.passingMarks) return;
    passDenominator += 1;
    const requiredPct = (exam.passingMarks / exam.maxMarks) * 100;
    if ((result.percentage ?? 0) >= requiredPct) passCount += 1;
  });

  // A rank is only meaningful when a graded exam has results for at least half
  // of its batch. Otherwise rankings are suppressed and flagged as unreliable.
  const reliableExamIds = gradedExams
    .filter(exam => {
      const batch = batches.find(item => item.id === exam.batchId);
      const expected = Math.max(1, Math.floor((batch?.studentIds?.length || 0) / 2));
      return graded.filter(result => result.examId === exam.id).length >= expected;
    })
    .map(exam => exam.id);
  const reliableSet = new Set(reliableExamIds);
  const studentScores = new Map<string, number[]>();
  graded.forEach(result => {
    if (!reliableSet.has(result.examId)) return;
    const list = studentScores.get(result.studentId) || [];
    list.push(result.percentage ?? 0);
    studentScores.set(result.studentId, list);
  });
  const topPerformers = [...studentScores.entries()]
    .filter(([, scores]) => scores.length > 0)
    .map(([studentId, scores]) => ({
      studentId,
      name: students.find(student => student.id === studentId)?.name || 'Student',
      averagePct: averagePct(scores),
      exams: scores.length
    }))
    .sort((a, b) => b.averagePct - a.averagePct)
    .slice(0, 5);

  return {
    averagePct: graded.length > 0 ? averagePct(graded.map(result => result.percentage ?? 0)) : null,
    resultsCount: graded.length,
    passRatePct: passDenominator > 0 ? safePct(passCount, passDenominator) : null,
    examTrend,
    byBatch,
    marksDistribution,
    topPerformers,
    rankingReliable: topPerformers.length > 0
  };
}

// ---------------------------------------------------------------------------
// Admissions & growth
// ---------------------------------------------------------------------------

export interface InquiryAnalytics {
  total: number;
  converted: number;
  lost: number;
  conversionPct: number;
  byStatus: NamedValue[];
  bySource: NamedValue[];
  interestedBatches: NamedValue[];
  monthly: TrendPoint[];
}

const INQUIRY_STATUS_LABEL: Record<Inquiry['status'], string> = {
  new: 'New',
  contacted: 'Contacted',
  demo_booked: 'Demo booked',
  joined: 'Joined',
  lost: 'Lost'
};

const INQUIRY_STATUS_COLOR: Record<Inquiry['status'], string> = {
  new: '#4F46E5',
  contacted: '#0EA5E9',
  demo_booked: '#7C3AED',
  joined: '#16A34A',
  lost: '#EF4444'
};

const INQUIRY_SOURCE_LABEL: Record<string, string> = {
  walkin: 'Walk-in',
  call: 'Call',
  whatsapp: 'WhatsApp',
  referral: 'Referral',
  online: 'Online',
  other: 'Other'
};

export function buildInquiryAnalytics(
  inquiries: Inquiry[],
  batches: Batch[],
  months = 12,
  today: string = getIndiaDateString()
): InquiryAnalytics {
  const statusMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  const batchMap = new Map<string, number>();
  const monthMap = new Map<string, { total: number; converted: number }>();

  inquiries.forEach(inquiry => {
    const status = inquiry.status || 'new';
    statusMap.set(status, (statusMap.get(status) || 0) + 1);
    const source = inquiry.source || 'other';
    sourceMap.set(source, (sourceMap.get(source) || 0) + 1);
    (inquiry.interestedBatchIds || []).forEach(batchId => {
      batchMap.set(batchId, (batchMap.get(batchId) || 0) + 1);
    });
    const date = new Date(inquiry.createdAtMs || 0);
    const key = Number.isFinite(date.getTime()) ? monthKeyFromDate(getIndiaDateString(date)) : '';
    if (key) {
      const entry = monthMap.get(key) || { total: 0, converted: 0 };
      entry.total += 1;
      if (status === 'joined') entry.converted += 1;
      monthMap.set(key, entry);
    }
  });

  const converted = inquiries.filter(inquiry => inquiry.status === 'joined').length;
  const lost = inquiries.filter(inquiry => inquiry.status === 'lost').length;

  return {
    total: inquiries.length,
    converted,
    lost,
    conversionPct: safePct(converted, inquiries.length),
    byStatus: [...statusMap.entries()]
      .map(([key, value]) => ({
        key,
        label: INQUIRY_STATUS_LABEL[key as Inquiry['status']] || key,
        value,
        color: INQUIRY_STATUS_COLOR[key as Inquiry['status']]
      }))
      .sort((a, b) => b.value - a.value),
    bySource: [...sourceMap.entries()]
      .map(([key, value]) => ({ key, label: INQUIRY_SOURCE_LABEL[key] || key, value }))
      .sort((a, b) => b.value - a.value),
    interestedBatches: [...batchMap.entries()]
      .map(([key, value]) => ({
        key,
        label: batches.find(batch => batch.id === key)?.name || 'Unknown batch',
        value
      }))
      .sort((a, b) => b.value - a.value),
    monthly: lastMonthKeys(months, today).map(key => ({
      key,
      label: shortMonth(key),
      value: monthMap.get(key)?.total || 0,
      secondary: monthMap.get(key)?.converted || 0
    }))
  };
}

// ---------------------------------------------------------------------------
// Operations — staff, leaves, syllabus, homework, timetable
// ---------------------------------------------------------------------------

export interface OperationsAnalytics {
  leaveByStatus: NamedValue[];
  leaveByCategory: NamedValue[];
  teacherAttendance: NamedValue[];
  salarySlipStatus: NamedValue[];
  syllabusCoverage: NamedValue[];
  homeworkCompletion: NamedValue[];
  timetableByDay: NamedValue[];
  classroomUtilization: NamedValue[];
}

const OPERATION_STATUS_COLOR: Record<string, string> = {
  pending: '#F59E0B', approved: '#16A34A', rejected: '#EF4444',
  present: '#16A34A', absent: '#EF4444', half_day: '#F59E0B', on_leave: '#94A3B8',
  draft: '#94A3B8', issued: '#0EA5E9', paid: '#16A34A'
};

const withStatusColor = (rows: NamedValue[]): NamedValue[] =>
  rows.map(row => ({ ...row, color: OPERATION_STATUS_COLOR[row.key] }));

export function buildOperationsAnalytics(input: {
  leaveRequests: LeaveRequest[];
  teacherAttendance: TeacherAttendance[];
  salarySlips: SalarySlip[];
  syllabusTopics: SyllabusTopic[];
  batches: Batch[];
  assignments: Assignment[];
  timetableSlots: TimetableSlot[];
}): OperationsAnalytics {
  const countBy = <T,>(items: T[], choose: (item: T) => string, labels?: Record<string, string>): NamedValue[] => {
    const map = new Map<string, number>();
    items.forEach(item => {
      const key = choose(item) || 'Other';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return [...map.entries()]
      .map(([key, value]) => ({ key, label: labels?.[key] || key, value }))
      .sort((a, b) => b.value - a.value);
  };

  const homeworkCompletion = input.assignments
    .map(assignment => {
      const submissions = assignment.submissions || [];
      const done = submissions.filter(item => item.status === 'submitted' || item.status === 'reviewed' || item.status === 'late').length;
      return {
        key: assignment.id,
        label: assignment.title.length > 26 ? `${assignment.title.slice(0, 25)}…` : assignment.title,
        value: submissions.length > 0 ? safePct(done, submissions.length) : 0,
        secondary: submissions.length,
        meta: `${done}/${submissions.length} submitted`
      };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  return {
    leaveByStatus: withStatusColor(countBy(input.leaveRequests, item => item.status, {
      pending: 'Pending',
      approved: 'Approved',
      rejected: 'Rejected'
    })),
    leaveByCategory: countBy(input.leaveRequests, item => item.category, {
      sick: 'Sick', family: 'Family', exam: 'Exam', other: 'Other'
    }),
    teacherAttendance: withStatusColor(countBy(input.teacherAttendance, item => item.status, {
      present: 'Present', absent: 'Absent', half_day: 'Half day', on_leave: 'On leave'
    })),
    salarySlipStatus: withStatusColor(countBy(input.salarySlips, item => item.status, {
      draft: 'Draft', issued: 'Issued', paid: 'Paid'
    })),
    syllabusCoverage: batchCoverage(input.syllabusTopics, input.batches.map(batch => ({ id: batch.id })))
      .filter(row => row.total > 0)
      .map(row => ({
        key: row.batchId,
        label: input.batches.find(batch => batch.id === row.batchId)?.name || 'Batch',
        value: row.pct,
        secondary: row.total,
        meta: `${row.completed}/${row.total} chapters`
      })),
    homeworkCompletion,
    timetableByDay: countBy(input.timetableSlots, item => item.dayOfWeek, {
      Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat'
    }),
    classroomUtilization: countBy(input.timetableSlots, item => item.classroom || 'Unassigned')
  };
}

// ---------------------------------------------------------------------------
// Profit & loss trend (delegates to the existing finance calculation)
// ---------------------------------------------------------------------------

export interface ProfitTrendPoint extends TrendPoint {
  expense: number;
  net: number;
}

export function buildProfitTrend(
  invoices: FeeInvoice[],
  expenses: Expense[],
  salarySlips: SalarySlip[],
  months = 6,
  today: string = getIndiaDateString()
): ProfitTrendPoint[] {
  return lastMonthKeys(months, today).map(key => {
    const pnl = buildProfitAndLoss(key, { invoices, expenses, salarySlips });
    return {
      key,
      label: shortMonth(key),
      value: pnl.income,
      secondary: pnl.income,
      expense: pnl.expense,
      net: pnl.net
    };
  });
}
