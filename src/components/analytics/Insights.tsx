import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarCheck, Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getIndiaDateString } from '../../lib/date';
import {
  buildAttendanceAnalytics,
  buildEnrolmentAnalytics,
  buildExamAnalytics,
  buildFeeAnalytics,
  buildInquiryAnalytics,
  buildProfitTrend,
  formatCompactINR,
  formatINR,
  LOW_ATTENDANCE_THRESHOLD
} from '../../lib/analytics';
import {
  BarSeriesChart,
  ChartFrame,
  CHART_COLORS,
  DonutChart,
  ProgressList,
  TimeSeriesChart
} from '../charts';
import { MetricCard } from '../ui';

export interface InsightsProps {
  /** Navigates through the AdminDashboard's own route-aware tab setter. */
  onNavigate?: (tab: string) => void;
  /** Filter status for fee ledger or tables */
  onSelectStatus?: (status: 'all' | 'pending' | 'overdue' | 'paid' | 'verification') => void;
}

const selectClass =
  'rounded-[var(--ui-radius-control)] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] px-2 py-1 text-[11px] text-[var(--fb-text-primary)] outline-none focus:border-[var(--fb-primary-border)]';

const filterBranch = <T extends { branchId?: string }>(items: T[], branchId: string): T[] =>
  branchId === 'all' ? items : items.filter(item => !item.branchId || item.branchId === branchId);

function LinkButton({ label, onClick }: { label: string; onClick?: () => void }) {
  if (!onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fb-primary)] hover:underline"
    >
      {label} <ArrowRight className="h-3 w-3" aria-hidden="true" />
    </button>
  );
}

