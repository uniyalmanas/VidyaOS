import React from 'react';
import {
  Calculator,
  Atom,
  FlaskConical,
  Dna,
  Code2,
  Trophy,
  BookOpen,
  Compass,
  Globe2
} from 'lucide-react';

export type SubjectCategory =
  | 'math'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'cs'
  | 'competitive'
  | 'humanities'
  | 'general';

interface SubjectMeta {
  category: SubjectCategory;
  label: string;
  icon: React.ReactNode;
  bgLight: string;
  textLight: string;
  bgDark: string;
  textDark: string;
  borderLight: string;
  borderDark: string;
  gradient: string;
}

export function detectSubjectCategory(subject: string = '', batchName: string = ''): SubjectCategory {
  const text = `${subject} ${batchName}`.toLowerCase();
  if (/(math|calculus|algebra|geometry|trig|quantitative|arithmetic)/.test(text)) {
    return 'math';
  }
  if (/(physic|mechanic|optic|electrom|quantum|thermo)/.test(text)) {
    return 'physics';
  }
  if (/(chem|organic|inorganic|reaction|molecular)/.test(text)) {
    return 'chemistry';
  }
  if (/(bio|botany|zoology|dna|cell|genetics|neet)/.test(text)) {
    return 'biology';
  }
  if (/(comput|code|programm|python|java|web|c\+\+|software|algorithm)/.test(text)) {
    return 'cs';
  }
  if (/(jee|foundation|olympiad|nda|upsc|cuet|entrance|ranker|target)/.test(text)) {
    return 'competitive';
  }
  if (/(english|hindi|history|geography|social|civics|economics|commerce|accounts)/.test(text)) {
    return 'humanities';
  }
  return 'general';
}

export const SUBJECT_METAS: Record<SubjectCategory, SubjectMeta> = {
  math: {
    category: 'math',
    label: 'Mathematics',
    icon: <Calculator className="w-4 h-4" />,
    bgLight: 'bg-indigo-50',
    textLight: 'text-indigo-700',
    bgDark: 'dark:bg-indigo-950/50',
    textDark: 'dark:text-indigo-300',
    borderLight: 'border-indigo-200',
    borderDark: 'dark:border-indigo-800/60',
    gradient: 'from-indigo-600/10 to-blue-600/10'
  },
  physics: {
    category: 'physics',
    label: 'Physics',
    icon: <Atom className="w-4 h-4" />,
    bgLight: 'bg-purple-50',
    textLight: 'text-purple-700',
    bgDark: 'dark:bg-purple-950/50',
    textDark: 'dark:text-purple-300',
    borderLight: 'border-purple-200',
    borderDark: 'dark:border-purple-800/60',
    gradient: 'from-purple-600/10 to-indigo-600/10'
  },
  chemistry: {
    category: 'chemistry',
    label: 'Chemistry',
    icon: <FlaskConical className="w-4 h-4" />,
    bgLight: 'bg-teal-50',
    textLight: 'text-teal-700',
    bgDark: 'dark:bg-teal-950/50',
    textDark: 'dark:text-teal-300',
    borderLight: 'border-teal-200',
    borderDark: 'dark:border-teal-800/60',
    gradient: 'from-teal-600/10 to-emerald-600/10'
  },
  biology: {
    category: 'biology',
    label: 'Biology',
    icon: <Dna className="w-4 h-4" />,
    bgLight: 'bg-rose-50',
    textLight: 'text-rose-700',
    bgDark: 'dark:bg-rose-950/50',
    textDark: 'dark:text-rose-300',
    borderLight: 'border-rose-200',
    borderDark: 'dark:border-rose-800/60',
    gradient: 'from-rose-600/10 to-pink-600/10'
  },
  cs: {
    category: 'cs',
    label: 'Computer Science',
    icon: <Code2 className="w-4 h-4" />,
    bgLight: 'bg-cyan-50',
    textLight: 'text-cyan-700',
    bgDark: 'dark:bg-cyan-950/50',
    textDark: 'dark:text-cyan-300',
    borderLight: 'border-cyan-200',
    borderDark: 'dark:border-cyan-800/60',
    gradient: 'from-cyan-600/10 to-sky-600/10'
  },
  competitive: {
    category: 'competitive',
    label: 'Competitive Exam',
    icon: <Trophy className="w-4 h-4" />,
    bgLight: 'bg-amber-50',
    textLight: 'text-amber-800',
    bgDark: 'dark:bg-amber-950/50',
    textDark: 'dark:text-amber-300',
    borderLight: 'border-amber-200',
    borderDark: 'dark:border-amber-800/60',
    gradient: 'from-amber-600/10 to-orange-600/10'
  },
  humanities: {
    category: 'humanities',
    label: 'Humanities & Commerce',
    icon: <Globe2 className="w-4 h-4" />,
    bgLight: 'bg-blue-50',
    textLight: 'text-blue-700',
    bgDark: 'dark:bg-blue-950/50',
    textDark: 'dark:text-blue-300',
    borderLight: 'border-blue-200',
    borderDark: 'dark:border-blue-800/60',
    gradient: 'from-blue-600/10 to-slate-600/10'
  },
  general: {
    category: 'general',
    label: 'Foundation',
    icon: <Compass className="w-4 h-4" />,
    bgLight: 'bg-slate-50',
    textLight: 'text-slate-700',
    bgDark: 'dark:bg-slate-900',
    textDark: 'dark:text-slate-300',
    borderLight: 'border-slate-200',
    borderDark: 'dark:border-slate-800',
    gradient: 'from-slate-600/10 to-zinc-600/10'
  }
};

interface SubjectThumbnailProps {
  subject: string;
  batchName?: string;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export const SubjectThumbnail: React.FC<SubjectThumbnailProps> = ({
  subject,
  batchName = '',
  size = 'md',
  showLabel = false,
  className = ''
}) => {
  const category = detectSubjectCategory(subject, batchName);
  const meta = SUBJECT_METAS[category];

  const sizeClasses = {
    sm: 'w-7 h-7 rounded-lg text-xs',
    md: 'w-9 h-9 rounded-xl text-sm',
    lg: 'w-11 h-11 rounded-2xl text-base'
  }[size];

  return (
    <div className={`inline-flex items-center gap-2 group ${className}`}>
      <span
        className={`flex items-center justify-center flex-shrink-0 border ${sizeClasses} ${meta.bgLight} ${meta.textLight} ${meta.bgDark} ${meta.textDark} ${meta.borderLight} ${meta.borderDark} shadow-2xs transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-2`}
        title={meta.label}
      >
        {meta.icon}
      </span>
      {showLabel && (
        <span className="text-xs font-semibold text-[var(--fb-text-primary)] truncate">
          {meta.label}
        </span>
      )}
    </div>
  );
};
