import React from 'react';
import { motion } from 'motion/react';
import { ConsoleButton } from './ConsoleButton';

export type EmptyStateKind =
  | 'no-students'
  | 'no-batches'
  | 'no-teachers'
  | 'no-fees'
  | 'no-exams'
  | 'no-announcements'
  | 'no-timetable'
  | 'no-inquiries'
  | 'no-materials'
  | 'no-assignments'
  | 'no-attendance'
  | 'all-caught-up'
  | 'generic';

export interface EmptyStateProps {
  kind?: EmptyStateKind;
  variant?: EmptyStateKind;
  title?: string;
  description?: string;
  actionText?: string;
  actionIcon?: React.ReactNode;
  onAction?: () => void;
  secondaryActionText?: string;
  onSecondaryAction?: () => void;
  size?: number;
  className?: string;
}

const EmptyIllustrations: Record<EmptyStateKind, React.FC<{ size?: number }>> = {
  'no-students': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="8" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      {/* Student Figure */}
      <circle cx="80" cy="42" r="16" fill="currentColor" className="text-indigo-600 dark:text-indigo-400" />
      <path d="M54 90C54 75.64 65.64 64 80 64C94.36 64 106 75.64 106 90V98H54V90Z" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-indigo-600 dark:text-indigo-400" />
      {/* Student Cap */}
      <path d="M80 20L102 30L80 40L58 30L80 20Z" fill="currentColor" className="text-amber-500 dark:text-amber-400" />
      <path d="M102 30V44" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-amber-600 dark:text-amber-300" />
      {/* Notebook with pen */}
      <rect x="94" y="66" width="30" height="38" rx="3" fill="currentColor" stroke="currentColor" strokeWidth="2" className="text-indigo-600 dark:text-indigo-400" />
      <line x1="100" y1="74" x2="118" y2="74" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-indigo-400" />
      <line x1="100" y1="82" x2="114" y2="82" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-indigo-400" />
      <line x1="100" y1="90" x2="110" y2="90" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-indigo-400" />
      {/* Sparkles */}
      <circle cx="44" cy="38" r="3" fill="currentColor" className="text-amber-400" />
      <circle cx="126" cy="48" r="2.5" fill="currentColor" className="text-indigo-400" />
    </svg>
  ),

  'no-batches': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="110" rx="64" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      {/* Classroom Board on Stand */}
      <rect x="36" y="22" width="88" height="58" rx="4" fill="currentColor" stroke="currentColor" strokeWidth="3" className="text-amber-700 dark:text-amber-600" />
      <rect x="42" y="28" width="76" height="46" rx="2" fill="currentColor" className="text-emerald-900/60 dark:text-emerald-900/40" />
      {/* Math on chalkboard */}
      <path d="M50 42L56 54L64 36" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
      <text x="70" y="44" fill="white" fontSize="10" fontFamily="monospace" opacity="0.85">A = πr²</text>
      <text x="50" y="62" fill="white" fontSize="9" fontFamily="sans-serif" opacity="0.75">Batch 2026</text>
      {/* Easel legs */}
      <line x1="52" y1="80" x2="40" y2="108" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" className="text-amber-700 dark:text-amber-600" />
      <line x1="108" y1="80" x2="120" y2="108" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" className="text-amber-700 dark:text-amber-600" />
      <line x1="80" y1="80" x2="80" y2="108" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-amber-800 dark:text-amber-700" />
    </svg>
  ),

  'no-teachers': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      {/* Instructor with pointer */}
      <circle cx="70" cy="40" r="15" fill="currentColor" className="text-purple-600 dark:text-purple-400" />
      <path d="M46 88C46 74 57 63 70 63C83 63 94 74 94 88V96H46V88Z" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-purple-600 dark:text-purple-400" />
      {/* Pointer stick */}
      <line x1="90" y1="72" x2="124" y2="40" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-amber-600 dark:text-amber-400" />
      {/* Academic certificate ribbon */}
      <rect x="110" y="24" width="30" height="22" rx="2" fill="currentColor" stroke="currentColor" strokeWidth="2" className="text-purple-600 dark:text-purple-400" />
      <circle cx="125" cy="35" r="4" fill="currentColor" className="text-amber-500" />
      <path d="M123 39L121 46L125 43L129 46L127 39" fill="currentColor" className="text-amber-600" />
    </svg>
  ),

  'no-fees': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      {/* Ledger & Rupee Coin */}
      <rect x="42" y="32" width="60" height="70" rx="6" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-indigo-600 dark:text-indigo-400" />
      <line x1="52" y1="46" x2="88" y2="46" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-indigo-300 dark:text-indigo-600" />
      <line x1="52" y1="56" x2="82" y2="56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-indigo-300 dark:text-indigo-600" />
      <line x1="52" y1="66" x2="74" y2="66" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-indigo-300 dark:text-indigo-600" />
      {/* Gold INR coin */}
      <circle cx="106" cy="68" r="22" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-amber-600 dark:text-amber-300" />
      <circle cx="106" cy="68" r="17" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" className="text-amber-700/60" />
      <text x="106" y="75" textAnchor="middle" fill="currentColor" fontSize="18" fontWeight="bold" fontFamily="sans-serif" className="text-amber-900 dark:text-amber-950">₹</text>
    </svg>
  ),

  'no-exams': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      {/* Exam clipboard */}
      <rect x="52" y="24" width="56" height="76" rx="5" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-rose-500 dark:text-rose-400" />
      <rect x="66" y="18" width="28" height="10" rx="3" fill="currentColor" className="text-rose-600 dark:text-rose-500" />
      <line x1="62" y1="42" x2="98" y2="42" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-slate-300 dark:text-slate-600" />
      <line x1="62" y1="52" x2="92" y2="52" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-slate-300 dark:text-slate-600" />
      <line x1="62" y1="62" x2="86" y2="62" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-slate-300 dark:text-slate-600" />
      {/* A+ Badge */}
      <circle cx="98" cy="80" r="15" fill="currentColor" className="text-emerald-500" stroke="white" strokeWidth="2" />
      <text x="98" y="85" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A+</text>
    </svg>
  ),

  'no-announcements': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      {/* Megaphone */}
      <path d="M48 64V52L86 36V80L48 64Z" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-blue-600 dark:text-blue-400" />
      <rect x="36" y="50" width="12" height="16" rx="2" fill="currentColor" className="text-blue-600 dark:text-blue-400" />
      <path d="M54 66L60 84H50L46 66" fill="currentColor" className="text-blue-700 dark:text-blue-500" />
      {/* Sound waves */}
      <path d="M96 46C102 52 102 64 96 70" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-amber-500" />
      <path d="M106 38C116 48 116 68 106 78" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-amber-400" />
      <circle cx="120" cy="40" r="2.5" fill="currentColor" className="text-blue-400" />
    </svg>
  ),

  'no-timetable': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      {/* Calendar Grid */}
      <rect x="42" y="26" width="76" height="68" rx="6" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-teal-600 dark:text-teal-400" />
      <path d="M42 42H118" stroke="currentColor" strokeWidth="2" className="text-teal-600 dark:text-teal-400" />
      <rect x="52" y="18" width="6" height="12" rx="2" fill="currentColor" className="text-amber-500" />
      <rect x="102" y="18" width="6" height="12" rx="2" fill="currentColor" className="text-amber-500" />
      {/* Grid cells */}
      <circle cx="56" cy="54" r="4" fill="currentColor" className="text-teal-500/30" />
      <circle cx="72" cy="54" r="4" fill="currentColor" className="text-teal-500" />
      <circle cx="88" cy="54" r="4" fill="currentColor" className="text-teal-500/30" />
      <circle cx="104" cy="54" r="4" fill="currentColor" className="text-teal-500/30" />
      <circle cx="56" cy="70" r="4" fill="currentColor" className="text-teal-500/30" />
      <circle cx="72" cy="70" r="4" fill="currentColor" className="text-teal-500/30" />
      <circle cx="88" cy="70" r="4" fill="currentColor" className="text-amber-500" />
      <circle cx="104" cy="70" r="4" fill="currentColor" className="text-teal-500/30" />
    </svg>
  ),

  'no-inquiries': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      <rect x="46" y="28" width="68" height="66" rx="8" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-indigo-600 dark:text-indigo-400" />
      <circle cx="70" cy="52" r="10" fill="currentColor" stroke="currentColor" strokeWidth="2" className="text-indigo-600 dark:text-indigo-400" />
      <path d="M58 76C58 70 64 66 70 66C76 66 82 70 82 76" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-indigo-600 dark:text-indigo-400" />
      <circle cx="98" cy="46" r="12" fill="currentColor" className="text-amber-400" />
      <text x="98" y="51" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="bold" className="text-amber-950">?</text>
    </svg>
  ),

  'no-materials': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      <path d="M46 44L80 30L114 44L80 58L46 44Z" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-blue-600 dark:text-blue-400" />
      <path d="M46 56L80 70L114 56" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-blue-600 dark:text-blue-400" />
      <path d="M46 68L80 82L114 68" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-blue-600 dark:text-blue-400" />
      <circle cx="118" cy="38" r="3" fill="currentColor" className="text-amber-400" />
    </svg>
  ),

  'no-assignments': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      <rect x="46" y="24" width="68" height="74" rx="8" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-violet-600 dark:text-violet-400" />
      <line x1="60" y1="44" x2="100" y2="44" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
      <line x1="60" y1="58" x2="94" y2="58" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      <line x1="60" y1="72" x2="84" y2="72" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <circle cx="114" cy="84" r="14" fill="currentColor" className="text-amber-400" stroke="white" strokeWidth="2" />
      <path d="M108 84L112 88L121 79" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),

  'no-attendance': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      <rect x="42" y="26" width="76" height="68" rx="8" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-emerald-600 dark:text-emerald-400" />
      <circle cx="80" cy="62" r="18" fill="white" fillOpacity="0.2" />
      <path d="M71 62L77 68L90 55" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),

  'all-caught-up': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      <circle cx="80" cy="58" r="30" fill="currentColor" className="text-emerald-500/20 dark:text-emerald-400/20" stroke="currentColor" strokeWidth="2.5" />
      <path d="M66 58L75 68L96 47" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600 dark:text-emerald-400" />
      <circle cx="44" cy="36" r="3" fill="currentColor" className="text-amber-400" />
      <circle cx="118" cy="40" r="3" fill="currentColor" className="text-indigo-400" />
      <circle cx="112" cy="86" r="2.5" fill="currentColor" className="text-emerald-400" />
    </svg>
  ),

  'generic': () => (
    <svg className="w-36 h-28 mx-auto" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="108" rx="60" ry="7" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.04]" />
      <rect x="50" y="32" width="60" height="60" rx="8" fill="currentColor" stroke="currentColor" strokeWidth="2.5" className="text-slate-400 dark:text-slate-500" />
      <circle cx="80" cy="62" r="14" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" className="text-slate-400 dark:text-slate-500" />
    </svg>
  )
};