function BatchFilter({
  batches,
  value,
  onChange,
  label = 'Batch'
}: {
  batches: { id: string; name: string }[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <label className="flex items-center gap-1.5 text-[11px] text-[var(--fb-text-secondary)]">
      <span className="sr-only">{label}</span>
      <select className={selectClass} value={value} onChange={event => onChange(event.target.value)} aria-label={label}>
        <option value="all">All batches</option>
        {batches.map(batch => (
          <option key={batch.id} value={batch.id}>{batch.name}</option>
        ))}
      </select>
    </label>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--fb-text-secondary)]">
      <Info className="mt-0.5 h-3 w-3 flex-shrink-0 text-[var(--fb-text-muted)]" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Four high-signal insights for the owner's overview — no decorative extras. */
export const OverviewInsights: React.FC<InsightsProps> = ({ onNavigate }) => {
  const { students, batches, attendanceRecords, invoices, pendingPaymentSubmissions, selectedBranchId } = useApp();
  const today = getIndiaDateString();

  const scoped = useMemo(
    () => ({
      students: filterBranch(students, selectedBranchId),
      batches: filterBranch(batches, selectedBranchId),
      attendanceRecords: filterBranch(attendanceRecords, selectedBranchId),
      invoices: filterBranch(invoices, selectedBranchId)
    }),
    [students, batches, attendanceRecords, invoices, selectedBranchId]
  );
  const scopedSubmissions = useMemo(() => {
    const invoiceIds = new Set(scoped.invoices.map(invoice => invoice.id));
    return pendingPaymentSubmissions.filter(submission => invoiceIds.has(submission.invoiceId));
  }, [pendingPaymentSubmissions, scoped.invoices]);

  const fee = useMemo(
    () => buildFeeAnalytics(scoped.invoices, scoped.batches, scopedSubmissions, 6, today),
    [scoped, today]
  );
  const attendance = useMemo(
    () => buildAttendanceAnalytics(scoped.attendanceRecords, scoped.students, scoped.batches, 7, 'all', today),
    [scoped, today]
  );
  const enrolment = useMemo(
    () => buildEnrolmentAnalytics(scoped.students, scoped.batches, 12, today),
    [scoped, today]
  );

  const collectionSplit = [
    { key: 'collected', label: 'Collected', value: fee.collected, color: CHART_COLORS.success },
    { key: 'outstanding', label: 'Outstanding', value: fee.outstanding, color: CHART_COLORS.warning }
  ];
  const hasCollections = collectionSplit.some(item => item.value > 0);
  const hasTrend = fee.monthlyCollections.some(point => (point.value ?? 0) > 0);

  return (
    <section className="space-y-3" aria-labelledby="overview-insights-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="overview-insights-title" className="text-sm font-semibold text-[var(--fb-text-primary)]">
            Business insights
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fb-text-secondary)]">
            A quick read on money, attendance, growth and batch load.
          </p>
        </div>
        <LinkButton label="View detailed analytics" onClick={() => onNavigate?.('analytics')} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 w-full items-stretch">
        <ChartFrame
          title="Collection vs receivables"
          subtitle="Paid amount only; pending UPI reports are excluded"
          summary={`Of ${formatINR(fee.billed)} billed, ${formatINR(fee.collected)} collected and ${formatINR(fee.outstanding)} outstanding. ${fee.unverified > 0 ? `${formatINR(fee.unverified)} is awaiting UPI verification and is not counted as revenue.` : ''}`}
          empty={!hasCollections}
          emptyText="Generate fee invoices to see collections and receivables."
          action={<LinkButton label="Fees" onClick={() => onNavigate?.('fees')} />}
        >
          <DonutChart
            data={collectionSplit}
            centerLabel="Billed"
            centerValue={formatCompactINR(fee.billed)}
            valueFormatter={formatCompactINR}
            onSelect={() => onNavigate?.('fees')}
          />
        </ChartFrame>

        <ChartFrame
          title="Attendance trend"
          subtitle="Present or late share, last 7 days"
          summary={`Center attendance is ${attendance.attendancePct}% across ${attendance.total} marked records in the last 7 days.`}
          empty={attendance.total === 0}
          emptyText="Mark attendance to unlock the daily trend."
          action={<LinkButton label="Attendance" onClick={() => onNavigate?.('attendance')} />}
        >
          <TimeSeriesChart
            data={attendance.dailyTrend}
            lines={[{ key: 'value', label: 'Attendance %', color: CHART_COLORS.success }]}
            height={196}
            valueFormatter={value => `${value}%`}
            onSelect={() => onNavigate?.('attendance')}
          />
        </ChartFrame>

        <ChartFrame
          title="Students by batch"
          subtitle="Active enrolments across configured batches"
          summary={`${enrolment.active} active students; the largest batches are ${enrolment.byBatch.slice(0, 3).map(item => `${item.label} (${item.value})`).join(', ') || 'not yet recorded'}.`}
          empty={enrolment.byBatch.length === 0}
          emptyText="Enroll students into batches to compare batch sizes."
          action={<LinkButton label="Batches" onClick={() => onNavigate?.('batches')} />}
        >
          <BarSeriesChart
            data={enrolment.byBatch.slice(0, 8)}
            height={210}
            valueFormatter={value => String(value)}
            onSelect={() => onNavigate?.('batches')}
          />
        </ChartFrame>

        <ChartFrame
          title="Monthly collections"
          subtitle="Fees actually received in the last 6 months"
          summary={`Monthly verified collections over the last six months total ${formatINR(fee.monthlyCollections.reduce((sum, point) => sum + (point.value ?? 0), 0))}.`}
          empty={!hasTrend}
          emptyText="Record fee payments to see the collection trend."
          action={<LinkButton label="Fee ledger" onClick={() => onNavigate?.('fees')} />}
        >
          <TimeSeriesChart
            data={fee.monthlyCollections}
            lines={[{ key: 'value', label: 'Collected', color: CHART_COLORS.primary }]}
            height={196}
            valueFormatter={formatCompactINR}
            onSelect={() => onNavigate?.('fees')}
          />
        </ChartFrame>
      </div>
    </section>
  );
};

