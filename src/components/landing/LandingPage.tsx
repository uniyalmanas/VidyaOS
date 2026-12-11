import React, { useState, useEffect } from 'react';
import {
  Building2, Users, BookOpen, GraduationCap, ShieldCheck, ArrowRight, Sparkles,
  Smartphone, QrCode, Shield, Clock, ChevronDown, TrendingUp, Check, CalendarCheck, FileText,
  ExternalLink, Sun, Moon, DownloadCloud, Menu, X, Network, Wallet, Gem,
  Image, Video, MessageCircle, Palette, Zap
} from 'lucide-react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { CloudSkuId, UserRole } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { CLOUD_SKUS } from '../../lib/entitlements';
import {
  ConsoleButton,
  StatusChip,
  VidyaLogo,
  Reveal,
  RevealGroup,
  CountUp,
  HowItWorksInfographic
} from '../ui';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { getVisualAsset } from '../../lib/visualAssets';
import { PwaInstallModal } from '../common/PwaInstallModal';
import {
  fadeUp, fadeUpLg, staggerContainer, dropdownIn, tFast, tSpring, easings
} from '../../lib/motion';

interface LandingPageProps {
  onSelectRole: (role: UserRole) => void;
  onOpenPaperStudio: () => void;
  canLaunchPlatformOwnerDemo: boolean;
  onOpenLogin: () => void;
  onOpenArchitecture?: () => void;
  onEnterApp: () => void;
  onOpenRegister?: (planId?: 'starter' | 'growth' | 'pro') => void;
}

const border = 'border border-black/[0.08] dark:border-white/[0.08]';
const card = `bg-white dark:bg-[#1C1C1E] ${border} shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.4)]`;
const muted = 'text-[#86868B] dark:text-[#86868B]';
const sectionTitle = 'text-xs uppercase tracking-wider font-semibold text-[var(--fb-primary)] font-apple-text';
const heading = 'text-3xl sm:text-4xl lg:text-5xl font-semibold font-apple-display tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]';

const navLinks = [
  { href: '/for-learners', label: 'For learners' },
  { href: '/for-institutes', label: 'For institutes' },
  { href: '/exam-paper-studio', label: 'Exam Paper Studio' },
  { href: '#pricing-tiers', label: 'Pricing' },
];

const roleTabs: { id: UserRole; label: string; icon: React.ElementType }[] = [
  { id: 'CENTER_ADMIN', label: 'Center Admin Console', icon: Building2 },
  { id: 'PARENT', label: 'Parent Portal (Multi-Child)', icon: Users },
  { id: 'TEACHER', label: 'Faculty Attendance Desk', icon: BookOpen },
  { id: 'STUDENT', label: 'Student Workspace', icon: GraduationCap },
  { id: 'PLATFORM_OWNER', label: 'SaaS Super-Admin', icon: ShieldCheck },
];

const features = [
  { icon: QrCode, tint: 'bg-blue-500/10 text-[var(--fb-primary)]', title: 'UPI Fee Management',
    text: 'Create fee invoices with student and batch details, share UPI payment options, and keep receipts available to families.',
    points: ['Automated WhatsApp Due Reminders', 'GST / PAN Ready Digital Receipts'] },
  { icon: Smartphone, tint: 'bg-amber-500/10 text-[var(--fb-accent)]', title: 'Mobile Batch Attendance',
    text: 'Record attendance from a mobile roster and keep each batch’s attendance history available to your team.',
    points: ['Batch attendance records', 'Optional parent notifications'] },
  { icon: Building2, tint: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300', title: 'Batches & Branches',
    text: 'Organize morning, evening, and weekend batches across multiple branches — school boards (CBSE, ICSE, State), IIT-JEE/NEET, and government-exam coaching (SSC, Banking, Railways, UPSC & State PSC).',
    points: ['Branch-Level Revenue Ledgers', 'Shared Faculty Timetable Slots'] },
  { icon: Sparkles, tint: 'bg-[#AF52DE]/12 text-[#AF52DE] dark:text-[#BF5AF2]', title: 'AI Study Assistant (Gemini)',
    text: 'Integrated Google Gemini intelligence grounds syllabus questions, creates instant test diagnostic summaries, and helps students review tricky concepts.',
    points: ['Smart Syllabus & Exam Tracker', 'Diagnostic Test Report Generation'] },
  { icon: Shield, tint: 'bg-[#34C759]/12 text-[#248A3D] dark:text-[#30D158]', title: 'Multi-Tenant Data Privacy',
    text: 'Every coaching center gets a dedicated tenant workspace. Student phone numbers, fee data, and exam results are never mixed or shared with competitors.',
    points: ['Strict Role-Based Isolation', 'Hardened Firestore Security Rules'] },
  { icon: Clock, tint: 'bg-orange-500/10 text-[var(--fb-accent)]', title: 'Offline-Resilient Cloud Sync',
    text: 'Never halt attendance or receipt printing because of a broadband drop. Data is cached locally and automatically syncs when the connection resumes.',
    points: ['Instant Local-First Performance', 'Background Firestore Sync'] },
];

const pricingPlans: {
  id: 'starter' | 'growth' | 'pro';
  name: string;
  badge?: string;
  segment: string;
  priceMonthly: string;
  priceAnnual: string;
  blurb: string;
  cta: string;
  featured?: boolean;
  items: readonly string[];
}[] = [
  {
    id: 'starter',
    name: 'Starter',
    segment: '20 – 80 students · Home & single-tutor',
    priceMonthly: '₹499',
    priceAnnual: 'or ₹3,999/yr',
    blurb: 'Everything a solo tutor or small center needs to ditch registers and collect fees faster.',
    cta: 'Start 14-Day Free Trial',
    items: [
      'Up to 80 students · 1 branch',
      'Mobile batch attendance',
      'Fee receipts + Desk UPI QR',
      'Student & Parent portals',
      'Homework, marks & timetable',
      'Offline-first cloud sync'
    ]
  },
  {
    id: 'growth',
    name: 'Growth',
    badge: 'MOST POPULAR',
    segment: '80 – 400 students · 2–8 faculty',
    priceMonthly: '₹1,499',
    priceAnnual: 'or ₹11,999/yr',
    blurb: 'Built for growing coaching centers with multiple batches, front-desk staff, and parent alerts.',
    cta: 'Choose Growth Plan',
    featured: true,
    items: [
      'Up to 400 students · 5 branches',
      'Staff Desk role & fee counter',
      'Automated WhatsApp fee reminders',
      'Faculty batch allotment & salary',
      'P&L analytics & CSV exports',
      'Audit trail & inquiry CRM'
    ]
  },
  {
    id: 'pro',
    name: 'Pro Academy',
    segment: '400+ students · Multi-branch',
    priceMonthly: '₹2,999',
    priceAnnual: 'or ₹24,999/yr',
    blurb: 'Full-scale multi-branch operations with custom branding and automated payment reconciliation.',
    cta: 'Choose Pro Academy',
    items: [
      'Unlimited students & branches',
      'Custom domain & institute brand',
      'Razorpay auto-reconciliation',
      'Cross-branch revenue analytics',
      'Priority onboarding & migration',
      'Dedicated WhatsApp/phone support'
    ]
  }
];

