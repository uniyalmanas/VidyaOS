/**
 * Pure-calculation checks for the analytics layer.
 * Run with: npm run test:analytics
 */
import assert from 'node:assert/strict';
import {
  buildAttendanceAnalytics,
  buildExamAnalytics,
  buildFeeAnalytics,
  buildInquiryAnalytics
} from './src/lib/analytics';
import type {
  AttendanceRecord,
  Batch,
  Exam,
  ExamResult,
  FeeInvoice,
  Inquiry,
  Student
} from './src/types';

const TODAY = '2026-11-30';
const ORG = 'org-test';
const BRANCH = 'branch-test';

function invoice(overrides: Partial<FeeInvoice>): FeeInvoice {
  return {
    id: 'inv-1',
    orgId: ORG,
    branchId: BRANCH,
    studentId: 'student-1',
    invoiceNo: 'INV-1',
    monthYear: 'November 2026',
    title: 'Monthly fee',
    amount: 1000,
    discount: 0,
    lateFee: 0,
    netAmount: 1000,
    paidAmount: 0,
    dueDate: '2026-12-05',
    status: 'pending',
    payments: [],
    createdAt: '2026-11-01T00:00:00.000Z',
    ...overrides
  };
}

function student(id: string, overrides: Partial<Student> = {}): Student {
  return {
    id,
    orgId: ORG,
    branchId: BRANCH,
    enrollmentNo: id,
    rollNo: id,
    name: id,
    gender: 'Other',
    classGrade: 'Class 10',
    board: 'Board level',
    schoolName: 'Test School',
    dateOfBirth: '2010-01-01',
    admissionDate: '2026-01-01',
    phone: '',
    address: '',
    avatar: '',
    batchIds: ['batch-1'],
    guardian: { fatherName: '', fatherPhone: '', parentUserId: '' },
    status: 'active',
    ...overrides
  };
}

function batch(id: string, studentIds: string[]): Batch {
  return {
    id,
    orgId: ORG,
    branchId: BRANCH,
    name: id,
    subject: 'Mathematics',
    classGrade: 'Class 10',
    teacherId: 'teacher-1',
    classroom: 'Hall 1',
    scheduleDays: ['Mon'],
    timeSlot: '17:00 - 18:30',
    capacity: 10,
    studentIds,
    feeAmountMonthly: 1000,
    academicYear: '2026-27',
    status: 'active'
  };
}

function attendance(id: string, studentId: string, date: string, status: AttendanceRecord['status']): AttendanceRecord {
  return {
    id,
    orgId: ORG,
    branchId: BRANCH,
    batchId: 'batch-1',
    studentId,
    date,
    status,
    markedByUserId: 'teacher-1',
    markedAt: `${date}T10:00:00.000Z`
  };
}

function exam(id: string, status: Exam['status'] = 'graded'): Exam {
  return {
    id,
    orgId: ORG,
    branchId: BRANCH,
    batchId: 'batch-1',
    title: id,
    subject: 'Mathematics',
    examDate: '2026-11-20',
    timeSlot: '17:00',
    maxMarks: 100,
    passingMarks: 40,
    status
  };
}

function result(id: string, examId: string, studentId: string, percentage: number): ExamResult {
  return {
    id,
    examId,
    studentId,
    marksObtained: percentage,
    percentage,
    status: 'graded'
  };
}

function inquiry(id: string, status: Inquiry['status'], createdAtMs: number): Inquiry {
  return {
    id,
    orgId: ORG,
    branchId: BRANCH,
    name: id,
    phone: '9999999999',
    status,
    notes: [],
    createdByUserId: 'admin-1',
    createdByName: 'Admin',
    createdAt: new Date(createdAtMs).toISOString(),
    createdAtMs,
    source: 'walkin'
  };
}