/** Fee-ledger visuals. Revenue and receivables never share the same bucket. */
export const FeeInsights: React.FC<InsightsProps> = ({ onNavigate, onSelectStatus }) => {
  const { batches, invoices, pendingPaymentSubmissions, selectedBranchId } = useApp();
  const today = getIndiaDateString();
  const [batchId, setBatchId] = useState('all');
  const [months, setMonths] = useState(6);

  const scopedBatches = useMemo(() => filterBranch(batches, selectedBranchId), [batches, selectedBranchId]);
  const scopedInvoices = useMemo(
    () => filterBranch(invoices, selectedBranchId).filter(invoice => batchId === 'all' || invoice.batchId === batchId),
    [invoices, selectedBranchId, batchId]
  );
  const scopedSubmissions = useMemo(() => {
    const invoiceIds = new Set(scopedInvoices.map(invoice => invoice.id));
    return pendingPaymentSubmissions.filter(submission => invoiceIds.has(submission.invoiceId));
  }, [pendingPaymentSubmissions, scopedInvoices]);

  const fee = useMemo(
    () => buildFeeAnalytics(scopedInvoices, scopedBatches, scopedSubmissions, months, today),
    [scopedInvoices, scopedBatches, scopedSubmissions, months, today]
  );
  const split = [
    { key: 'collected', label: 'Collected', value: fee.collected, color: CHART_COLORS.success },
    { key: 'outstanding', label: 'Outstanding', value: fee.outstanding, color: CHART_COLORS.warning }
  ];
  const hasTrend = fee.monthlyCollections.some(point => (point.value ?? 0) > 0);

  return (
    <section className="space-y-3" aria-label="Fee analytics">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--fb-text-secondary)]">
          Reconciled from {fee.invoiceCount} invoice(s). Payments awaiting verification are reported separately.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-[var(--fb-text-secondary)]">
            <span className="sr-only">Period</span>
            <select
              className={selectClass}
              value={months}
              onChange={event => setMonths(Number(event.target.value))}
              aria-label="Collection period"
            >
              <option value={3}>Last 3 months</option>
              <option value={6}>Last 6 months</option>
              <option value={12}>Last 12 months</option>
            </select>
          </label>
          <BatchFilter batches={scopedBatches} value={batchId} onChange={setBatchId} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label="Collected"
          value={formatINR(fee.collected)}
          subtext="Verified payments only"
          accentColor={CHART_COLORS.success}
          onClick={onSelectStatus ? () => onSelectStatus('paid') : undefined}
          actionText={onSelectStatus ? 'Filter paid' : undefined}
        />
        <MetricCard
          label="Outstanding"
          value={formatINR(fee.outstanding)}
          subtext="Balance across open invoices"
          accentColor={CHART_COLORS.warning}
          onClick={onSelectStatus ? () => onSelectStatus('pending') : undefined}
          actionText={onSelectStatus ? 'Filter open' : undefined}
        />
        <MetricCard
          label="Overdue"
          value={formatINR(fee.overdue)}
          subtext="Past next due date"
          accentColor={CHART_COLORS.danger}
          onClick={onSelectStatus ? () => onSelectStatus('overdue') : undefined}
          actionText={onSelectStatus ? 'Filter overdue' : undefined}
        />
        <MetricCard
          label="Awaiting verification"
          value={formatINR(fee.unverified)}
          subtext="UPI reports, not counted as revenue"
          accentColor={CHART_COLORS.info}
          onClick={onSelectStatus ? () => onSelectStatus('verification') : undefined}
          actionText={onSelectStatus ? 'Filter UPI' : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 w-full items-stretch">
        <ChartFrame
          title="Collected vs outstanding"
          subtitle="Amounts, not invoice counts"
          summary={`${formatINR(fee.billed)} billed: ${formatINR(fee.collected)} collected, ${formatINR(fee.outstanding)} outstanding, ${fee.collectionPct}% collected.`}
          empty={fee.invoiceCount === 0}
          emptyText="No invoices in this selection."
        >
          <DonutChart data={split} centerLabel="Billed" centerValue={formatCompactINR(fee.billed)} valueFormatter={formatCompactINR} />
        </ChartFrame>

        <ChartFrame
          title="Monthly collections"
          subtitle="Verified receipts by payment month"
          summary={`Collections over ${months} months: ${fee.monthlyCollections.map(point => `${point.label} ${formatCompactINR(point.value ?? 0)}`).join(', ')}.`}
          empty={!hasTrend}
          emptyText="No verified payments recorded in this period."
        >
          <TimeSeriesChart
            data={fee.monthlyCollections}
            lines={[{ key: 'value', label: 'Collected', color: CHART_COLORS.primary }]}
            valueFormatter={formatCompactINR}
          />
        </ChartFrame>

        <ChartFrame
          title="Invoice status"
          subtitle="Open and settled invoice counts with outstanding balances"
          summary={`${fee.statusDistribution.map(item => `${item.label}: ${item.value}`).join(', ') || 'No invoices'}.`}
          empty={fee.statusDistribution.length === 0}
          emptyText="No invoices in this selection."
        >
          <DonutChart data={fee.statusDistribution} centerLabel="Invoices" centerValue={String(fee.invoiceCount)} />
        </ChartFrame>

        <ChartFrame
          title="Collection by batch"
          subtitle="Paid amount against billed fees"
          summary={`Batch collections: ${fee.batchCollections.map(item => `${item.label} ${formatCompactINR(item.value)} of ${formatCompactINR(item.secondary ?? 0)}`).join(', ') || 'no invoices'}.`}
          empty={fee.batchCollections.length === 0}
          emptyText="No invoices linked to batches yet."
        >
          <BarSeriesChart
            data={fee.batchCollections.slice(0, 8)}
            secondaryLabel="Billed"
            height={210}
            valueFormatter={formatCompactINR}
            onSelect={() => onNavigate?.('batches')}
          />
        </ChartFrame>
      </div>
      <Notice>
        Outstanding and overdue are receivables, not revenue. Unverified UPI submissions are shown above so they can be reviewed
        in the verification queue without inflating collections.
      </Notice>
    </section>
  );
};

