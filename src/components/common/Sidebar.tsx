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
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, iconColor: 'text-indigo-600 dark:text-indigo-400', iconBg: 'bg-indigo-500/12' },
        { id: 'students', label: 'Students', icon: Users, iconColor: 'text-sky-600 dark:text-sky-400', iconBg: 'bg-sky-500/12', badge: students.length },
        { id: 'batches', label: 'Batches', icon: BookOpen, iconColor: 'text-violet-600 dark:text-violet-400', iconBg: 'bg-violet-500/12', badge: batches.length },
        { id: 'rollover', label: 'New Academic Year', icon: CalendarDays, iconColor: 'text-teal-600 dark:text-teal-400', iconBg: 'bg-teal-500/12' },
        { id: 'attendance', label: 'Attendance', icon: CalendarCheck, iconColor: 'text-emerald-600 dark:text-emerald-400', iconBg: 'bg-emerald-500/12' },
        {
          id: 'fees',
          label: 'Fees & Invoicing',
          icon: CreditCard,
          iconColor: 'text-rose-600 dark:text-rose-400',
          iconBg: 'bg-rose-500/12',
          badge: pendingInvoicesCount > 0 ? `${pendingInvoicesCount} due` : undefined,
          badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 font-bold'
        }
      ]
    },
    {
      title: 'ACADEMICS',
      items: [
        { id: 'timetable', label: 'Timetable', icon: Clock, iconColor: 'text-cyan-600 dark:text-cyan-400', iconBg: 'bg-cyan-500/12' },
        { id: 'exams', label: 'Exams & Marks', icon: Award, iconColor: 'text-fuchsia-600 dark:text-fuchsia-400', iconBg: 'bg-fuchsia-500/12' },
        { id: 'assignments', label: 'Homework', icon: FileText, iconColor: 'text-purple-600 dark:text-purple-400', iconBg: 'bg-purple-500/12' },
        { id: 'materials', label: 'Study Notes', icon: FolderOpen, iconColor: 'text-sky-600 dark:text-sky-400', iconBg: 'bg-sky-500/12' },
        { id: 'syllabus', label: 'Syllabus', icon: ListChecks, iconColor: 'text-emerald-600 dark:text-emerald-400', iconBg: 'bg-emerald-500/12' }
      ]
    },
    {
      title: 'PEOPLE',
      items: [
        { id: 'directory', label: 'All People', icon: Contact, iconColor: 'text-indigo-600 dark:text-indigo-400', iconBg: 'bg-indigo-500/12', badge: peopleCount },
        { id: 'inquiries', label: 'Inquiries', icon: PhoneIncoming, iconColor: 'text-pink-600 dark:text-pink-400', iconBg: 'bg-pink-500/12', badge: freshLeadsCount > 0 ? freshLeadsCount : undefined, badgeColor: 'bg-pink-100 text-pink-700 dark:bg-pink-950/80 dark:text-pink-300 font-bold' },
        { id: 'leaves', label: 'Leaves', icon: CalendarDays, iconColor: 'text-rose-600 dark:text-rose-400', iconBg: 'bg-rose-500/12', badge: pendingLeaveCount > 0 ? `${pendingLeaveCount} due` : undefined, badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 font-bold' },
        { id: 'teachers', label: 'Faculty', icon: UserCheck, iconColor: 'text-violet-600 dark:text-violet-400', iconBg: 'bg-violet-500/12', badge: teachers.length },
        { id: 'staffops', label: 'Staff Ops', icon: Wallet, iconColor: 'text-teal-600 dark:text-teal-400', iconBg: 'bg-teal-500/12' },
        { id: 'parents', label: 'Parents', icon: HeartHandshake, iconColor: 'text-pink-600 dark:text-pink-400', iconBg: 'bg-pink-500/12' },
        { id: 'ptm', label: 'PTM Meetings', icon: CalendarClock, iconColor: 'text-cyan-600 dark:text-cyan-400', iconBg: 'bg-cyan-500/12' }
      ]
    },
    {
      title: 'COMMUNICATION',
      items: [
        {
          id: 'discussions',
          label: 'VidyaChat (Slack)',
          icon: MessageSquare,
          iconColor: 'text-emerald-600 dark:text-emerald-400',
          iconBg: 'bg-emerald-500/12',
          badge: 'Live',
          badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold'
        },
        { id: 'announcements', label: 'Announcements', icon: Megaphone, iconColor: 'text-rose-600 dark:text-rose-400', iconBg: 'bg-rose-500/12', badge: announcements.length }
      ]
    },
    {
      title: 'REPORTS & SYSTEM',
      items: [
        { id: 'analytics', label: 'Analytics', icon: BarChart3, iconColor: 'text-indigo-600 dark:text-indigo-400', iconBg: 'bg-indigo-500/12' },
        { id: 'finance', label: 'Profit & Loss', icon: PieChart, iconColor: 'text-emerald-600 dark:text-emerald-400', iconBg: 'bg-emerald-500/12' },
        { id: 'reports', label: 'Reports Export', icon: FileSpreadsheet, iconColor: 'text-teal-600 dark:text-teal-400', iconBg: 'bg-teal-500/12' },
        { id: 'audit', label: 'Audit Trail', icon: History, iconColor: 'text-purple-600 dark:text-purple-400', iconBg: 'bg-purple-500/12' },
        { id: 'settings', label: 'Center Settings', icon: Settings, iconColor: 'text-slate-600 dark:text-slate-300', iconBg: 'bg-slate-500/12' },
        { id: 'subscription', label: 'Billing & Plan', icon: ShieldCheck, iconColor: 'text-cyan-600 dark:text-cyan-400', iconBg: 'bg-cyan-500/12' }
      ]
    }
  ];

  // Role-based navigation filtering: Front Desk Staff cannot access faculty salaries/mgmt, center P&L analytics, reports, audit, settings, or SaaS billing
  // ('staffops' joins 'teachers' — salary slips stay owner/admin-only in the UI; the Firestore rules still allow staff writes per spec.)
  const STAFF_RESTRICTED_TABS = ['teachers', 'directory', 'staffops', 'finance', 'analytics', 'reports', 'audit', 'settings', 'subscription', 'syllabus', 'rollover'];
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
            className={`hidden md:flex items-center justify-center absolute top-0 -right-1 w-2.5 h-full cursor-col-resize z-30 group select-none transition-colors ${
              isResizing ? 'bg-[var(--fb-primary)]' : 'hover:bg-[var(--fb-primary)]/40'
            }`}
            title="Drag to resize sidebar width · Double-click to reset (248px)"
            aria-label="Drag to resize sidebar width"
          >
            {/* Grip indicator pill on hover/drag */}
            <div
              className={`w-1 h-8 rounded-full transition-all duration-150 ${
                isResizing
                  ? 'bg-slate-900 dark:bg-white scale-y-125'
                  : 'bg-transparent group-hover:bg-[var(--fb-primary)]'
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
            <motion.div key={group.title} variants={fadeUp} className="space-y-0.5">
              {/* Group Title */}
              <div className={`flex items-center justify-between px-3 py-1 ${isCollapsed ? 'md:hidden' : ''}`}>
                <div className="flex items-center space-x-1.5">
                  <span className="text-[11px] font-bold tracking-wider text-[#64748B] dark:text-[#94A3B8] uppercase font-apple-text">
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
                    className={`w-full flex items-center transition-[color,background-color,box-shadow] duration-150 relative text-left group cursor-pointer rounded-xl text-[13.5px] px-2.5 py-1.5 space-x-2.5 ${
                      isCollapsed ? 'md:justify-center md:px-2 md:py-2 md:space-x-0' : ''
                    } ${
                      isActive
                        ? 'bg-[var(--fb-primary)] font-semibold text-white shadow-sm shadow-blue-600/25'
                        : 'text-[var(--fb-text-secondary)] font-medium hover:bg-[var(--fb-bg-surface-hover)] hover:text-[var(--fb-text-primary)]'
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
                          : `${item.iconBg || 'bg-slate-500/10'} ${item.iconColor || 'text-[var(--fb-text-muted)]'}`
                      }`}
                    >
                      <Icon className="h-[16px] w-[16px]" />
                    </span>

                    <span className={`flex-1 truncate tracking-tight text-[13.5px] font-apple-text ${isCollapsed ? 'md:hidden' : ''}`}>
                      {item.label}
                    </span>

                    {item.badge !== undefined && !isCollapsed && (
                      <span
                        className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : item.badgeColor
                            ? item.badgeColor
                            : 'bg-black/[0.05] text-[#64748B] dark:bg-white/[0.1] dark:text-[#94A3B8]'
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
