import React, { useState } from 'react';
import {
  Sparkles,
  Calendar,
  Users,
  BookOpen,
  Plus,
  CreditCard,
  QrCode,
  ShieldCheck,
  GraduationCap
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
  onRecordFee: () => void;
  onOpenDeskQr: () => void;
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
  onAdmitStudent,
  onRecordFee,
  onOpenDeskQr,
  className = ''
}) => {
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const greeting = getTimeOfDayGreeting();

  // Curated, high-fidelity Indian educational coaching classroom photograph (Unsplash Commercial License)
  const bannerPhotoUrl =
    'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=800&q=80';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] shadow-xs ${className}`}
    >
      {/* Background Photographic Layer with Scrim Overlay */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {!photoFailed && (
          <img
            src={bannerPhotoUrl}
            alt="Indian Coaching Classroom"
            loading="lazy"
            onLoad={() => setPhotoLoaded(true)}
            onError={() => setPhotoFailed(true)}
            className={`w-full h-full object-cover object-right-top transition-opacity duration-700 opacity-20 dark:opacity-10 scale-105 ${
              photoLoaded ? 'blur-0' : 'blur-xs'
            }`}
          />
        )}
        {/* Directional Gradient Scrim: ensures sharp text contrast */}
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--fb-bg-surface)] via-[var(--fb-bg-surface)]/95 to-[var(--fb-bg-surface)]/60 dark:from-[#141417] dark:via-[#141417]/95 dark:to-[#141417]/60" />
      </div>

      {/* Content Container */}
      <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          {/* Top Pill / Session Badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>
                {greeting}, {isStaff ? 'Desk Coordinator' : 'Institute Director'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fb-text-secondary)]">
              <GraduationCap className="w-3.5 h-3.5 text-[var(--fb-primary)]" />
              <span>Academic Session 2026–2027</span>
            </span>
          </div>

          {/* Institute Title & Verified Badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[var(--fb-text-primary)]">
              {currentOrg.name}
            </h1>
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20"
              title="Verified Educational Institute"
            >
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>Verified Coaching</span>
            </span>
          </div>

          {/* Quick Metrics & Date Subtitle */}
          <p className="text-xs text-[var(--fb-text-secondary)] flex items-center gap-2 flex-wrap pt-0.5">
            <span className="font-semibold text-[var(--fb-text-primary)] flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[var(--fb-text-muted)]" />
              <span>{formattedTodayDate}</span>
            </span>
            <span>·</span>
            <span className="font-semibold text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{activeBatchesCount} Active Batches</span>
            </span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[var(--fb-text-muted)]" />
              <span>{totalStudents} Enrolled Learners</span>
            </span>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
          <ConsoleButton
            variant="primary"
            size="sm"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={onAdmitStudent}
            className="shadow-sm shadow-indigo-500/25"
          >
            Admit Student
          </ConsoleButton>

          <ConsoleButton
            variant="secondary"
            size="sm"
            icon={<CreditCard className="w-3.5 h-3.5 text-amber-500" />}
            onClick={onRecordFee}
          >
            Record Fee
          </ConsoleButton>

          <ConsoleButton
            variant="secondary"
            size="sm"
            icon={<QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
            onClick={onOpenDeskQr}
            title="Open Desk Counter UPI QR"
          >
            Desk QR
          </ConsoleButton>
        </div>
      </div>
    </div>
  );
};