/** Attendance visuals, using the same <80% rule as the student directory. */
export const AttendanceInsights: React.FC<InsightsProps & { initialBatchId?: string }> = ({
  onNavigate,
  initialBatchId = 'all'
}) => {
  const { students, batches, attendanceRecords, selectedBranchId } = useApp();
  const today = getIndiaDateString();
  const [days, setDays] = useState(7);
  const [batchId, setBatchId] = useState(initialBatchId || 'all');

  const scopedBatches = useMemo(() => filterBranch(batches, selectedBranchId), [batches, selectedBranchId]);
  const scopedStudents = useMemo(() => filterBranch(students, selectedBranchId), [students, selectedBranchId]);
  const scopedRecords = useMemo(
    () => filterBranch(attendanceRecords, selectedBranchId),
    [attendanceRecords, selectedBranchId]
  );
  const attendance = useMemo(
    () => buildAttendanceAnalytics(scopedRecords, scopedStudents, scopedBatches, days, batchId, today),
    [scopedRecords, scopedStudents, scopedBatches, days, batchId, today]
  );

  return (
    <section className="space-y-3" aria-label="Attendance analytics">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--fb-text-secondary)]">
          Attendance rate counts present and late records. Fewer than {LOW_ATTENDANCE_THRESHOLD}% over at least 3 marked days
          flags a student for attention.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-[var(--fb-text-secondary)]">
            <span className="sr-only">Range</span>
            <select
              className={selectClass}
              value={days}
              onChange={event => setDays(Number(event.target.value))}
              aria-label="Attendance range"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </label>
          <BatchFilter batches={scopedBatches} value={batchId} onChange={setBatchId} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard label="Attendance rate" value={`${attendance.attendancePct}%`} subtext={`${attendance.total} records marked`} accentColor={CHART_COLORS.success} icon={<CalendarCheck className="h-4 w-4" />} />
        <MetricCard label="Present" value={attendance.present} subtext={`${attendance.late} late arrivals`} accentColor={CHART_COLORS.success} />
        <MetricCard label="Absent" value={attendance.absent} subtext={`${attendance.excused} excused`} accentColor={CHART_COLORS.danger} />
        <MetricCard label="Need attention" value={attendance.needsAttention.length} subtext={`Below ${LOW_ATTENDANCE_THRESHOLD}%`} accentColor={CHART_COLORS.warning} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 w-full items-stretch">
        <ChartFrame
          title="Daily attendance"
          subtitle="Daily present-or-late rate"
          summary={`Daily attendance across ${days} days: ${attendance.dailyTrend.map(point => `${point.label} ${point.value === null ? 'no records' : `${point.value}%`}`).join(', ')}.`}
          empty={attendance.total === 0}
          emptyText="No attendance records in this range."
        >
          <TimeSeriesChart
            data={attendance.dailyTrend}
            lines={[{ key: 'value', label: 'Attendance %', color: CHART_COLORS.success }]}
            height={210}
            valueFormatter={value => `${value}%`}
          />
        </ChartFrame>

        <ChartFrame
          title="Attendance status"
          subtitle="Marked records in the selected range"
          summary={`${attendance.statusDistribution.map(item => `${item.label}: ${item.value}`).join(', ') || 'No records'}.`}
          empty={attendance.statusDistribution.length === 0}
          emptyText="No attendance records in this range."
        >
          <DonutChart data={attendance.statusDistribution} centerLabel="Records" centerValue={String(attendance.total)} />
        </ChartFrame>

        <ChartFrame
          title="Batch comparison"
          subtitle="Attendance rate by batch"
          summary={`Batch attendance: ${attendance.batchComparison.map(item => `${item.label} ${item.value}%`).join(', ') || 'no marked records'}.`}
          empty={attendance.batchComparison.length === 0}
          emptyText="No batch has attendance records in this range."
        >
          <BarSeriesChart
            data={attendance.batchComparison.slice(0, 8)}
            height={210}
            valueFormatter={value => `${value}%`}
            onSelect={() => onNavigate?.('batches')}
          />
        </ChartFrame>

        <ChartFrame
          title="Students needing attention"
          subtitle={`Below ${LOW_ATTENDANCE_THRESHOLD}% with at least 3 records`}
          summary={attendance.needsAttention.length > 0
            ? `${attendance.needsAttention.length} student(s) below ${LOW_ATTENDANCE_THRESHOLD}%: ${attendance.needsAttention.slice(0, 5).map(item => `${item.name} ${item.pct}%`).join(', ')}.`
            : 'No active student is below the attendance threshold in this selection.'}
          empty={attendance.needsAttention.length === 0}
          emptyText="No student is below the attention threshold in this selection."
          action={<LinkButton label="Students" onClick={() => onNavigate?.('students')} />}
        >
          <ProgressList
            items={attendance.needsAttention.slice(0, 8).map(item => ({
              key: item.studentId,
              label: item.name,
              value: item.pct,
              meta: `${item.pct}% · ${item.marked} records`,
              color: item.pct < 60 ? CHART_COLORS.danger : CHART_COLORS.warning
            }))}
            onSelect={() => onNavigate?.('students')}
          />
        </ChartFrame>
      </div>
    </section>
  );
};

