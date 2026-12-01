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

const BANNER_IMAGES = [
  {
    src: 'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=900&q=85',
    alt: 'Indian coaching teacher mentoring students in classroom',
    caption: 'Interactive Classroom Mentoring'
  },
  {
    src: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=85',
    alt: 'Students collaborating together in coaching session',
    caption: 'Peer Learning & Doubt Solving'
  }
];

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
  const [photoIndex, setPhotoIndex] = useState(0);
  const [allPhotosFailed, setAllPhotosFailed] = useState(false);
  const greeting = getTimeOfDayGreeting();
  const activePhoto = BANNER_IMAGES[photoIndex];

  const handlePhotoError = () => {
    if (photoIndex < BANNER_IMAGES.length - 1) {
      setPhotoIndex(prev => prev + 1);
      setPhotoLoaded(false);
    } else {
      setAllPhotosFailed(true);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] shadow-xs ${className}`}
    >
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
        {/* Left: Institute Context, Metrics & Primary Actions */}
        <div className="space-y-3 flex-1 min-w-0">
          {/* Top Pill / Session Badge */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {greeting}, {isStaff ? 'Desk Coordinator' : 'Institute Director'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fb-text-secondary)]">
              <GraduationCap className="w-4 h-4 text-[var(--fb-primary)]" />
              <span>Academic Session 2026–2027</span>
            </span>
          </div>

          {/* Institute Title & Verified Badge */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-[28px] leading-tight font-bold font-display tracking-tight text-[var(--fb-text-primary)]">
              {currentOrg.name}
            </h1>
            <span
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 rounded-md border border-emerald-500/20"
              title="Verified Educational Institute"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Verified Coaching</span>
            </span>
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
          </div>
        </div>

        {/* Right: Crisp, Full-Visibility Educational Photograph */}
        <div className="relative w-full lg:w-[310px] xl:w-[350px] h-40 sm:h-44 flex-shrink-0 rounded-xl overflow-hidden border border-[var(--fb-border)] bg-slate-100 dark:bg-slate-800 shadow-sm group">
          {!photoLoaded && !allPhotosFailed && (
            <div className="absolute inset-0 animate-pulse bg-slate-200 dark:bg-slate-800" />
          )}

          {!allPhotosFailed ? (
            <img
              src={activePhoto.src}
              alt={activePhoto.alt}
              onLoad={() => setPhotoLoaded(true)}
              onError={handlePhotoError}
              className={`w-full h-full object-cover object-center transition-all duration-500 group-hover:scale-[1.03] ${
                photoLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-600/15 via-indigo-500/10 to-amber-500/15 p-4 text-center">
              <GraduationCap className="w-10 h-10 text-[var(--fb-primary)] mb-1.5" />
              <span className="text-xs font-semibold text-[var(--fb-text-primary)]">
                {currentOrg.name}
              </span>
              <span className="text-[11px] text-[var(--fb-text-secondary)]">
                Session 2026–2027
              </span>
            </div>
          )}

          {/* Subtle bottom caption overlay */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent px-3 py-2 flex items-center justify-between">
            <span className="text-xs font-medium text-white truncate">
              {activePhoto.caption}
            </span>
            <span className="text-[11px] font-semibold text-amber-300 bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-xs">
              2026–27
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
