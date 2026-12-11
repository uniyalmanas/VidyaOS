import React from 'react';
import {
  Calendar,
  Users,
  BookOpen,
  Plus,
  CreditCard,
  QrCode,
  GraduationCap,
  Clock3,
  IndianRupee,
  Sparkles,
  Globe
} from 'lucide-react';
import { ConsoleButton } from '../ui';
import type { Organization, FeeInvoice } from '../../types';

interface OverviewWelcomeBannerProps {
  currentOrg: Organization;
  isStaff: boolean;
  activeBatchesCount: number;
  totalStudents: number;
  formattedTodayDate: string;
  invoices: FeeInvoice[];
  onAdmitStudent: () => void;
  onOpenTestStudio: () => void;
  onRecordFee: () => void;
  onOpenDeskQr: () => void;
  onPublishStorefront?: () => void;
  onFillDemoData?: () => void;
  isSeedingDemoData?: boolean;
  isShowcaseSession?: boolean;
  className?: string;
}

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const OverviewWelcomeBanner: React.FC<OverviewWelcomeBannerProps> = ({
  currentOrg,
  isStaff,
  activeBatchesCount,
  totalStudents,
  formattedTodayDate,
  invoices,
  onAdmitStudent,
  onOpenTestStudio,
  onRecordFee,
  onOpenDeskQr,
  onPublishStorefront,
  onFillDemoData,
  isSeedingDemoData = false,
  isShowcaseSession = false,
  className = ''
}) => {
  const greeting = getTimeOfDayGreeting();
  const pendingInvoices = invoices.filter(invoice =>
    invoice.status === 'pending' || invoice.status === 'partially_paid' || invoice.status === 'overdue'
  );
  const pendingAmount = pendingInvoices.reduce(
    (sum, invoice) => sum + Math.max(0, invoice.netAmount - invoice.paidAmount),
    0
  );

  return (
    <div
      className={`vidya-portal-hero relative overflow-hidden rounded-[12px] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] shadow-xs ${className}`}
    >
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
        {/* Left: Institute Context, Metrics & Primary Actions */}
        <div className="space-y-3 flex-1 min-w-0">
          {/* Top Pill / Session Badge */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 border-l-2 border-amber-500 pl-2 text-xs font-bold uppercase tracking-[0.12em] text-amber-700 dark:text-amber-300">
              <span>
                {greeting}, {isStaff ? 'Desk Coordinator' : 'Institute Director'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fb-text-secondary)]">
              <GraduationCap className="w-4 h-4 text-[var(--fb-primary)]" />
              <span>Academic Session 2026–2027</span>
            </span>
          </div>

          {/* Institute Title & Demo Badge */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-[28px] leading-tight font-bold font-display tracking-tight text-[var(--fb-text-primary)]">
              {currentOrg.name}
            </h1>
            {isShowcaseSession && (
              <span
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-500/10 px-2.5 py-0.5 rounded-md border border-amber-500/20"
                title="This workspace uses sample data for a local walkthrough. Use Reset Showcase Data to restore it."
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                <span>Showcase Demo · Local Sample Data</span>
              </span>
            )}
          </div>

          {/* Quick Metrics & Date Subtitle */}
          <p className="text-sm text-[var(--fb-text-secondary)] flex items-center gap-2.5 flex-wrap">
            <span className="font-semibold text-[var(--fb-text-primary)] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[var(--fb-text-muted)]" />
              <span>{formattedTodayDate}</span>
            </span>
            <span>·</span>
            <span className="font-semibold text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              <span>{activeBatchesCount} Active Batches</span>
            </span>
            <span>·</span>
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[var(--fb-text-muted)]" />
              <span>{totalStudents} Enrolled Learners</span>
            </span>
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <ConsoleButton
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={onAdmitStudent}
              className="shadow-sm shadow-indigo-500/25"
            >
              Admit Student
            </ConsoleButton>

            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
              onClick={onOpenTestStudio}
              title="Create and format an exam paper"
            >
              Create Exam Paper
            </ConsoleButton>

            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<CreditCard className="w-4 h-4 text-amber-500" />}
              onClick={onRecordFee}
            >
              Record Fee
            </ConsoleButton>

            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
              onClick={onOpenDeskQr}
              title="Open Desk Counter UPI QR"
            >
              Desk QR
            </ConsoleButton>

            {!isStaff && onPublishStorefront && (
              <ConsoleButton
                variant="secondary"
                size="sm"
                icon={<Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
                onClick={onPublishStorefront}
                title="Sync & open your institute's public website"
              >
                Public Site
              </ConsoleButton>
            )}

            {import.meta.env.DEV && (isShowcaseSession || !isStaff) && onFillDemoData && (
              <ConsoleButton
                variant="secondary"
                size="sm"
                icon={<Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
                onClick={onFillDemoData}
                disabled={isSeedingDemoData}
                title={isShowcaseSession
                  ? 'Restore local sample data without writing to Firebase'
                  : 'Populate this institute with sample batches, students, fees, exams & attendance'}
              >
                {isSeedingDemoData
                  ? 'Filling Demo Data…'
                  : isShowcaseSession ? 'Reset Showcase Data' : 'Fill Demo Data'}
              </ConsoleButton>
            )}
          </div>
        </div>

        {/* Institute desk summary: deliberately operational, not decorative */}
        <aside className="w-full flex-shrink-0 border-t border-[var(--fb-border)] pt-3 lg:w-[330px] lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--fb-text-muted)]">
              Today at the institute
            </span>
            <Clock3 className="h-4 w-4 text-[var(--fb-accent)]" />
          </div>
          <div className="divide-y divide-[var(--fb-border-subtle)] rounded-[10px] border border-[var(--fb-border)] bg-[var(--fb-bg-app)]">
            <div className="grid grid-cols-[32px_1fr_auto] items-center gap-2 px-3 py-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300">
                <BookOpen className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-medium text-[var(--fb-text-secondary)]">Active batches</span>
              <strong className="text-sm tabular-nums text-[var(--fb-text-primary)]">{activeBatchesCount}</strong>
            </div>
            <div className="grid grid-cols-[32px_1fr_auto] items-center gap-2 px-3 py-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
                <Users className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-medium text-[var(--fb-text-secondary)]">Learners enrolled</span>
              <strong className="text-sm tabular-nums text-[var(--fb-text-primary)]">{totalStudents}</strong>
            </div>
            <div className="grid grid-cols-[32px_1fr_auto] items-center gap-2 px-3 py-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300">
                <IndianRupee className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-medium text-[var(--fb-text-secondary)]">Open collections</span>
              <strong className="text-sm tabular-nums text-[var(--fb-text-primary)]">
                ₹{pendingAmount.toLocaleString('en-IN')}
              </strong>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