function checkFees() {
  const invoices = [
    invoice({
      id: 'paid',
      netAmount: 1000,
      paidAmount: 1000,
      status: 'paid',
      payments: [{
        id: 'pay-1', invoiceId: 'paid', amount: 1000, paymentDate: '2026-11-05',
        paymentMethod: 'UPI', transactionRef: 'UTR1', receivedBy: 'Admin', receiptNo: 'R1', status: 'verified'
      }]
    }),
    invoice({ id: 'partial', netAmount: 2000, paidAmount: 500, status: 'partially_paid', dueDate: '2026-11-01' }),
    invoice({ id: 'future', netAmount: 500, paidAmount: 0, status: 'pending', dueDate: '2026-12-05' })
  ];
  const analytics = buildFeeAnalytics(invoices, [], [{ amount: 300 }], 6, TODAY);

  assert.equal(analytics.billed, 3500, 'billed must total net invoice amounts');
  assert.equal(analytics.collected, 1500, 'only paidAmount counts as collected revenue');
  assert.equal(analytics.outstanding, 2000, 'outstanding is the unpaid balance');
  assert.equal(analytics.collected + analytics.outstanding, analytics.billed, 'collections must reconcile with the ledger');
  assert.equal(analytics.overdue, 1500, 'only past-due unpaid balances are overdue');
  assert.equal(analytics.unverified, 300, 'pending UPI reports are reported separately');
  assert.equal(analytics.collectionPct, 43, 'collection rate uses billed amount');
  assert.deepEqual(
    analytics.paymentMethodDistribution.map(item => [item.label, item.value]),
    [['UPI', 1000]],
    'only verified payment entries feed the method breakdown'
  );
}

function checkAttendance() {
  const students = [student('regular'), student('low'), student('new')];
  const dates = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'];
  const records: AttendanceRecord[] = [];
  dates.forEach((date, index) => {
    records.push(attendance(`r-${date}`, 'regular', date, 'present'));
    records.push(attendance(`l-${date}`, 'low', date, index < 2 ? 'present' : 'absent'));
    if (index >= 5) records.push(attendance(`n-${date}`, 'new', date, 'present'));
  });

  const analytics = buildAttendanceAnalytics(records, students, [batch('batch-1', students.map(item => item.id))], 7, 'all', TODAY);
  assert.equal(analytics.total, 16, 'only records in the selected range are counted');
  assert.equal(analytics.attendancePct, 69, 'present and late both count as attendance');
  assert.equal(analytics.statusDistribution.reduce((sum, item) => sum + item.value, 0), analytics.total);
  assert.deepEqual(
    analytics.needsAttention.map(item => item.studentId),
    ['low'],
    'students under 80% with at least three records need attention'
  );
}

function checkExams() {
  const students = [student('s1'), student('s2'), student('s3'), student('s4')];
  const batches = [batch('batch-1', students.map(item => item.id))];
  const exams = [exam('exam-1')];
  const results = [result('r1', 'exam-1', 's1', 90), result('r2', 'exam-1', 's2', 30)];
  const analytics = buildExamAnalytics(exams, results, students, batches);

  assert.equal(analytics.averagePct, 60, 'average uses graded results only');
  assert.equal(analytics.passRatePct, 50, 'pass rate uses each exam passing marks');
  assert.equal(analytics.rankingReliable, true, 'half of a four-student batch is representative');
  assert.equal(analytics.topPerformers[0]?.studentId, 's1');

  const thin = buildExamAnalytics(exams, [results[0]], students, batches);
  assert.equal(thin.rankingReliable, false, 'rankings are suppressed with thin coverage');
}

function checkInquiries() {
  const start = Date.parse('2026-11-02T00:00:00.000Z');
  const inquiries = [
    inquiry('i1', 'new', start),
    inquiry('i2', 'contacted', start + 86_400_000),
    inquiry('i3', 'joined', start + 172_800_000),
    inquiry('i4', 'lost', start + 259_200_000)
  ];
  const analytics = buildInquiryAnalytics(inquiries, [], 3, TODAY);

  assert.equal(analytics.total, 4);
  assert.equal(analytics.converted, 1);
  assert.equal(analytics.lost, 1);
  assert.equal(analytics.conversionPct, 25, 'conversion is joined divided by all leads');
  assert.equal(analytics.byStatus.find(item => item.key === 'joined')?.label, 'Joined');
  assert.equal(analytics.monthly.find(point => point.key === '2026-11')?.value, 4);
}

checkFees();
checkAttendance();
checkExams();
checkInquiries();
console.log('Analytics validation passed: fees, attendance, exams, inquiries.');