export const EmptyStateIllustration: React.FC<EmptyStateProps> = ({
  kind,
  variant,
  title,
  description,
  actionText,
  actionIcon,
  onAction,
  secondaryActionText,
  onSecondaryAction,
  size,
  className = ''
}) => {
  const resolvedKind: EmptyStateKind = kind || variant || 'generic';
  const SvgIllustration = EmptyIllustrations[resolvedKind] || EmptyIllustrations.generic;

  if (!title && !description && !onAction) {
    return (
      <div className={`flex items-center justify-center ${className}`} style={size ? { width: size, height: size } : undefined}>
        <SvgIllustration size={size} />
      </div>
    );
  }

  return (
    <div className={`py-8 px-4 text-center max-w-md mx-auto space-y-3 ${className}`}>
      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        whileHover={{ scale: 1.04, rotate: 1 }}
        className="inline-block"
      >
        <SvgIllustration size={size} />
      </motion.div>
      {(title || description) && (
        <div className="space-y-1">
          {title && (
            <h3 className="text-[15px] font-bold text-[var(--fb-text-primary)] font-display tracking-tight">
              {title}
            </h3>
          )}
          {description && (
            <p className="text-[13px] text-[var(--fb-text-secondary)] leading-relaxed max-w-sm mx-auto">
              {description}
            </p>
          )}
        </div>
      )}

      {(onAction || onSecondaryAction) && (
        <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
          {onAction && actionText && (
            <ConsoleButton
              variant="primary"
              size="sm"
              icon={actionIcon}
              onClick={onAction}
            >
              {actionText}
            </ConsoleButton>
          )}
          {onSecondaryAction && secondaryActionText && (
            <ConsoleButton
              variant="secondary"
              size="sm"
              onClick={onSecondaryAction}
            >
              {secondaryActionText}
            </ConsoleButton>
          )}
        </div>
      )}
    </div>
  );
};
