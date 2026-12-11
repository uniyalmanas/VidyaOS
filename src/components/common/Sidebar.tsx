import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  CalendarCheck,
  CreditCard,
  Clock,
  Award,
  FileText,
  Sparkles,
  FolderOpen,
  ListChecks,
  UserCheck,
  HeartHandshake,
  MessageSquare,
  Megaphone,
  BarChart3,
  FileSpreadsheet,
  Settings,
  ShieldCheck,
  PanelLeft,
  X,
  History,
  PhoneIncoming,
  CalendarDays,
  Wallet,
  PieChart,
  CalendarClock,
  Contact
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { staggerContainerFast, fadeUp, fadeIn, tSpring } from '../../lib/motion';

export interface NavGroup {
  title: string;
  items: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor?: string;
    iconBg?: string;
    tabBg?: string;
    badge?: string | number;
    badgeColor?: string;
  }[];
}

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tabId: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
}

const DEFAULT_WIDTH = 248;
const MIN_WIDTH = 208;
const MAX_WIDTH = 320;
const COLLAPSED_WIDTH = 64;

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onToggle,
  isCollapsed,
  onToggleCollapsed
}) => {
  const { students, batches, invoices, announcements, teachers, inquiries, leaveRequests, allUsers } = useApp();
  const { currentUser } = useAuth();

  const parentCount = allUsers.filter(u => u.role === 'PARENT').length;
  const peopleCount = students.length + teachers.length + (parentCount || students.filter(s => s.guardian?.fatherName).length);

  // Real-time custom resizable sidebar width state (persisted in localStorage)
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('vidyaos_sidebar_custom_width');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= MIN_WIDTH) {
          return parsed === 220 || parsed === 256 ? DEFAULT_WIDTH : Math.min(parsed, MAX_WIDTH);
        }
      }
    }
    return DEFAULT_WIDTH;
  });

  const [isResizing, setIsResizing] = useState<boolean>(false);

  // Save to localStorage when drag finishes
  useEffect(() => {
    if (!isResizing && typeof window !== 'undefined') {
      localStorage.setItem('vidyaos_sidebar_custom_width', sidebarWidth.toString());
    }
  }, [sidebarWidth, isResizing]);

  // Mouse drag handler for real-time resizing
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const maxAllowed = Math.min(MAX_WIDTH, window.innerWidth * 0.45);
      const newWidth = Math.min(Math.max(startWidth + delta, MIN_WIDTH), maxAllowed);
      setSidebarWidth(newWidth);
    };

    const onMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  // Touch drag handler for tablet / touchscreen support
  const handleTouchStart = (e: React.TouchEvent) => {
    setIsResizing(true);
    const startX = e.touches[0].clientX;
    const startWidth = sidebarWidth;

    const onTouchMove = (moveEvent: TouchEvent) => {
      const delta = moveEvent.touches[0].clientX - startX;
      const maxAllowed = Math.min(MAX_WIDTH, window.innerWidth * 0.45);
      const newWidth = Math.min(Math.max(startWidth + delta, MIN_WIDTH), maxAllowed);
      setSidebarWidth(newWidth);
    };

    const onTouchEnd = () => {
      setIsResizing(false);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };

    window.addEventListener('touchmove', onTouchMove);
    window.addEventListener('touchend', onTouchEnd);
  };

  // Double-click to reset width back to default
  const handleDoubleClick = () => {
    setSidebarWidth(DEFAULT_WIDTH);
  };

  const pendingInvoicesCount = invoices.filter(
    i => i.status === 'pending' || i.status === 'partially_paid' || i.status === 'overdue'
  ).length;

  const freshLeadsCount = inquiries.filter(i => i.status === 'new').length;

  // F3 — how many absence asks are waiting at the desk.
  const pendingLeaveCount = leaveRequests.filter(r => r.status === 'pending').length;

  const navGroups: NavGroup[] = [
    {
      title: 'CORE OPERATIONS',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, iconColor: 'text-indigo-600 dark:text-indigo-300', iconBg: 'bg-indigo-500/15', tabBg: 'bg-indigo-50/75 border-indigo-200/60 hover:bg-indigo-100/80 dark:bg-indigo-950/25 dark:border-indigo-800/35 dark:hover:bg-indigo-950/45' },
        { id: 'students', label: 'Students', icon: Users, iconColor: 'text-sky-600 dark:text-sky-300', iconBg: 'bg-sky-500/15', tabBg: 'bg-sky-50/75 border-sky-200/60 hover:bg-sky-100/80 dark:bg-sky-950/25 dark:border-sky-800/35 dark:hover:bg-sky-950/45', badge: students.length },
        { id: 'batches', label: 'Batches', icon: BookOpen, iconColor: 'text-violet-600 dark:text-violet-300', iconBg: 'bg-violet-500/15', tabBg: 'bg-violet-50/75 border-violet-200/60 hover:bg-violet-100/80 dark:bg-violet-950/25 dark:border-violet-800/35 dark:hover:bg-violet-950/45', badge: batches.length },
        { id: 'rollover', label: 'New Academic Year', icon: CalendarDays, iconColor: 'text-teal-600 dark:text-teal-300', iconBg: 'bg-teal-500/15', tabBg: 'bg-teal-50/75 border-teal-200/60 hover:bg-teal-100/80 dark:bg-teal-950/25 dark:border-teal-800/35 dark:hover:bg-teal-950/45' },
        { id: 'attendance', label: 'Attendance', icon: CalendarCheck, iconColor: 'text-emerald-600 dark:text-emerald-300', iconBg: 'bg-emerald-500/15', tabBg: 'bg-emerald-50/75 border-emerald-200/60 hover:bg-emerald-100/80 dark:bg-emerald-950/25 dark:border-emerald-800/35 dark:hover:bg-emerald-950/45' },
        {
          id: 'fees',
          label: 'Fees & Invoicing',
          icon: CreditCard,
          iconColor: 'text-rose-600 dark:text-rose-300',
          iconBg: 'bg-rose-500/15',
          tabBg: 'bg-rose-50/75 border-rose-200/60 hover:bg-rose-100/80 dark:bg-rose-950/25 dark:border-rose-800/35 dark:hover:bg-rose-950/45',
          badge: pendingInvoicesCount > 0 ? `${pendingInvoicesCount} due` : undefined,
          badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 font-bold'
        }
      ]
    },
    {
      title: 'ACADEMICS',
      items: [
        { id: 'timetable', label: 'Timetable', icon: Clock, iconColor: 'text-cyan-600 dark:text-cyan-300', iconBg: 'bg-cyan-500/15', tabBg: 'bg-cyan-50/75 border-cyan-200/60 hover:bg-cyan-100/80 dark:bg-cyan-950/25 dark:border-cyan-800/35 dark:hover:bg-cyan-950/45' },
        { id: 'exams', label: 'Exams & Marks', icon: Award, iconColor: 'text-fuchsia-600 dark:text-fuchsia-300', iconBg: 'bg-fuchsia-500/15', tabBg: 'bg-fuchsia-50/75 border-fuchsia-200/60 hover:bg-fuchsia-100/80 dark:bg-fuchsia-950/25 dark:border-fuchsia-800/35 dark:hover:bg-fuchsia-950/45' },
        { id: 'teststudio', label: 'Test Studio', icon: Sparkles, iconColor: 'text-orange-600 dark:text-orange-300', iconBg: 'bg-orange-500/15', tabBg: 'bg-orange-50/75 border-orange-200/60 hover:bg-orange-100/80 dark:bg-orange-950/25 dark:border-orange-800/35 dark:hover:bg-orange-950/45' },
        { id: 'assignments', label: 'Homework', icon: FileText, iconColor: 'text-purple-600 dark:text-purple-300', iconBg: 'bg-purple-500/15', tabBg: 'bg-purple-50/75 border-purple-200/60 hover:bg-purple-100/80 dark:bg-purple-950/25 dark:border-purple-800/35 dark:hover:bg-purple-950/45' },
        { id: 'materials', label: 'Study Notes', icon: FolderOpen, iconColor: 'text-sky-600 dark:text-sky-300', iconBg: 'bg-sky-500/15', tabBg: 'bg-sky-50/75 border-sky-200/60 hover:bg-sky-100/80 dark:bg-sky-950/25 dark:border-sky-800/35 dark:hover:bg-sky-950/45' },
        { id: 'syllabus', label: 'Syllabus', icon: ListChecks, iconColor: 'text-emerald-600 dark:text-emerald-300', iconBg: 'bg-emerald-500/15', tabBg: 'bg-emerald-50/75 border-emerald-200/60 hover:bg-emerald-100/80 dark:bg-emerald-950/25 dark:border-emerald-800/35 dark:hover:bg-emerald-950/45' }
      ]
    },
    {
      title: 'PEOPLE',
      items: [
        { id: 'directory', label: 'All People', icon: Contact, iconColor: 'text-indigo-600 dark:text-indigo-300', iconBg: 'bg-indigo-500/15', tabBg: 'bg-indigo-50/75 border-indigo-200/60 hover:bg-indigo-100/80 dark:bg-indigo-950/25 dark:border-indigo-800/35 dark:hover:bg-indigo-950/45', badge: peopleCount },
        { id: 'inquiries', label: 'Inquiries', icon: PhoneIncoming, iconColor: 'text-pink-600 dark:text-pink-300', iconBg: 'bg-pink-500/15', tabBg: 'bg-pink-50/75 border-pink-200/60 hover:bg-pink-100/80 dark:bg-pink-950/25 dark:border-pink-800/35 dark:hover:bg-pink-950/45', badge: freshLeadsCount > 0 ? freshLeadsCount : undefined, badgeColor: 'bg-pink-100 text-pink-700 dark:bg-pink-950/80 dark:text-pink-300 font-bold' },
        { id: 'leaves', label: 'Leaves', icon: CalendarDays, iconColor: 'text-rose-600 dark:text-rose-300', iconBg: 'bg-rose-500/15', tabBg: 'bg-rose-50/75 border-rose-200/60 hover:bg-rose-100/80 dark:bg-rose-950/25 dark:border-rose-800/35 dark:hover:bg-rose-950/45', badge: pendingLeaveCount > 0 ? `${pendingLeaveCount} due` : undefined, badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 font-bold' },
        { id: 'teachers', label: 'Faculty', icon: UserCheck, iconColor: 'text-violet-600 dark:text-violet-300', iconBg: 'bg-violet-500/15', tabBg: 'bg-violet-50/75 border-violet-200/60 hover:bg-violet-100/80 dark:bg-violet-950/25 dark:border-violet-800/35 dark:hover:bg-violet-950/45', badge: teachers.length },
        { id: 'staffops', label: 'Staff Ops', icon: Wallet, iconColor: 'text-teal-600 dark:text-teal-300', iconBg: 'bg-teal-500/15', tabBg: 'bg-teal-50/75 border-teal-200/60 hover:bg-teal-100/80 dark:bg-teal-950/25 dark:border-teal-800/35 dark:hover:bg-teal-950/45' },
        { id: 'parents', label: 'Parents', icon: HeartHandshake, iconColor: 'text-pink-600 dark:text-pink-300', iconBg: 'bg-pink-500/15', tabBg: 'bg-pink-50/75 border-pink-200/60 hover:bg-pink-100/80 dark:bg-pink-950/25 dark:border-pink-800/35 dark:hover:bg-pink-950/45' },
        { id: 'ptm', label: 'PTM Meetings', icon: CalendarClock, iconColor: 'text-cyan-600 dark:text-cyan-300', iconBg: 'bg-cyan-500/15', tabBg: 'bg-cyan-50/75 border-cyan-200/60 hover:bg-cyan-100/80 dark:bg-cyan-950/25 dark:border-cyan-800/35 dark:hover:bg-cyan-950/45' }
      ]
    },
    {
      title: 'COMMUNICATION',
      items: [
        {
          id: 'discussions',
          label: 'VidyaChat (Slack)',
          icon: MessageSquare,
          iconColor: 'text-emerald-600 dark:text-emerald-300',
          iconBg: 'bg-emerald-500/15',
          tabBg: 'bg-emerald-50/75 border-emerald-200/60 hover:bg-emerald-100/80 dark:bg-emerald-950/25 dark:border-emerald-800/35 dark:hover:bg-emerald-950/45',
          badge: 'Live',
          badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold'
        },
        { id: 'announcements', label: 'Announcements', icon: Megaphone, iconColor: 'text-rose-600 dark:text-rose-300', iconBg: 'bg-rose-500/15', tabBg: 'bg-rose-50/75 border-rose-200/60 hover:bg-rose-100/80 dark:bg-rose-950/25 dark:border-rose-800/35 dark:hover:bg-rose-950/45', badge: announcements.length }
      ]
    },
    {
      title: 'REPORTS & SYSTEM',
      items: [
        { id: 'analytics', label: 'Analytics', icon: BarChart3, iconColor: 'text-indigo-600 dark:text-indigo-300', iconBg: 'bg-indigo-500/15', tabBg: 'bg-indigo-50/75 border-indigo-200/60 hover:bg-indigo-100/80 dark:bg-indigo-950/25 dark:border-indigo-800/35 dark:hover:bg-indigo-950/45' },
        { id: 'finance', label: 'Profit & Loss', icon: PieChart, iconColor: 'text-emerald-600 dark:text-emerald-300', iconBg: 'bg-emerald-500/15', tabBg: 'bg-emerald-50/75 border-emerald-200/60 hover:bg-emerald-100/80 dark:bg-emerald-950/25 dark:border-emerald-800/35 dark:hover:bg-emerald-950/45' },
        { id: 'reports', label: 'Reports Export', icon: FileSpreadsheet, iconColor: 'text-teal-600 dark:text-teal-300', iconBg: 'bg-teal-500/15', tabBg: 'bg-teal-50/75 border-teal-200/60 hover:bg-teal-100/80 dark:bg-teal-950/25 dark:border-teal-800/35 dark:hover:bg-teal-950/45' },
        { id: 'audit', label: 'Audit Trail', icon: History, iconColor: 'text-purple-600 dark:text-purple-300', iconBg: 'bg-purple-500/15', tabBg: 'bg-purple-50/75 border-purple-200/60 hover:bg-purple-100/80 dark:bg-purple-950/25 dark:border-purple-800/35 dark:hover:bg-purple-950/45' },
        { id: 'settings', label: 'Center Settings', icon: Settings, iconColor: 'text-slate-600 dark:text-slate-300', iconBg: 'bg-slate-500/15', tabBg: 'bg-slate-100/80 border-slate-200/70 hover:bg-slate-200/70 dark:bg-slate-800/35 dark:border-slate-700/40 dark:hover:bg-slate-800/60' },
        { id: 'subscription', label: 'Billing & Plan', icon: ShieldCheck, iconColor: 'text-cyan-600 dark:text-cyan-300', iconBg: 'bg-cyan-500/15', tabBg: 'bg-cyan-50/75 border-cyan-200/60 hover:bg-cyan-100/80 dark:bg-cyan-950/25 dark:border-cyan-800/35 dark:hover:bg-cyan-950/45' }
      ]
    }
  ];

  // Role-based navigation filtering: Front Desk Staff cannot access center P&L analytics, reports, audit, settings, or SaaS billing
  const STAFF_RESTRICTED_TABS = ['directory', 'staffops', 'finance', 'analytics', 'reports', 'audit', 'settings', 'subscription', 'syllabus', 'rollover'];
  const isStaff = currentUser?.role === 'STAFF';

  const visibleNavGroups = navGroups.map(group => ({
    ...group,
    items: group.items.filter(item => !isStaff || !STAFF_RESTRICTED_TABS.includes(item.id))
  })).filter(group => group.items.length > 0);

  return (
    <>
      {/* Mobile Off-Canvas Drawer Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="sidebar-backdrop"
            onClick={onToggle}
            variants={fadeIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 md:hidden"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* ChatGPT-style Smooth & Resizable Navigation Sidebar */}
      <aside
        style={{
          width: isOpen
            ? (typeof window !== 'undefined' && window.innerWidth >= 768 ? `${isCollapsed ? COLLAPSED_WIDTH : sidebarWidth}px` : undefined)
            : '0px',
          minWidth: isOpen
            ? (typeof window !== 'undefined' && window.innerWidth >= 768 ? `${isCollapsed ? COLLAPSED_WIDTH : sidebarWidth}px` : undefined)
            : '0px'
        }}
        className={`flex flex-shrink-0 select-none flex-col border-r border-[var(--fb-border)] bg-[var(--fb-bg-surface)] ${
          isResizing ? 'transition-none select-none' : 'transition-[width,opacity] duration-300 ease-in-out'
        } ${
          isOpen
            ? 'fixed inset-y-0 left-0 z-50 w-64 md:w-auto shadow-2xl flex md:sticky md:top-[var(--ui-header-height)] md:self-start md:h-[calc(100vh-var(--ui-header-height))] md:shadow-none md:z-20 opacity-100'
            : 'w-0 opacity-0 pointer-events-none border-r-0 overflow-hidden'
        }`}
        aria-label="Application Navigation"
      >
        {/* Real-time Draggable Resize Handle on Right Border */}
        {isOpen && !isCollapsed && (
          <div
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onDoubleClick={handleDoubleClick}
            className="hidden md:flex items-center justify-center absolute top-0 -right-1 w-2.5 h-full cursor-col-resize z-30 group select-none"
            title="Drag to resize sidebar width · Double-click to reset (248px)"
            aria-label="Drag to resize sidebar width"
          >
            {/* Grip indicator pill on hover/drag */}
            <div
              className={`w-1 h-8 rounded-full transition-all duration-150 ${
                isResizing
                  ? 'bg-slate-500 dark:bg-slate-300 scale-y-125'
                  : 'bg-transparent group-hover:bg-slate-300 dark:group-hover:bg-slate-600'
              }`}
            />
          </div>
        )}

        <div className={`flex items-center border-b border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.04] ${isCollapsed ? 'justify-between md:justify-center px-3 md:px-2 py-2' : 'justify-between px-3 py-2'}`}>
          <span className={`text-xs font-bold text-[#86868B] font-apple-text tracking-wider ${isCollapsed ? 'md:hidden' : ''}`}>NAVIGATION</span>
          <button
            onClick={onToggleCollapsed}
            className="hidden md:block p-1.5 rounded-lg text-slate-500 hover:bg-black/[0.05] dark:hover:bg-white/[0.1] transition cursor-pointer"
            aria-label={isCollapsed ? 'Expand Navigation' : 'Collapse Navigation'}
            title={isCollapsed ? 'Expand Navigation' : 'Collapse Navigation'}
          >
            <PanelLeft className={`w-4 h-4 transition-transform ${isCollapsed ? 'rotate-180' : ''}`} />
          </button>
          <button
            onClick={onToggle}
            className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-black/[0.05] dark:hover:bg-white/[0.1] transition cursor-pointer"
            aria-label="Close Navigation"
            title="Close Navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Front Desk Staff Workspace Pill (If logged in as staff) */}
        {isStaff && (
          <div className={`mx-2 mt-2.5 mb-1 px-3 py-2 bg-amber-500/10 dark:bg-amber-500/15 rounded-xl border border-amber-500/25 dark:border-amber-500/30 flex items-center space-x-2 ${isCollapsed ? 'md:justify-center md:px-2' : ''}`}>
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <div className={`text-[11px] leading-tight text-amber-900 dark:text-amber-200 ${isCollapsed ? 'md:hidden' : ''}`}>
              <span className="font-bold block">Front Desk Counter</span>
              <span className="text-[10px] text-amber-700 dark:text-amber-300/80">Staff Operations Mode</span>
            </div>
          </div>
        )}

        {/* Scrollable Navigation Groups */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={staggerContainerFast}
          className={`flex-1 overflow-y-auto py-2.5 custom-scrollbar space-y-3 ${isCollapsed ? 'px-1.5' : 'px-2'}`}
        >
          {visibleNavGroups.map((group) => (
            <motion.div key={group.title} variants={fadeUp} className="space-y-1.5">
              {/* Group Title */}
              <div className={`flex items-center justify-between px-3 py-1 ${isCollapsed ? 'md:hidden' : ''}`}>
                <div className="flex items-center space-x-1.5">
                  <span className="text-xs font-extrabold tracking-wider text-[#475569] dark:text-[#94A3B8] uppercase font-apple-text">
                    {group.title}
                  </span>
                </div>
              </div>

              {/* Navigation Items */}
              {group.items.map(item => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;

                return (
                  <motion.button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      if (window.innerWidth < 768) {
                        onToggle();
                      }
                    }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    aria-label={item.label}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center transition-[color,background-color,box-shadow,border-color] duration-150 relative text-left group cursor-pointer rounded-xl text-[14.5px] px-2.5 py-2 space-x-2.5 border ${
                      isCollapsed ? 'md:justify-center md:px-2 md:py-2 md:space-x-0' : ''
                    } ${
                      isActive
                      ? 'vidya-active-nav bg-[var(--fb-primary)] border-transparent font-semibold text-white shadow-md shadow-blue-600/20'
                        : `${item.tabBg || 'bg-slate-50/80 border-slate-200/60 hover:bg-slate-100/90 dark:bg-slate-900/40 dark:border-slate-800/40 dark:hover:bg-slate-800/60'} text-[#1E293B] dark:text-[#E2E8F0] font-semibold`
                    }`}
                  >
                    {/* Active Left Indicator Bar — slides between items via shared layoutId */}
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active"
                        transition={tSpring}
                        className="absolute bottom-2 left-1 top-2 w-1 rounded-full bg-white/90"
                        aria-hidden="true"
                      />
                    )}

                    <span
                      className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : `${item.iconBg || 'bg-slate-500/12'} ${item.iconColor || 'text-[var(--fb-text-muted)]'}`
                      }`}
                    >
                      <Icon className="h-[17px] w-[17px]" />
                    </span>

                    <span className={`flex-1 truncate tracking-tight text-[14.5px] font-apple-text ${isCollapsed ? 'md:hidden' : ''}`}>
                      {item.label}
                    </span>

                    {item.badge !== undefined && !isCollapsed && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : item.badgeColor
                            ? item.badgeColor
                            : 'bg-white/80 text-[#334155] border border-black/[0.06] dark:bg-white/[0.1] dark:text-[#CBD5E1] dark:border-white/[0.08]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </motion.div>
          ))}
        </motion.div>
      </aside>
    </>
  );
};