/** Academic visuals; rankings appear only when results are representative. */
export const ExamInsights: React.FC<InsightsProps> = ({ onNavigate }) => {
  const { students, batches, exams, examResults, selectedBranchId } = useApp();
  const [batchId, setBatchId] = useState('all');

  const scopedBatches = useMemo(() => filterBranch(batches, selectedBranchId), [batches, selectedBranchId]);
  const scopedExams = useMemo(
    () => filterBranch(exams, selectedBranchId).filter(exam => batchId === 'all' || exam.batchId === batchId),
    [exams, selectedBranchId, batchId]
  );
  const examIds = useMemo(() => new Set(scopedExams.map(exam => exam.id)), [scopedExams]);
  const scopedResults = useMemo(
    () => examResults.filter(result => examIds.has(result.examId)),
    [examResults, examIds]
  );
  const academics = useMemo(
    () => buildExamAnalytics(scopedExams, scopedResults, filterBranch(students, selectedBranchId), scopedBatches),
    [scopedExams, scopedResults, students, selectedBranchId, scopedBatches]
  );
  const hasTrend = academics.examTrend.length > 0;

  return (
    <section className="space-y-3" aria-label="Academic analytics">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--fb-text-secondary)]">
          Based on {academics.resultsCount} graded result(s). Rankings are hidden unless a graded exam covers at least half its batch.
        </p>
        <BatchFilter batches={scopedBatches} value={batchId} onChange={setBatchId} />
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard label="Average score" value={academics.averagePct === null ? '—' : `${academics.averagePct}%`} subtext="Across graded results" accentColor={CHART_COLORS.primary} />
        <MetricCard label="Pass rate" value={academics.passRatePct === null ? '—' : `${academics.passRatePct}%`} subtext="Against each exam's passing marks" accentColor={CHART_COLORS.success} />
        <MetricCard label="Graded results" value={academics.resultsCount} subtext="Across selected exams" accentColor={CHART_COLORS.info} />
        <MetricCard label="Exams with results" value={academics.examTrend.length} subtext="Scheduled exams excluded" accentColor={CHART_COLORS.warning} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 w-full items-stretch">
        <ChartFrame
          title="Exam performance"
          subtitle="Average score by completed assessment"
          summary={`Average scores by exam: ${academics.examTrend.map(point => `${point.label} ${point.value}%`).join(', ') || 'no graded exams'}.`}
          empty={!hasTrend}
          emptyText="Record graded results to see performance over time."
        >
          <TimeSeriesChart
            data={academics.examTrend}
            lines={[{ key: 'value', label: 'Average %', color: CHART_COLORS.primary }]}
            height={210}
            valueFormatter={value => `${value}%`}
          />
        </ChartFrame>

        <ChartFrame
          title="Marks distribution"
          subtitle="Graded results by score band"
          summary={`Score bands: ${academics.marksDistribution.map(item => `${item.label}: ${item.value}`).join(', ')}.`}
          empty={academics.resultsCount === 0}
          emptyText="No graded results in this selection."
        >
          <BarSeriesChart
            data={academics.marksDistribution.filter(item => item.value > 0)}
            layout="vertical"
            height={210}
            valueFormatter={value => String(value)}
          />
        </ChartFrame>

        <ChartFrame
          title="Batch performance"
          subtitle="Average score by batch"
          summary={`Average scores: ${academics.byBatch.map(item => `${item.label} ${item.value}%`).join(', ') || 'no results'}.`}
          empty={academics.byBatch.length === 0}
          emptyText="No graded results linked to students in these batches."
        >
          <BarSeriesChart
            data={academics.byBatch.slice(0, 8)}
            height={210}
            valueFormatter={value => `${value}%`}
            onSelect={() => onNavigate?.('batches')}
          />
        </ChartFrame>

        <ChartFrame
          title="Top performers"
          subtitle={academics.rankingReliable ? 'Average across representative exams' : 'Not enough coverage for reliable ranking'}
          summary={academics.rankingReliable
            ? `Top performers: ${academics.topPerformers.map(item => `${item.name} ${item.averagePct}%`).join(', ')}.`
            : 'Rankings are suppressed because graded exams do not cover at least half of their batch.'}
          empty={!academics.rankingReliable}
          emptyText="Rankings appear once a graded exam has results for at least half its batch."
          action={<LinkButton label="Results" onClick={() => onNavigate?.('exams')} />}
        >
          <ProgressList
            items={academics.topPerformers.map(item => ({
              key: item.studentId,
              label: item.name,
              value: item.averagePct,
              meta: `${item.averagePct}% · ${item.exams} exam(s)`
            }))}
            onSelect={() => onNavigate?.('students')}
          />
        </ChartFrame>
      </div>
    </section>
  );
};

