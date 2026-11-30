import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getIndiaDateString } from '../../lib/date';
import {
  buildFeeAnalytics,
  buildInquiryAnalytics,
  buildOperationsAnalytics,
  buildProfitTrend,
  formatCompactINR,
  formatINR
} from '../../lib/analytics';
import {
  BarSeriesChart,
  ChartFrame,
  CHART_COLORS,
  DonutChart,
  ProgressList,
  TimeSeriesChart
} from '../charts';
import { MetricCard, StatusChip } from '../ui';
import {
  AttendanceInsights,
  ExamInsights,
  FeeInsights,
  OverviewInsights
} from './Insights';

type View = 'overview' | 'fees' | 'attendance' | 'academics' | 'admissions' | 'operations' | 'finance';

const VIEWS: { id: View; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'fees', label: 'Fees' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'academics', label: 'Academics' },
  { id: 'admissions', label: 'Admissions' },
  { id: 'operations', label: 'Operations' },
  { id: 'finance', label: 'Finance' }
];

const filterBranch = <T extends { branchId?: string }>(items: T[], branchId: string): T[] =>
  branchId === 'all' ? items : items.filter(item => !item.branchId || item.branchId === branchId);

export interface AnalyticsDashboardProps {
  mode?: 'analytics' | 'reports';
  onNavigate?: (tab: string) => void;
}

/**
 * Dedicated analytics module. Every view reads only the already tenant-scoped
 * arrays exposed by useApp(); unsupported metrics are documented in the UI
 * instead of being fabricated.
 */