/** Per-SKU visual identity for the Cloud Store shelf. */
const skuTints: Record<CloudSkuId, { emoji: string; tint: string }> = {
  media: { emoji: '🖼️', tint: 'bg-sky-500/10 text-sky-600 dark:text-sky-300' },
  messaging: { emoji: '💬', tint: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' },
  growth: { emoji: '🚀', tint: 'bg-teal-500/10 text-teal-600 dark:text-teal-300' },
  brand: { emoji: '🎨', tint: 'bg-pink-500/10 text-pink-600 dark:text-pink-300' },
  app: { emoji: '📱', tint: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300' },
  video: { emoji: '🎬', tint: 'bg-purple-500/10 text-purple-600 dark:text-purple-300' },
  ai: { emoji: '✨', tint: 'bg-amber-500/10 text-amber-600 dark:text-amber-300' },
  pro: { emoji: '💎', tint: 'bg-[#EA580C]/10 text-[#EA580C] dark:text-[#FDBA74]' }
};

const skuIcons: Record<CloudSkuId, React.ElementType> = {
  media: Image,
  messaging: MessageCircle,
  growth: TrendingUp,
  brand: Palette,
  app: Smartphone,
  video: Video,
  ai: Sparkles,
  pro: Gem
};

/** Rotated sticker badge with a playful hover wiggle + optional emoji. */
const Sticker: React.FC<{
  children: React.ReactNode;
  className?: string;
  emoji?: string;
  tilt?: number;
  pop?: boolean;
}> = ({ children, className = '', emoji, tilt = -4, pop = true }) => (
  <span
    style={{ '--tilt': `${tilt}deg` } as React.CSSProperties}
    className={`animate-wiggle-hover inline-flex items-center gap-1.5 rounded-2xl border-2 border-dashed px-3 py-1.5 text-xs font-funky font-bold select-none shadow-[0_6px_20px_rgba(0,0,0,0.14)] ${pop ? 'animate-pop' : ''} ${className}`}
  >
    {emoji && <span className="text-sm leading-none">{emoji}</span>}
    {children}
  </span>
);

const faqs = [
  { q: 'Is VidyaOS really free? What is the catch?',
    a: "No catch — the core ERP is free forever for every center: 150 students, 2 branches, unlimited staff, and 1 GB of media storage. Attendance, UPI invoicing, the parent portal and push notifications never cost a rupee. Optional Starter, Growth, and Pro bundles are separate offers; you do not need a paid plan to use the free core. Cloud add-ons such as extra storage, automated WhatsApp/SMS, a branded app, hosted video, or AI credits are also optional. No card is required to start." },
  { q: 'How does UPI Fee Collection work? Do we need a complex payment gateway?',
    a: "No payment gateway or commercial merchant account required. VidyaOS generates instant dynamic UPI QR codes and deep-links for PhonePe, Google Pay, and Paytm directly mapped to your coaching institute's UPI VPA. When parents pay, automated receipts with GST/PAN and student enrollment details are generated instantly." },
  { q: 'Can teachers mark attendance from their personal mobile phones?',
    a: 'Yes. Teachers can use a responsive mobile roster to record batch attendance. Parent notifications can be sent based on the institute’s communication setup.' },
  { q: 'What if a parent has two or three children enrolled in different batches?',
    a: "VidyaOS has native Multi-Child support. Parents switch between their children in 1 tap from their portal without separate logins or accounts, seeing each child's individual attendance, test ranks, and fee invoices." },
  { q: 'Can VidyaOS work if the internet connection is unstable at our center?',
    a: 'Yes. VidyaOS is built with an offline-first architecture powered by client caching and hybrid Firestore synchronization. Attendance and student records load from offline storage, and sync seamlessly once connectivity restores.' },
  { q: 'Can we manage multiple branches under a single center owner login?',
    a: 'Yes. The free core already supports 2 branches with branch-level revenue filters and shared faculty schedules; larger networks can stack Cloud Pro for a bigger footprint. All from one owner login.' },
];

/* ------------------------------------------------------------------ */
/* Interactive demo widgets.                                           */
/* These live at MODULE scope on purpose: child components holding     */
/* useState inside the LandingPage body would remount on every parent  */
/* render and lose their state.                                        */
/* ------------------------------------------------------------------ */

const fmtINR = (n: number) => Math.round(n).toLocaleString('en-IN');
/** Number that smoothly springs toward `value` instead of snapping. */
const AnimatedNumber: React.FC<{
  value: number;
  format: (n: number) => string;
  className?: string;
}> = ({ value, format, className }) => {
  const source = useMotionValue(value);
  const spring = useSpring(source, { stiffness: 170, damping: 26, mass: 0.6 });
  const [display, setDisplay] = useState(() => format(value));

  useEffect(() => {
    source.set(value);
  }, [value, source]);

  useEffect(() => spring.on('change', latest => setDisplay(format(latest))), [spring, format]);

  return <span className={`count-up ${className ?? ''}`}>{display}</span>;
};

/** Parent-portal demo: paying the fee flips the button into a paid state. */
const PayFeeButton: React.FC = () => {
  const [paid, setPaid] = useState(false);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {paid ? (
        <motion.span
          key="paid"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={tSpring}
          className="inline-flex items-center justify-center gap-1.5 h-8 px-4 min-w-[160px] rounded-full text-xs font-bold select-none bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40"
        >
          <Check className="w-3.5 h-3.5" />
          Paid ₹2,500
        </motion.span>
      ) : (
        <motion.button
          key="pay"
          type="button"
          onClick={() => setPaid(true)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={tFast}
          className="hover-lift inline-flex items-center justify-center gap-1.5 h-8 px-4 min-w-[160px] rounded-full text-xs font-bold text-white cursor-pointer select-none bg-[var(--fb-primary)] hover:bg-[var(--fb-primary-hover)] border border-black/10 dark:border-white/15 shadow-[0_2px_12px_rgba(79,70,229,0.35)] active:scale-[0.97]"
        >
          <QrCode className="w-3.5 h-3.5" />
          Pay Fee (₹2,500)
        </motion.button>
      )}
    </AnimatePresence>
  );
};

type AttMark = 'P' | 'A' | 'L';

const rosterStudents = [
  { name: 'Rahul Sharma', roll: '10-01' },
  { name: 'Priya Verma', roll: '10-02' },
  { name: 'Aman Gupta', roll: '10-03' },
  { name: 'Sneha Iyer', roll: '10-04' },
];

const markPill: Record<AttMark, string> = {
  P: 'bg-[#188038]',
  A: 'bg-[#DC2626]',
  L: 'bg-[var(--fb-accent)]',
};

/**
 * Teacher demo: P/A/L segmented control per row (with a sliding layoutId
 * indicator) plus a working "Mark All 32 Present" bulk action.
 */
const AttendanceDesk: React.FC = () => {
  const [marks, setMarks] = useState<AttMark[]>(['P', 'P', 'A', 'P']);
  const allPresent = marks.every(m => m === 'P');

  const setMark = (idx: number, m: AttMark) =>
    setMarks(prev => prev.map((v, i) => (i === idx ? m : v)));

  const markAllPresent = () => setMarks(rosterStudents.map(() => 'P' as AttMark));

  return (
    <div className={`${card} p-4 rounded-xl space-y-3`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold">Batch Roster Attendance (Class 10 CBSE Math)</span>
          <p className={`text-[11px] ${muted}`}>Faculty: Prof. Anjali Sharma · 32 Students Enrolled</p>
        </div>
        <button
          type="button"
          onClick={markAllPresent}
          aria-disabled={allPresent}
          className={`inline-flex items-center justify-center h-7 px-3.5 min-w-[160px] rounded-full text-xs font-bold select-none transition-colors duration-150 ${
            allPresent
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 cursor-default'
              : 'hover-lift text-white cursor-pointer bg-[var(--fb-primary)] hover:bg-[var(--fb-primary-hover)] border border-black/10 dark:border-white/15 shadow-[0_2px_12px_rgba(79,70,229,0.35)] active:scale-[0.97]'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={allPresent ? 'done' : 'todo'}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={tSpring}
              className="inline-flex items-center gap-1.5"
            >
              {allPresent ? (
                <><Check className="w-3.5 h-3.5" /> 32 Present</>
              ) : (
                'Mark All 32 Present'
              )}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>

      <div className="space-y-1.5">
        {rosterStudents.map((s, i) => (
          <div
            key={s.roll}
            className="p-2.5 bg-[#F5F5F7] dark:bg-[#000000] rounded-lg text-xs flex items-center justify-between gap-2 border border-black/[0.04] dark:border-white/[0.06]"
          >
            <span className="truncate">{s.name} · Roll {s.roll}</span>
            <div className="flex gap-0.5 p-0.5 rounded-lg bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] flex-shrink-0">
              {(['P', 'A', 'L'] as AttMark[]).map(m => {
                const active = marks[i] === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMark(i, m)}
                    aria-label={`${m === 'P' ? 'Present' : m === 'A' ? 'Absent' : 'Late'} for ${s.name}`}
                    aria-pressed={active}
                    className={`relative px-2 py-0.5 rounded-md font-bold text-[10px] cursor-pointer transition-colors duration-150 ${
                      active ? 'text-white' : 'text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`attMark-${i}`}
                        transition={tSpring}
                        className={`absolute inset-0 rounded-md transition-colors duration-200 ${markPill[m]}`}
                      />
                    )}
                    <span className="relative z-10">{m}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <p className={`text-[10px] ${muted} pl-1`}>…and 28 more students in this batch</p>
      </div>
    </div>
  );
};

/** Student demo: "View Solution" expands an inline step-by-step answer. */
const StudentTestCard: React.FC = () => {
  const [showSolution, setShowSolution] = useState(false);

  return (
    <div className={`${card} p-4 rounded-xl space-y-3`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold">Student Academic Vault · Rahul Sharma</span>
          <p className={`text-[11px] ${muted}`}>Class 10 CBSE · Mathematics & Science</p>
        </div>
        <div><StatusChip label="RANK #2" variant="success" size="xs" /></div>
      </div>

      <div className="p-3 bg-[#F5F5F7] dark:bg-[#000000] rounded-lg text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-black/[0.04] dark:border-white/[0.06]">
        <div>
          <span className="font-semibold">Diagnostic Test 3: Trigonometry</span>
          <p className={`text-[10px] ${muted}`}>Scored 44/50 (88%) · Percentile: 94th</p>
        </div>
        <button
          type="button"
          onClick={() => setShowSolution(v => !v)}
          aria-expanded={showSolution}
          className="shrink-0 inline-flex items-center gap-1.5 h-7 px-3.5 rounded-full text-xs font-bold cursor-pointer bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-[var(--fb-primary-subtle)] hover:text-[var(--fb-primary)] hover:border-[var(--fb-primary-border)] dark:hover:bg-[var(--fb-primary-subtle)] dark:hover:text-[var(--fb-primary)] dark:hover:border-[var(--fb-primary-border)] transition-colors duration-150 active:scale-[0.97]"
        >
          <motion.span animate={{ rotate: showSolution ? 180 : 0 }} transition={tFast} className="inline-flex">
            <ChevronDown className="w-3.5 h-3.5" />
          </motion.span>
          {showSolution ? 'Hide Solution' : 'View Solution'}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {showSolution && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: easings.outQuart }}
            className="overflow-hidden"
          >
            <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.08] text-left">
              <span className="font-bold text-[11px] text-[var(--fb-primary)]">Q7 · Step-by-step solution</span>
              <p className={`text-[11px] ${muted} mt-1 leading-relaxed`}>
                Given cos θ = 0.6 → sin θ = √(1 − 0.36) = 0.8. Opposite : Hypotenuse = 0.8 : 1,
                so the triangle area resolves to <strong className="text-[#188038] dark:text-[#30D158]">48 cm²</strong>. Marks awarded: 5/5.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/** Console address-bar latency chip: cheap rotating "live" values. */
const latencySamples = [12, 11, 14, 9, 13, 10, 16, 12];

const LiveLatencyChip: React.FC = () => {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setIdx(v => (v + 1) % latencySamples.length), 2600);
    return () => window.clearInterval(id);
  }, []);

  return (
    <motion.span
      key={latencySamples[idx]}
      initial={{ opacity: 0.35, y: -3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={tFast}
      className="text-[9px] px-1 rounded tabular-nums bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-sans font-bold flex-shrink-0"
    >
      {latencySamples[idx]}ms
    </motion.span>
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onSelectRole, onOpenPaperStudio, canLaunchPlatformOwnerDemo, onOpenLogin, onOpenArchitecture, onEnterApp, onOpenRegister
}) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const pwaState = usePwaInstall();
  const [isPwaModalOpen, setIsPwaModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dynamic scroll state to elevate header on scroll
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const [activePreviewTab, setActivePreviewTab] = useState<UserRole>('CENTER_ADMIN');
  const [studentCount, setStudentCount] = useState(250);
  const [monthlyFee, setMonthlyFee] = useState(2500);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const platformOwnerAccessRequired = activePreviewTab === 'PLATFORM_OWNER' && !canLaunchPlatformOwnerDemo;
  const loginRequiredForPreview = activePreviewTab !== 'CENTER_ADMIN' && activePreviewTab !== 'PLATFORM_OWNER';

  const monthlyFeeVolume = studentCount * monthlyFee;

  const registerCenter = () =>
    onOpenRegister ? onOpenRegister() : onSelectRole('CENTER_ADMIN');

  return (
    <div className="w-full min-w-0 min-h-dvh overflow-x-hidden scroll-smooth bg-[#F5F5F7] dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7] font-apple-text selection:bg-[var(--fb-primary-subtle)] selection:text-[var(--fb-primary)] transition-colors duration-200">

      {/* Dynamic Top App Bar: Apple Frosted Glass with Liquid Blur */}
      <nav
        className={`sticky top-0 z-50 w-full transition-all duration-300 px-4 sm:px-6 lg:px-8 ${
          isScrolled
            ? 'bg-white/90 dark:bg-[#000000]/90 backdrop-blur-2xl border-b border-black/[0.08] dark:border-white/[0.1] shadow-[0_10px_30px_-14px_rgba(0,0,0,0.22)] dark:shadow-[0_10px_30px_-14px_rgba(0,0,0,0.85)] py-3 sm:py-3.5'
            : 'bg-white/80 dark:bg-[#000000]/80 backdrop-blur-xl border-b border-black/[0.04] dark:border-white/[0.06] shadow-none py-4 sm:py-5'
        }`}
      >
        <div className="max-w-7xl min-w-0 mx-auto flex items-center justify-between gap-3 sm:gap-6 w-full">
          {/* Brand Anchor: VidyaOS Emblem — smooth scroll to top, no hash jump */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center flex-shrink-0 cursor-pointer group"
            aria-label="VidyaOS — back to top"
          >
            <VidyaLogo size="md" showBadge={true} badgeText="v2.5" />
          </button>

          {/* Desktop Navigation Links: Clean Pill Cluster with slide-in underline */}
          <div className="hidden lg:flex items-center gap-1 bg-black/[0.04] dark:bg-white/[0.06] p-1.5 rounded-full border border-black/[0.06] dark:border-white/[0.08] shadow-2xs">
            {navLinks.map(l => (
              <a
                key={l.href}
                href={l.href}
                className="group relative px-3.5 lg:px-4 py-2 rounded-full text-[13px] font-semibold text-[#1D1D1F]/80 dark:text-[#F5F5F7]/80 hover:text-[var(--fb-primary)] hover:bg-white dark:hover:text-[var(--fb-primary)] dark:hover:bg-white/10 hover:shadow-2xs transition-all duration-150 whitespace-nowrap"
              >
                {l.label}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 right-3.5 bottom-1 h-0.5 rounded-full bg-[var(--fb-primary)] origin-left scale-x-0 transition-transform duration-200 ease-out group-hover:scale-x-100"
                />
              </a>
            ))}
          </div>

          {/* Right Action Cluster: Space-Optimized Minimalist Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            {/* Install App - Compact circular icon pill */}
            {!pwaState.isInstalled && (
              <button
                onClick={() => setIsPwaModalOpen(true)}
                className="p-2 sm:p-2.5 rounded-full border border-blue-500/25 bg-blue-500/10 hover:bg-blue-500/20 text-[#005ECF] dark:text-[#5AC8FA] transition cursor-pointer flex-shrink-0 active:scale-95"
                title="Install VidyaOS App"
                aria-label="Install App"
              >
                <DownloadCloud className="w-4 h-4 text-[#0071E3] dark:text-[#5AC8FA]" />
              </button>
            )}

            {/* Theme Toggle: Apple Minimalist Glass Pill */}
            <button
              onClick={toggleTheme}
              className="p-2 sm:p-2.5 rounded-full border border-black/[0.08] dark:border-white/[0.12] bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.06] dark:hover:bg-white/[0.12] text-[#86868B] dark:text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-all cursor-pointer flex-shrink-0 active:scale-95"
              title={`Toggle Theme (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`}
              aria-label="Toggle Theme"
            >
              {resolvedTheme === 'dark'
                ? <Sun className="w-4 h-4 text-[#2997FF]" />
                : <Moon className="w-4 h-4 text-[#0071E3]" />}
            </button>

            {/* Register Center - Sleek subtle link on ultra-wide screens */}
            {onOpenRegister && (
              <button
                onClick={() => onOpenRegister()}
                className="hidden xl:inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold px-3 py-2 rounded-full text-[#005ECF] dark:text-[#5AC8FA] hover:bg-blue-500/10 transition cursor-pointer whitespace-nowrap active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-[#0071E3] dark:text-[#5AC8FA]" />
                <span>Register</span>
              </button>
            )}

            {/* Sign In - Sleek text ghost button */}
            <button
              onClick={onOpenLogin}
              className="text-xs sm:text-[13px] font-semibold px-3.5 sm:px-4 py-2 rounded-full text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition cursor-pointer active:scale-95 whitespace-nowrap"
            >
              Sign In
            </button>

            {/* Console Button - Apple Key Blue Pill */}
            <ConsoleButton
              variant="blue"
              size="sm"
              iconRight={<ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />}
              onClick={onEnterApp}
              className="px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-[13px] whitespace-nowrap font-semibold shadow-xs"
            >
              <span className="hidden sm:inline">Go to Console</span>
              <span className="sm:hidden">Console</span>
            </ConsoleButton>

            {/* Mobile/Tablet Menu Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(prev => !prev)}
              className="lg:hidden p-2 sm:p-2.5 rounded-full border border-black/[0.08] dark:border-white/[0.12] bg-black/[0.03] dark:bg-white/[0.06] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.06] dark:hover:bg-white/[0.12] transition cursor-pointer active:scale-95"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Dropdown Navigation Drawer (animated enter + exit) */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              variants={dropdownIn}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="lg:hidden mt-2 p-2.5 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.1] rounded-2xl shadow-xl space-y-2"
            >
              <div className="flex flex-col gap-0.5">
                {navLinks.map(l => (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] active:bg-black/[0.06] transition flex items-center justify-between"
                  >
                    <span>{l.label}</span>
                    <ArrowRight className="w-3 h-3 text-[#86868B]" />
                  </a>
                ))}
              </div>

              <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2">
                {onOpenRegister && (
                  <button
                    onClick={() => { setMobileMenuOpen(false); onOpenRegister(); }}
                    className="flex-1 py-1.5 text-xs font-semibold rounded-lg bg-blue-500/10 text-[#005ECF] dark:text-[#5AC8FA] border border-blue-500/25 text-center transition cursor-pointer"
                  >
                    Register Center
                  </button>
                )}
                {!pwaState.isInstalled && (
                  <button
                    onClick={() => { setMobileMenuOpen(false); setIsPwaModalOpen(true); }}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium rounded-lg border border-black/[0.08] dark:border-white/[0.12] text-center cursor-pointer"
                  >
                    <DownloadCloud className="w-3.5 h-3.5 text-[#0071E3]" />
                    <span>Install App</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Hero */}
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#F6F3EC] via-[#EEF2FF]/70 to-[#FEF3C7]/45 dark:from-[#121318] dark:via-[#161822] dark:to-[#1C1612]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(79,70,229,0.16),transparent_68%)] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.16),transparent_68%)] blur-3xl"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:px-8 lg:py-20">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              VIDYAOS 2.5 · THE FREE-FOREVER COACHING OS
            </p>
            <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-[#202124] dark:text-[#F5F5F7] sm:text-5xl lg:text-6xl font-funky">
              Run your coaching.{' '}
              <span className="bg-gradient-to-r from-[#1D4ED8] via-[#6D28D9] to-[#EA580C] dark:from-[#60A5FA] dark:via-[#A78BFA] dark:to-[#FBBF24] bg-clip-text text-transparent">
                Not your chaos.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#4B5563] dark:text-[#C4C7CE] sm:text-lg">
              Attendance, fees, parents &amp; staff — tamed in one beautiful console. Built for tuition centers, schools and{' '}
              <strong className="text-[#1D1D1F] dark:text-white font-semibold">SSC · Banking · Railways · UPSC</strong> coaching.
              Free forever. No card. No drama.
            </p>

            <div id="audience-paths" className="mt-7 grid gap-3 sm:grid-cols-2">
              <a href="/for-institutes" className="group rounded-xl border border-blue-500/20 bg-gradient-to-br from-white to-blue-50/70 p-4 transition hover:border-blue-500/50 hover:shadow-md dark:border-blue-400/20 dark:from-[#222326] dark:to-blue-950/25">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">For institutes</span>
                <span className="mt-2 flex items-center justify-between gap-3 text-base font-bold text-[#202124] dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">
                  Manage your coaching
                  <ArrowRight className="h-4 w-4 text-blue-600 dark:text-blue-400 transition-transform group-hover:translate-x-1" />
                </span>
                <span className="mt-1 block text-sm leading-5 text-[#5F6368] dark:text-[#B8B8BD]">Batches, attendance, fees and exam papers.</span>
              </a>
              <a href="/for-learners" className="group rounded-xl border border-emerald-500/20 bg-gradient-to-br from-white to-emerald-50/70 p-4 transition hover:border-emerald-500/50 hover:shadow-md dark:border-emerald-400/20 dark:from-[#222326] dark:to-emerald-950/25">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">For learners</span>
                <span className="mt-2 flex items-center justify-between gap-3 text-base font-bold text-[#202124] dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                  Stay on top of class
                  <ArrowRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:translate-x-1" />
                </span>
                <span className="mt-1 block text-sm leading-5 text-[#5F6368] dark:text-[#B8B8BD]">Schedules, homework, institute tests and results.</span>
              </a>
            </div>
            <a href="/exam-paper-studio" className="mt-5 inline-flex items-center gap-2 text-sm font-bold bg-gradient-to-r from-violet-600 to-amber-600 dark:from-violet-400 dark:to-amber-400 bg-clip-text text-transparent hover:underline">
              Explore Exam Paper Studio <ArrowRight className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </a>
          </div>

          <figure className="m-0 overflow-hidden rounded-xl bg-[#E9E6DF]">
            <img
              src={getVisualAsset('teacher-lecture')}
              alt="A teacher leading a classroom lesson"
              className="aspect-[4/3] w-full object-cover"
            />
            <figcaption className="border-t border-black/10 bg-white px-4 py-3 text-sm font-medium text-[#3C4043] dark:border-white/10 dark:bg-[#222326] dark:text-[#E8EAED]">
              Tools for the people behind every coaching classroom
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Exam Paper Studio spotlight */}
      <section id="exam-paper-studio" className="scroll-mt-24 py-12 sm:py-16 bg-white dark:bg-[#1C1C1E] border-y border-black/[0.08] dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 grid lg:grid-cols-[0.85fr_1.15fr] gap-8 lg:gap-12 items-center">
          <Reveal className="space-y-4">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              Test Studio · For in-house and competitive exams
            </p>
            <h2 className={`${heading} font-funky`}>
              Build a paper around{' '}
              <span className="bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 dark:from-violet-400 dark:via-fuchsia-400 dark:to-amber-300 bg-clip-text text-transparent">
                your institute’s format.
              </span>
            </h2>
            <p className={`text-[13px] sm:text-sm ${muted} leading-relaxed`}>
              Start with an AI-analyzed reference paper, review its sections and marks, then prepare a branded paper for offline use. Keep the final format and questions under staff control.
            </p>
            <button
              type="button"
              onClick={onOpenPaperStudio}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:opacity-95 transition-opacity cursor-pointer"
            >
              Open Test Studio <ArrowRight className="w-4 h-4" />
            </button>
            <a href="/exam-paper-studio" className="ml-3 inline-flex items-center gap-1 text-sm font-semibold text-violet-600 dark:text-violet-400 hover:underline">
              See the full workflow <ArrowRight className="h-4 w-4" />
            </a>
          </Reveal>

          <RevealGroup className="grid sm:grid-cols-3 gap-3">
            {[
              {
                icon: Sparkles,
                tint: 'bg-violet-500/12 text-violet-600 dark:text-violet-300',
                titleColor: 'text-violet-700 dark:text-violet-300',
                title: 'Analyze a reference',
                text: 'Draft a reusable blueprint from an institute or exam paper, then review it before use.'
              },
              {
                icon: BookOpen,
                tint: 'bg-sky-500/12 text-sky-600 dark:text-sky-300',
                titleColor: 'text-sky-700 dark:text-sky-300',
                title: 'Prepare bilingual papers',
                text: 'Build Hindi and English question content within the approved paper structure.'
              },
              {
                icon: DownloadCloud,
                tint: 'bg-amber-500/12 text-amber-600 dark:text-amber-300',
                titleColor: 'text-amber-700 dark:text-amber-300',
                title: 'Revise and export',
                text: 'Give targeted question feedback, review the proposed edits, and export PDF or Word.'
              }
            ].map(item => {
              const Icon = item.icon;
              return (
                <motion.article key={item.title} variants={fadeUp} className={`${card} rounded-2xl p-4 sm:p-5 space-y-3`}>
                  <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${item.tint}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <h3 className={`text-sm font-bold ${item.titleColor}`}>{item.title}</h3>
                  <p className={`text-xs ${muted} leading-relaxed`}>{item.text}</p>
                </motion.article>
              );
            })}
          </RevealGroup>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-24 py-12 sm:py-20 max-w-7xl mx-auto px-4 lg:px-8 space-y-10 sm:space-y-12">
        <Reveal className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="inline-flex items-center rounded-full bg-blue-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
            Engineered for Indian Realities
          </h2>
          <p className={`${heading} font-funky`}>
            Everything You Need to{' '}
            <span className="bg-gradient-to-r from-[#0284C7] via-[#4F46E5] to-[#059669] dark:from-[#38BDF8] dark:via-[#818CF8] dark:to-[#34D399] bg-clip-text text-transparent">
              Run Your Institute
            </span>
          </p>
          <p className={`text-[13px] sm:text-sm ${muted}`}>
            Built for how Indian coaching actually runs — cash/UPI reconciliations, multi-branch batches, instant parent communication.
          </p>
        </Reveal>

        <RevealGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {features.map(f => {
            const Icon = f.icon;
            return (
              <motion.article
                key={f.title}
                variants={fadeUp}
                whileHover={{ y: -4, transition: tFast }}
                whileTap={{ y: -1, scale: 0.99, transition: { duration: 0.1 } }}
                className={`group relative overflow-hidden p-5 sm:p-6 rounded-2xl space-y-3 cursor-default transition-[border-color] duration-200 hover:border-[var(--fb-primary-border)] dark:hover:border-[var(--fb-primary-border)] ${card}`}
              >
                {/* Gradient sheen that fades in on hover */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[linear-gradient(135deg,var(--fb-primary-subtle),transparent_45%,var(--fb-accent-subtle))]"
                />
                <div className={`relative w-10 h-10 rounded-xl flex items-center justify-center ${f.tint} transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:-rotate-6`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="relative text-base font-bold font-google-sans">{f.title}</h3>
                <p className={`relative text-[13px] sm:text-xs ${muted} leading-relaxed`}>{f.text}</p>
                <ul className={`relative pt-2 border-t border-black/[0.06] dark:border-white/[0.08] space-y-1.5 text-[13px] sm:text-xs ${muted}`}>
                  {f.points.map(p => (
                    <li key={p} className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#188038] shrink-0" /> {p}</li>
                  ))}
                </ul>
              </motion.article>
            );
          })}
        </RevealGroup>
      </section>

      {/* How it works — onboarding infographic */}
      <section id="how-it-works" className="scroll-mt-24 py-12 sm:py-16 bg-white dark:bg-[#1C1C1E] border-y border-black/[0.08] dark:border-white/[0.08] transition-colors">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 space-y-8 sm:space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="inline-flex items-center rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              From admission to receipt
            </h2>
            <p className={`${heading} font-funky`}>
              How a Day on{' '}
              <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 dark:from-emerald-400 dark:via-teal-300 dark:to-sky-400 bg-clip-text text-transparent">
                VidyaOS Flows
              </span>
            </p>
            <p className={`text-[13px] sm:text-sm ${muted}`}>
              Five connected steps replace paper registers, spreadsheets and chasing fee calls — inside one tenant-isolated workspace.
            </p>
          </Reveal>
          <Reveal variant="fade" delay={0.05}>
            <HowItWorksInfographic />
          </Reveal>
        </div>
      </section>

      {/* Role demo */}
      <section id="console-demo" className={`scroll-mt-24 py-12 sm:py-16 bg-white dark:bg-[#1C1C1E] border-y border-black/[0.08] dark:border-white/[0.08] transition-colors`}>
        <div id="interactive-demo" className="scroll-mt-24 max-w-6xl mx-auto px-4 lg:px-8 space-y-6 sm:space-y-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="inline-flex items-center rounded-full bg-amber-500/12 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Role-Based Console Experience
            </h2>
            <p className={`${heading} font-funky`}>
              See the work{' '}
              <span className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 dark:from-amber-300 dark:via-orange-400 dark:to-rose-400 bg-clip-text text-transparent">
                by role
              </span>
            </p>
            <p className={`text-[13px] sm:text-sm ${muted}`}>
              Preview how institute staff, teachers, parents and learners use their workspaces.
            </p>
            <p className="rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-100">
              Illustrative preview: names, attendance, fee amounts, scores and dashboard metrics shown here are sample data, not live institute records.
            </p>
          </Reveal>

          {/* Role switcher with sliding indigo pill */}
          <Reveal variant="fade" className={`flex flex-nowrap sm:flex-wrap items-center sm:justify-center gap-1.5 p-1 bg-black/[0.04] dark:bg-white/[0.06] rounded-xl ${border} w-full sm:w-fit mx-auto overflow-x-auto`}>
            {roleTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activePreviewTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActivePreviewTab(tab.id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`relative flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-white shadow-xs'
                      : `${muted} hover:text-[#1D1D1F] dark:hover:text-white`
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="roleTabPill"
                      transition={tSpring}
                      className="absolute inset-0 rounded-lg bg-[var(--fb-primary)] shadow-[0_2px_12px_rgba(79,70,229,0.4)]"
                    />
                  )}
                  <Icon className={`relative z-10 w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[var(--fb-primary)]'}`} />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </Reveal>

          <Reveal variant="scale" delay={0.05} className={`bg-[#F5F5F7] dark:bg-[#000000] rounded-2xl ${border} overflow-hidden shadow-lg ring-1 ring-black/5 dark:ring-white/5`}>
            <div className={`bg-white dark:bg-[#1C1C1E] px-3 sm:px-4 py-3 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-3 text-xs`}>
              <div className="flex items-center space-x-2 flex-shrink-0">
                <div className="w-3 h-3 rounded-full bg-[#FF5F56]"></div>
                <div className="w-3 h-3 rounded-full bg-[#FFBD2E]"></div>
                <div className="w-3 h-3 rounded-full bg-[#27C93F]"></div>
                <div className="h-4 w-px bg-black/[0.08] dark:border-white/[0.08] mx-1"></div>
                <span className="font-google-sans font-bold hidden sm:inline">VidyaOS Console</span>
              </div>

              <div className={`flex-1 max-w-md mx-2 hidden sm:flex items-center space-x-2 px-3 py-1 rounded-md bg-black/[0.03] dark:bg-white/[0.06] ${muted} text-[11px] font-mono ${border}`}>
                <ShieldCheck className="w-3 h-3 text-[#188038] flex-shrink-0" />
                <span className="truncate" title="Live preview session — one-click launch from this demo">
                  https://console.vidyaos.in/apex-academy/{activePreviewTab.toLowerCase().replace('_', '-')}
                </span>
                <LiveLatencyChip />
              </div>

              <button
                onClick={() => loginRequiredForPreview ? onOpenLogin() : onSelectRole(activePreviewTab)}
                disabled={platformOwnerAccessRequired}
                title={platformOwnerAccessRequired ? 'Sign in with a platform-owner account to open this workspace.' : undefined}
                aria-label={
                  platformOwnerAccessRequired
                    ? 'Platform-owner access required to launch this session'
                    : loginRequiredForPreview
                      ? 'Sign in to open this workspace'
                      : 'Launch live session'
                }
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--fb-primary-subtle)] text-[var(--fb-primary)] border border-[var(--fb-primary-border)] hover:bg-[var(--fb-primary)] hover:text-white transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[var(--fb-primary-subtle)] disabled:hover:text-[var(--fb-primary)] flex-shrink-0 ml-auto sm:ml-0 active:scale-95"
              >
                <span className="hidden sm:inline">{platformOwnerAccessRequired ? 'Owner Access Required' : loginRequiredForPreview ? 'Sign In to Open' : 'Launch Live Session'}</span>
                <span className="sm:hidden">{platformOwnerAccessRequired ? 'Owner only' : loginRequiredForPreview ? 'Sign In' : 'Launch'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <div className="p-3 sm:p-6">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activePreviewTab}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: easings.outQuart }}
                  className="space-y-4 sm:space-y-6"
                >
                  {activePreviewTab === 'CENTER_ADMIN' && (
                    <div className="space-y-4">
                      <div className={`${card} border-l-4 border-l-[var(--fb-primary)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusChip label="DAILY PRIORITY" variant="warning" size="xs" />
                            <span className={`text-xs ${muted}`}>Apex Science Academy · Session 2026–27</span>
                          </div>
                          <h4 className="font-google-sans font-bold text-sm sm:text-base mt-1">
                            Aaj Ka Kaam · 1-Tap Attendance & Overdue WhatsApp UPI
                          </h4>
                        </div>
                        <span className="text-xs font-mono font-semibold text-[#188038] break-all">Counter UPI: apex@okaxis</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className={`${card} hover-lift p-4 rounded-xl`}>
                          <span className={`${muted} font-semibold uppercase tracking-wider text-[10px]`}>Enrolled Students</span>
                          <div className="text-2xl font-bold font-google-sans mt-1">214</div>
                          <span className="text-[11px] text-[var(--fb-primary)]">Across 8 active batches</span>
                        </div>
                        <div className={`${card} hover-lift p-4 rounded-xl`}>
                          <span className={`${muted} font-semibold uppercase tracking-wider text-[10px]`}>Today's Attendance</span>
                          <div className="text-2xl font-bold font-google-sans text-[#188038] dark:text-[#30D158] mt-1">94.8%</div>
                          <span className="text-[11px] text-[#188038] dark:text-[#30D158]">↑ 3.2% this month</span>
                        </div>
                        <div className={`${card} hover-lift p-4 rounded-xl`}>
                          <span className={`${muted} font-semibold uppercase tracking-wider text-[10px]`}>Pending Fees Due</span>
                          <div className="text-2xl font-bold font-google-sans text-[var(--fb-primary)] mt-1">₹42,500</div>
                          <span className={`text-[11px] ${muted}`}>14 collections pending</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'PARENT' && (
                    <div className="space-y-4">
                      <div className={`${card} p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-xs ${muted}`}>Logged in Parent:</span>
                            <strong className="text-xs">Rajesh Sharma</strong>
                            <StatusChip label="OTP VERIFIED" variant="success" size="xs" />
                          </div>
                          <div className="text-sm font-bold font-google-sans mt-1">
                            Rahul Sharma (Class 10 CBSE) · Next Class: Today, 5:00 PM
                          </div>
                        </div>
                        <PayFeeButton />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          { l: 'Attendance', v: '92%', c: 'text-[#188038] dark:text-[#30D158]', s: 'Present Today' },
                          { l: 'Fees Due', v: '₹2,500', c: 'text-[var(--fb-primary)]', s: 'Due 10 Oct' },
                          { l: 'Latest Score', v: '44 / 50', c: 'text-[var(--fb-primary)]', s: 'Rank #2' },
                          { l: 'Homework', v: 'Checked', c: '', s: '0 Overdue' },
                        ].map(m => (
                          <div key={m.l} className={`${card} p-3 rounded-xl text-center`}>
                            <span className={`text-[10px] ${muted} uppercase font-bold`}>{m.l}</span>
                            <div className={`text-xl font-bold mt-0.5 ${m.c}`}>{m.v}</div>
                            <span className={`text-[10px] ${muted}`}>{m.s}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'TEACHER' && (
                    <AttendanceDesk />
                  )}

                  {activePreviewTab === 'STUDENT' && (
                    <StudentTestCard />
                  )}

                  {activePreviewTab === 'PLATFORM_OWNER' && (
                    <div className={`${card} p-4 rounded-xl space-y-3`}>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold">Multi-Tenant Platform Control</span>
                          <p className={`text-[11px] ${muted}`}>450+ Active Coaching Centers across India</p>
                        </div>
                        <StatusChip label="HEALTHY" variant="success" size="xs" />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        {[
                          { l: 'Monthly MRR', v: '₹18,40,000', c: 'text-[#188038] dark:text-[#30D158]' },
                          { l: 'Active Quotas', v: '28,400 Students', c: '' },
                          { l: 'Database Leaks', v: '0 Incidents', c: 'text-[#188038] dark:text-[#30D158]' },
                        ].map(m => (
                          <div key={m.l} className="p-2.5 bg-[#F5F5F7] dark:bg-[#000000] rounded-lg text-center border border-black/[0.04] dark:border-white/[0.06]">
                            <span className={`text-[10px] ${muted}`}>{m.l}</span>
                            <div className={`text-lg font-bold ${m.c}`}>{m.v}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Fee planning calculator */}
      <section id="fee-calculator" className="scroll-mt-24 py-12 sm:py-20 bg-white dark:bg-[#1C1C1E] border-y border-black/[0.08] dark:border-white/[0.08] transition-colors">
        <div id="roi-calculator" className="scroll-mt-24 max-w-5xl mx-auto px-4 lg:px-8 space-y-8 sm:space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className={sectionTitle}>Fee planning calculator</h2>
            <p className={`${heading} font-funky`}>Estimate monthly fee volume</p>
            <p className={`text-[13px] sm:text-sm ${muted}`}>
              Adjust the student count and average monthly fee to see the total billed amount represented by those inputs.
            </p>
          </Reveal>

          <Reveal className={`grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-[#F5F5F7] dark:bg-[#000000] p-4 sm:p-8 rounded-2xl ${border}`}>
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="flex justify-between items-center text-xs font-semibold mb-2">
                  <label htmlFor="students">Enrolled Students:</label>
                  <span className="text-[var(--fb-primary)] font-bold text-sm font-mono">{studentCount} Students</span>
                </div>
                <div className="py-2">
                  <input id="students" type="range" min="20" max="1000" step="10" value={studentCount}
                    onChange={e => setStudentCount(Number(e.target.value))}
                    aria-label="Enrolled students"
                    className="vidya-range touch-pan-y" />
                </div>
                <div className="flex justify-between text-[10px] text-[#86868B] mt-1 font-mono">
                  <span>20</span><span>500</span><span>1,000</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center text-xs font-semibold mb-2">
                  <label htmlFor="fee">Average Monthly Fee per Student:</label>
                  <span className="text-[var(--fb-accent)] font-bold text-sm font-mono">₹{monthlyFee.toLocaleString('en-IN')}</span>
                </div>
                <div className="py-2">
                  <input id="fee" type="range" min="500" max="10000" step="250" value={monthlyFee}
                    onChange={e => setMonthlyFee(Number(e.target.value))}
                    aria-label="Average monthly fee per student"
                    className="vidya-range accent-range touch-pan-y" />
                </div>
                <div className="flex justify-between text-[10px] text-[#86868B] mt-1 font-mono">
                  <span>₹500</span><span>₹5,000</span><span>₹10,000</span>
                </div>
              </div>

              <div className={`p-3.5 rounded-lg ${card} text-[13px] sm:text-xs ${muted} flex items-start gap-2.5`}>
                <TrendingUp className="w-4 h-4 text-[var(--fb-primary)] shrink-0 mt-0.5" />
                <span>
                  This is a simple planning calculation. It does not estimate collections, recovered fees or savings.
                </span>
              </div>
            </div>

            <div className={`lg:col-span-5 ${card} p-5 sm:p-6 rounded-xl space-y-4 text-center hover-lift hover:border-[var(--fb-primary-border)] dark:hover:border-[var(--fb-primary-border)]`}>
              <div>
                <span className={`text-[10px] ${muted} font-semibold uppercase tracking-wider`}>Monthly fee volume at these inputs</span>
                <div className="text-2xl font-bold font-google-sans mt-1 break-words">₹<AnimatedNumber value={monthlyFeeVolume} format={fmtINR} /></div>
                <span className={`text-[10px] ${muted}`}>{studentCount} students × ₹{monthlyFee.toLocaleString('en-IN')} average monthly fee</span>
              </div>

              <p className={`text-[11px] ${muted}`}>Actual amounts billed and received depend on your institute’s fees, discounts, arrears and payment timing.</p>
              <a href="#pricing-tiers" className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--fb-primary)] hover:underline">
                View plans and pricing <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Pricing — Coaching Center Plans + Cloud Add-ons */}
      <section id="pricing-tiers" className="scroll-mt-24 py-12 sm:py-20 max-w-6xl mx-auto px-4 lg:px-8 space-y-10 sm:space-y-12">
        <Reveal className="max-w-2xl mx-auto">
          <div id="pricing" className="scroll-mt-24 text-center space-y-2">
            <h2 className={sectionTitle}>Simple, transparent coaching pricing</h2>
            <p className={`${heading} font-funky`}>Plans built for Indian tuition &amp; coaching centers</p>
            <p className={`text-[13px] sm:text-sm ${muted}`}>
              Optional paid plans start at ₹499/month with a 14-day trial. Metered cloud add-ons are separate.
            </p>
          </div>
        </Reveal>

        <div className="max-w-5xl mx-auto rounded-2xl border border-[var(--fb-primary-border)] bg-[var(--fb-primary-subtle)] px-4 py-3 sm:px-5 sm:py-4 text-[13px] sm:text-sm">
          <strong className="text-[var(--fb-primary)]">Free core ERP:</strong>{' '}
          <span className={muted}>free forever for up to 150 students and 2 branches. Paid bundles below are optional and are not required to use the free core.</span>
        </div>

        <RevealGroup className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto items-stretch">
          {pricingPlans.map(plan => (
            <motion.div
              key={plan.id}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              transition={tFast}
              className={`relative overflow-hidden rounded-3xl p-6 sm:p-7 flex flex-col justify-between ${
                plan.featured
                  ? 'gradient-brand text-white shadow-[0_24px_60px_-20px_rgba(79,70,229,0.55)]'
                  : `${card} border border-black/[0.08] dark:border-white/[0.1]`
              }`}
            >
              {plan.badge && (
                <Sticker emoji="🔥" tilt={-4} className="absolute -top-2.5 right-4 z-10 bg-white text-[#4F46E5] border-[#C7D2FE]">
                  {plan.badge}
                </Sticker>
              )}
              <div className="space-y-4">
                <div>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-funky font-bold uppercase tracking-wider ${
                      plan.featured
                        ? 'bg-white/15 text-white border border-white/20'
                        : 'bg-[var(--fb-primary-subtle)] text-[var(--fb-primary)] border border-[var(--fb-primary-border)]'
                    }`}
                  >
                    {plan.segment}
                  </span>
                  <h3 className="text-xl font-funky font-extrabold mt-2.5">{plan.name}</h3>
                </div>

                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-funky font-extrabold tracking-tight">{plan.priceMonthly}</span>
                    <span className={`text-xs font-semibold ${plan.featured ? 'text-white/75' : muted}`}>/month</span>
                  </div>
                  <div className={`text-xs font-semibold mt-0.5 ${plan.featured ? 'text-amber-200' : 'text-[var(--fb-primary)]'}`}>
                    {plan.priceAnnual} (annual billing)
                  </div>
                  <p className={`text-xs leading-relaxed mt-2 ${plan.featured ? 'text-white/85' : muted}`}>{plan.blurb}</p>
                </div>

                <ul className="space-y-2 pt-2 border-t border-current/10">
                  {plan.items.map(item => (
                    <li key={item} className={`flex items-center gap-2 text-xs font-medium ${plan.featured ? 'text-white/95' : ''}`}>
                      <Check className={`w-3.5 h-3.5 shrink-0 ${plan.featured ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onOpenRegister?.(plan.id)}
                className={`mt-6 w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-sm font-bold cursor-pointer transition-all active:scale-[0.98] ${
                  plan.featured
                    ? 'bg-white text-[#4F46E5] hover:shadow-[0_12px_30px_rgba(0,0,0,0.25)]'
                    : 'bg-[var(--fb-primary)] text-white hover:bg-[var(--fb-primary-hover)]'
                }`}
              >
                <span>{plan.cta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </RevealGroup>

        {/* Cloud Store — the meters */}
        <Reveal className="text-center space-y-2 pt-2">
          <p className={sectionTitle}>The Cloud Store</p>
          <h3 className="text-2xl sm:text-3xl font-funky font-extrabold tracking-tight">
            Meters you switch on <span className="text-gradient-brand">only when you need them</span>
          </h3>
          <p className={`text-[13px] sm:text-sm ${muted} max-w-xl mx-auto`}>
            Prices straight from our live store — pay for exactly the cloud you use. Buy one meter, or all seven via Cloud Pro at a bundle discount.
          </p>
        </Reveal>

        <RevealGroup className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 max-w-5xl mx-auto">
          {CLOUD_SKUS.map(sku => {
            const Icon = skuIcons[sku.id];
            const t = skuTints[sku.id];
            const isPro = sku.id === 'pro';
            return (
              <motion.div
                key={sku.id}
                variants={fadeUp}
                whileHover={{ y: -3, transition: tFast }}
                className={`group relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col gap-3 cursor-default ${card} hover:border-[var(--fb-primary-border)] transition-[border-color] duration-200`}
              >
                {isPro && (
                  <>
                    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 gradient-brand" />
                    <span className="absolute -top-2.5 right-3 rotate-3 rounded-full bg-[#EA580C] text-white text-[9px] font-funky font-extrabold uppercase tracking-wider px-2 py-0.5 shadow-md">
                      Best deal
                    </span>
                  </>
                )}
                <div className="flex items-start justify-between gap-2">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base ${t.tint} group-hover:-rotate-6 group-hover:scale-110 transition-transform duration-200`}>
                    <span aria-hidden="true">{t.emoji}</span>
                  </div>
                  <Icon className="w-4 h-4 text-[#86868B] group-hover:text-[var(--fb-primary)] transition-colors duration-150" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-funky font-extrabold">{sku.name}</h4>
                  <p className={`text-[11px] leading-snug ${muted}`}>{sku.tagline}</p>
                </div>
                <div className="mt-auto flex items-baseline justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                  <span className="text-lg font-bold font-google-sans">₹{sku.priceMonthly}</span>
                  <span className={`text-[10px] font-semibold uppercase tracking-wider ${muted}`}>per month</span>
                </div>
              </motion.div>
            );
          })}
        </RevealGroup>

        {/* Fair-use trust strip */}
        <Reveal>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[#86868B]">
            {['14-day free trial', 'Save up to 33% on annual plans', '₹0 gateway cut on Desk UPI', 'Switch add-ons on/off anytime'].map(t => (
              <span key={t} className="px-3 py-1 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] shadow-2xs transition-colors duration-150 hover:text-[var(--fb-primary)] hover:border-[var(--fb-primary-border)] cursor-default">{t}</span>
            ))}
          </div>
        </Reveal>
      </section>

      {/* FAQ */}
      <section id="faqs" className="scroll-mt-24 py-12 sm:py-16 max-w-4xl mx-auto px-4 lg:px-8 space-y-8">
        <Reveal className="text-center space-y-2">
          <h2 className={sectionTitle}>Frequently Asked Questions</h2>
          <p className="text-2xl sm:text-3xl font-funky font-extrabold tracking-tight">Answers for Coaching Center Owners</p>
        </Reveal>

        <RevealGroup className="space-y-2.5">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <motion.div key={idx} variants={fadeUp} className={`${card} rounded-xl overflow-hidden transition-shadow duration-200 hover:shadow-[0_8px_28px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_8px_28px_rgba(0,0,0,0.5)]`}>
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className={`w-full min-h-[48px] p-4 text-left flex items-center justify-between gap-2 text-[13px] sm:text-xs font-bold cursor-pointer transition-colors duration-150 ${
                    isOpen ? 'text-[var(--fb-primary)]' : 'hover:text-[var(--fb-primary)]'
                  }`}
                >
                  <span>{faq.q}</span>
                  <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={tFast}
                    className={`shrink-0 ${isOpen ? 'text-[var(--fb-primary)]' : 'text-[#86868B]'}`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.26, ease: easings.outQuart }}
                      className="overflow-hidden"
                    >
                      <div className={`px-4 pb-4 pt-3 text-[13px] sm:text-xs ${muted} leading-relaxed border-t border-black/[0.08] dark:border-white/[0.08]`}>
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </RevealGroup>
      </section>

      <section className="bg-[#202124] py-12 text-white sm:py-16">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-white/70">For coaching teams</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">See how VidyaOS fits your institute.</h2>
            <p className="mt-3 text-sm leading-6 text-white/75">
              Explore institute operations, the learner portal and the exam-paper workflow.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <a href="/for-institutes" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-[#202124] hover:bg-white/90">
              For institutes <ArrowRight className="h-4 w-4" />
            </a>
            <a href="/exam-paper-studio" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/30 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
              Exam Paper Studio <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={`bg-white dark:bg-[#1C1C1E] border-t border-black/[0.08] dark:border-white/[0.08] py-8 px-4 lg:px-8 text-xs ${muted}`}>
        <Reveal variant="fade" className="max-w-7xl mx-auto flex flex-col md:flex-row items-center text-center md:text-left justify-between gap-4">
          <VidyaLogo size="sm" badgeText="ENTERPRISE" subtitle="Operating System for Coaching & Education Centers" />
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button onClick={() => onSelectRole('CENTER_ADMIN')} className="hover:text-[var(--fb-accent)] transition-colors duration-150 cursor-pointer py-1">Center Admin</button>
            <button onClick={() => onSelectRole('PARENT')} className="hover:text-[var(--fb-accent)] transition-colors duration-150 cursor-pointer py-1">Parent Portal</button>
            <button onClick={() => onSelectRole('TEACHER')} className="hover:text-[var(--fb-accent)] transition-colors duration-150 cursor-pointer py-1">Teacher Desk</button>
            <button onClick={() => onSelectRole('STUDENT')} className="hover:text-[var(--fb-accent)] transition-colors duration-150 cursor-pointer py-1">Student Workspace</button>
            {onOpenArchitecture && (
              <button
                onClick={onOpenArchitecture}
                className="inline-flex items-center gap-1.5 hover:text-[var(--fb-accent)] transition-colors duration-150 cursor-pointer py-1"
              >
                <Network className="w-3.5 h-3.5" />
                <span>View Architecture</span>
              </button>
            )}
          </div>
          <div>© 2026 VidyaOS Technologies India Pvt Ltd. All rights reserved.</div>
        </Reveal>
      </footer>

      <PwaInstallModal isOpen={isPwaModalOpen} onClose={() => setIsPwaModalOpen(false)} pwaState={pwaState} />
    </div>
  );
};