/** Compact lead visuals for the inquiries workspace. */
export const InquirySnapshot: React.FC = () => {
  const { inquiries, batches, selectedBranchId } = useApp();
  const today = getIndiaDateString();
  const scopedInquiries = useMemo(() => filterBranch(inquiries, selectedBranchId), [inquiries, selectedBranchId]);
  const scopedBatches = useMemo(() => filterBranch(batches, selectedBranchId), [batches, selectedBranchId]);
  const analytics = useMemo(
    () => buildInquiryAnalytics(scopedInquiries, scopedBatches, 12, today),
    [scopedInquiries, scopedBatches, today]
  );

  if (scopedInquiries.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <ChartFrame
        title="Pipeline snapshot"
        subtitle="Current lead status counts"
        summary={`Lead statuses: ${analytics.byStatus.map(item => `${item.label}: ${item.value}`).join(', ')}.`}
      >
        <BarSeriesChart data={analytics.byStatus} height={180} valueFormatter={value => String(value)} />
      </ChartFrame>
      <ChartFrame
        title="Lead sources"
        subtitle="Where enquiries come from"
        summary={`Lead sources: ${analytics.bySource.map(item => `${item.label}: ${item.value}`).join(', ')}.`}
        empty={analytics.bySource.length === 0}
        emptyText="Source is not recorded on current leads."
      >
        <DonutChart data={analytics.bySource} centerLabel="Leads" centerValue={String(analytics.total)} height={180} />
      </ChartFrame>
    </div>
  );
};