export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ mode = 'analytics', onNavigate }) => {
  const [view, setView] = useState<View>(mode === 'reports' ? 'fees' : 'overview');
  const { selectedBranchId } = useApp();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--fb-text-primary)]">
            {mode === 'reports' ? 'Reportable insights' : 'Center intelligence'}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fb-text-secondary)]">
            Explore the same verified records used by the daily console.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-[var(--ui-radius-control)] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] p-1" role="tablist" aria-label="Analytics views">
          {VIEWS.map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              onClick={() => setView(item.id)}
              className={`rounded-[var(--ui-radius-control)] px-2.5 py-1 text-[11px] font-medium transition ${
                view === item.id
                  ? 'bg-[var(--fb-primary-subtle)] text-[var(--fb-primary)]'
                  : 'text-[var(--fb-text-secondary)] hover:bg-[var(--fb-bg-app)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {selectedBranchId !== 'all' && (
        <StatusChip label="Branch filter active" variant="info" size="xs" />
      )}

      {view === 'overview' && <OverviewInsights onNavigate={tab => onNavigate?.(tab)} />}
      {view === 'fees' && <FeeInsights onNavigate={tab => onNavigate?.(tab)} />}
      {view === 'attendance' && <AttendanceInsights onNavigate={tab => onNavigate?.(tab)} />}
      {view === 'academics' && <ExamInsights onNavigate={tab => onNavigate?.(tab)} />}
      {view === 'admissions' && <AdmissionsAnalytics onNavigate={tab => onNavigate?.(tab)} />}
      {view === 'operations' && <OperationsAnalytics />}
      {view === 'finance' && <FinanceAnalytics onNavigate={tab => onNavigate?.(tab)} />}
    </div>
  );
};

const AdmissionsAnalytics: React.FC<{ onNavigate?: (tab: string) => void }> = ({ onNavigate }) => {
  const { inquiries, batches, students, selectedBranchId } = useApp();
  const today = getIndiaDateString();
  const scopedInquiries = useMemo(
    () => filterBranch(inquiries, selectedBranchId),
    [inquiries, selectedBranchId]
  );
  const scopedBatches = useMemo(() => filterBranch(batches, selectedBranchId), [batches, selectedBranchId]);
  const scopedStudents = useMemo(() => filterBranch(students, selectedBranchId), [students, selectedBranchId]);
  const analytics = useMemo(
    () => buildInquiryAnalytics(scopedInquiries, scopedBatches, 12, today),
    [scopedInquiries, scopedBatches, today]
  );
  const admittedThisYear = useMemo(() => {
    const year = today.slice(0, 4);
    return scopedStudents.filter(student => student.admissionDate?.startsWith(year)).length;
  }, [scopedStudents, today]);

  const hasMonthly = analytics.monthly.some(point => (point.value ?? 0) > 0);

  return (
    <section className="space-y-4" aria-label="Admission analytics">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard label="Total enquiries" value={analytics.total} subtext="Recorded leads" accentColor={CHART_COLORS.primary} />
        <MetricCard label="Joined" value={analytics.converted} subtext="Converted to students" accentColor={CHART_COLORS.success} />
        <MetricCard label="Conversion rate" value={`${analytics.conversionPct}%`} subtext="Joined ÷ all enquiries" accentColor={CHART_COLORS.success} />
        <MetricCard label="Admissions this year" value={admittedThisYear} subtext={`${analytics.lost} leads marked lost`} accentColor={CHART_COLORS.info} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartFrame
          title="Enquiry status"
          subtitle="Current status of every recorded lead"
          summary={`Enquiry statuses: ${analytics.byStatus.map(item => `${item.label}: ${item.value}`).join(', ') || 'no enquiries'}.`}
          empty={analytics.byStatus.length === 0}
          emptyText="Add admission enquiries to see the pipeline."
          action={<button type="button" onClick={() => onNavigate?.('inquiries')} className="text-[11px] font-medium text-[var(--fb-primary)] hover:underline">Inquiries →</button>}
        >
          <BarSeriesChart data={analytics.byStatus} height={210} valueFormatter={value => String(value)} />
        </ChartFrame>

        <ChartFrame
          title="Enquiry sources"
          subtitle="Where new leads come from"
          summary={`Sources: ${analytics.bySource.map(item => `${item.label}: ${item.value}`).join(', ') || 'no enquiries'}.`}
          empty={analytics.bySource.length === 0}
          emptyText="Source is not recorded on the current leads."
        >
          <DonutChart data={analytics.bySource} centerLabel="Leads" centerValue={String(analytics.total)} />
        </ChartFrame>

        <ChartFrame
          title="Enquiry trend"
          subtitle="New leads and conversions by month"
          summary={`Monthly enquiries: ${analytics.monthly.map(point => `${point.label}: ${point.value} (${point.secondary ?? 0} joined)`).join(', ')}.`}
          empty={!hasMonthly}
          emptyText="No dated enquiries in the last 12 months."
        >
          <TimeSeriesChart
            data={analytics.monthly}
            lines={[
              { key: 'value', label: 'New enquiries', color: CHART_COLORS.primary },
              { key: 'secondary', label: 'Joined', color: CHART_COLORS.success }
            ]}
            height={210}
            valueFormatter={value => String(value)}
          />
        </ChartFrame>

        <ChartFrame
          title="Interested batches"
          subtitle="Demand by batch from current leads"
          summary={`Interest by batch: ${analytics.interestedBatches.map(item => `${item.label}: ${item.value}`).join(', ') || 'no batch interest recorded'}.`}
          empty={analytics.interestedBatches.length === 0}
          emptyText="Leads with an interested batch will appear here."
        >
          <BarSeriesChart
            data={analytics.interestedBatches.slice(0, 8)}
            height={210}
            valueFormatter={value => String(value)}
            onSelect={() => onNavigate?.('batches')}
          />
        </ChartFrame>
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--fb-text-secondary)]">
        A true funnel (contacted → demo booked → joined) is not shown because the database stores only each lead's current
        status, not dated stage transitions. The bars above show real status counts without implying stage progression.
      </p>
    </section>
  );
};

const OperationsAnalytics: React.FC = () => {
  const {
    leaveRequests,
    teacherAttendance,
    salarySlips,
    syllabusTopics,
    batches,
    assignments,
    timetableSlots,
    selectedBranchId
  } = useApp();
  const operations = useMemo(
    () => buildOperationsAnalytics({
      leaveRequests: filterBranch(leaveRequests, selectedBranchId),
      teacherAttendance: filterBranch(teacherAttendance, selectedBranchId),
      salarySlips: filterBranch(salarySlips, selectedBranchId),
      syllabusTopics: filterBranch(syllabusTopics, selectedBranchId),
      batches: filterBranch(batches, selectedBranchId),
      assignments: filterBranch(assignments, selectedBranchId),
      timetableSlots: filterBranch(timetableSlots, selectedBranchId)
    }),
    [leaveRequests, teacherAttendance, salarySlips, syllabusTopics, batches, assignments, timetableSlots, selectedBranchId]
  );

  return (
    <section className="space-y-4" aria-label="Operations analytics">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartFrame
          title="Leave requests"
          subtitle="Review status of filed absences"
          summary={`Leave requests: ${operations.leaveByStatus.map(item => `${item.label}: ${item.value}`).join(', ') || 'none'}.`}
          empty={operations.leaveByStatus.length === 0}
          emptyText="No leave requests have been filed."
        >
          <DonutChart data={operations.leaveByStatus} centerLabel="Requests" centerValue={String(operations.leaveByStatus.reduce((sum, item) => sum + item.value, 0))} />
        </ChartFrame>

        <ChartFrame
          title="Faculty attendance"
          subtitle="Teacher check-in status distribution"
          summary={`Faculty attendance: ${operations.teacherAttendance.map(item => `${item.label}: ${item.value}`).join(', ') || 'none'}.`}
          empty={operations.teacherAttendance.length === 0}
          emptyText="No faculty attendance has been marked."
        >
          <DonutChart data={operations.teacherAttendance} centerLabel="Records" centerValue={String(operations.teacherAttendance.reduce((sum, item) => sum + item.value, 0))} />
        </ChartFrame>

        <ChartFrame
          title="Syllabus coverage"
          subtitle="Completed chapters by batch"
          summary={`Syllabus coverage: ${operations.syllabusCoverage.map(item => `${item.label}: ${item.value}%`).join(', ') || 'no syllabus topics'}.`}
          empty={operations.syllabusCoverage.length === 0}
          emptyText="Generate syllabus topics for a batch to track coverage."
        >
          <ProgressList items={operations.syllabusCoverage} emptyText="No syllabus topics configured." />
        </ChartFrame>

        <ChartFrame
          title="Homework completion"
          subtitle="Submission rate for recent assignments"
          summary={`Homework completion: ${operations.homeworkCompletion.map(item => `${item.label}: ${item.meta}`).join(', ') || 'no submissions'}.`}
          empty={operations.homeworkCompletion.length === 0}
          emptyText="Assignments with submissions will appear here."
        >
          <ProgressList items={operations.homeworkCompletion} emptyText="No assignment submissions recorded." />
        </ChartFrame>

        <ChartFrame
          title="Timetable load"
          subtitle="Scheduled slots per weekday"
          summary={`Weekly schedule: ${operations.timetableByDay.map(item => `${item.label}: ${item.value}`).join(', ') || 'no slots'}.`}
          empty={operations.timetableByDay.length === 0}
          emptyText="Add timetable slots to see weekly load."
        >
          <BarSeriesChart data={operations.timetableByDay} height={200} valueFormatter={value => String(value)} />
        </ChartFrame>

        <ChartFrame
          title="Classroom usage"
          subtitle="Scheduled slots by room"
          summary={`Classroom usage: ${operations.classroomUtilization.map(item => `${item.label}: ${item.value}`).join(', ') || 'no rooms'}.`}
          empty={operations.classroomUtilization.length === 0}
          emptyText="Assign classrooms to timetable slots to see usage."
        >
          <BarSeriesChart data={operations.classroomUtilization.slice(0, 8)} height={200} valueFormatter={value => String(value)} />
        </ChartFrame>
      </div>
    </section>
  );
};

const FinanceAnalytics: React.FC<{ onNavigate?: (tab: string) => void }> = ({ onNavigate }) => {
  const { invoices, expenses, salarySlips, selectedBranchId } = useApp();
  const today = getIndiaDateString();
  const scopedInvoices = useMemo(() => filterBranch(invoices, selectedBranchId), [invoices, selectedBranchId]);
  const scopedExpenses = useMemo(() => filterBranch(expenses, selectedBranchId), [expenses, selectedBranchId]);
  const scopedSlips = useMemo(() => filterBranch(salarySlips, selectedBranchId), [salarySlips, selectedBranchId]);
  const trend = useMemo(
    () => buildProfitTrend(scopedInvoices, scopedExpenses, scopedSlips, 6, today),
    [scopedInvoices, scopedExpenses, scopedSlips, today]
  );
  const fee = useMemo(
    () => buildFeeAnalytics(scopedInvoices, [], [], 6, today),
    [scopedInvoices, today]
  );
  const hasData = trend.some(point => (point.value ?? 0) > 0 || point.expense > 0);
  const latest = trend[trend.length - 1];

  const data = trend.map(point => ({
    ...point,
    collected: point.value ?? 0,
    expense: point.expense,
    net: point.net
  }));

  return (
    <section className="space-y-4" aria-label="Financial analytics">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard label="Collected (6 mo)" value={formatINR(trend.reduce((sum, point) => sum + (point.value ?? 0), 0))} subtext="Verified fee receipts" accentColor={CHART_COLORS.success} />
        <MetricCard label="Expenses (6 mo)" value={formatINR(trend.reduce((sum, point) => sum + point.expense, 0))} subtext="Cash-basis, includes paid salaries" accentColor={CHART_COLORS.danger} />
        <MetricCard label="Net (6 mo)" value={formatINR(trend.reduce((sum, point) => sum + point.net, 0))} subtext="Income minus expenses" accentColor={CHART_COLORS.primary} />
        <MetricCard label="Receivables" value={formatINR(fee.outstanding)} subtext="Not counted as revenue" accentColor={CHART_COLORS.warning} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartFrame
          title="Income, expenses and net"
          subtitle="Last 6 calendar months"
          summary={trend.map(point => `${point.label}: collected ${formatCompactINR(point.value ?? 0)}, expenses ${formatCompactINR(point.expense)}, net ${formatCompactINR(point.net)}`).join('; ') || 'No financial records'}
          empty={!hasData}
          emptyText="Record fee payments or expenses to see the trend."
          action={<button type="button" onClick={() => onNavigate?.('finance')} className="text-[11px] font-medium text-[var(--fb-primary)] hover:underline">Profit & Loss →</button>}
        >
          <TimeSeriesChart
            data={data}
            lines={[
              { key: 'collected', label: 'Collected', color: CHART_COLORS.success },
              { key: 'expense', label: 'Expenses', color: CHART_COLORS.danger },
              { key: 'net', label: 'Net', color: CHART_COLORS.primary }
            ]}
            height={230}
            valueFormatter={formatCompactINR}
          />
        </ChartFrame>

        <ChartFrame
          title="Payment methods"
          subtitle="Verified fee receipts by method"
          summary={`Payment methods: ${fee.paymentMethodDistribution.map(item => `${item.label}: ${formatCompactINR(item.value)}`).join(', ') || 'no verified payments'}.`}
          empty={fee.paymentMethodDistribution.length === 0}
          emptyText="No verified fee payment entries in this selection."
        >
          <DonutChart
            data={fee.paymentMethodDistribution}
            centerLabel="Latest month"
            centerValue={latest ? formatCompactINR(latest.value ?? 0) : '—'}
            valueFormatter={formatCompactINR}
          />
        </ChartFrame>
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--fb-text-secondary)]">
        Figures are cash-basis and reconcile with the existing fee ledger and expense records. Outstanding invoices and
        unverified UPI reports are receivables, never collected revenue.
      </p>
    </section>
  );
};