/** Six-month cash-basis trend for the P&L workspace. */
export const FinanceSnapshot: React.FC = () => {
  const { invoices, expenses, salarySlips, selectedBranchId } = useApp();
  const today = getIndiaDateString();
  const scopedInvoices = useMemo(() => filterBranch(invoices, selectedBranchId), [invoices, selectedBranchId]);
  const scopedExpenses = useMemo(() => filterBranch(expenses, selectedBranchId), [expenses, selectedBranchId]);
  const scopedSlips = useMemo(() => filterBranch(salarySlips, selectedBranchId), [salarySlips, selectedBranchId]);
  const trend = useMemo(
    () => buildProfitTrend(scopedInvoices, scopedExpenses, scopedSlips, 6, today),
    [scopedInvoices, scopedExpenses, scopedSlips, today]
  );
  const hasData = trend.some(point => (point.value ?? 0) > 0 || point.expense > 0);

  return (
    <ChartFrame
      title="Six-month cash flow"
      subtitle="Verified fees received vs money spent"
      summary={trend.map(point => `${point.label}: collected ${formatCompactINR(point.value ?? 0)}, expenses ${formatCompactINR(point.expense)}, net ${formatCompactINR(point.net)}`).join('; ') || 'No financial records'}
      empty={!hasData}
      emptyText="Record fees or expenses to see the cash-flow trend."
    >
      <TimeSeriesChart
        data={trend.map(point => ({ ...point, collected: point.value ?? 0 }))}
        lines={[
          { key: 'collected', label: 'Collected', color: CHART_COLORS.success },
          { key: 'expense', label: 'Expenses', color: CHART_COLORS.danger },
          { key: 'net', label: 'Net', color: CHART_COLORS.primary }
        ]}
        height={200}
        valueFormatter={formatCompactINR}
      />
    </ChartFrame>
  );
};
