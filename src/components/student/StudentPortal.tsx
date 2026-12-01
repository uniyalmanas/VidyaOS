import React, { useState, useEffect } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useApp } from '../../context/AppContext';
import {
  Calendar,
  BookOpen,
  Award,
  Clock,
  Download,
  FileText,
  Check,
  UserCheck,
  MessageSquare,
  Video,
  ListChecks,
  IdCard,
  CreditCard,
  QrCode,
  Receipt,
  Megaphone,
  CalendarCheck,
  Sparkles
} from 'lucide-react';
import { Student, User } from '../../types';
import { MOCK_STUDENTS } from '../../data/mockData';
import { normalizeMeetUrl, joinState } from '../../lib/timetable';
import { SyllabusProgress } from '../syllabus/SyllabusProgress';
import { getIndiaDayName } from '../../lib/date';
import { formatAllIndiaRank } from '../../lib/exams';
import {
  PageHeader,
  MetricCard,
  ConsoleCard,
  ConsoleButton,
  StatusChip,
  SubjectThumbnail,
  EmptyStateIllustration,
  CelebrationBurst
} from '../ui';
import { PortalHeroBanner } from '../common/PortalHeroBanner';
import { EditProfileModal } from '../profile/EditProfileModal';
import { StudentIdCardModal } from '../documents/StudentIdCardModal';
import { InstituteMessenger } from '../chat/InstituteMessenger';
import { LeavePortalPanel } from '../leaves/LeavePortalPanel';
import { motion } from 'motion/react';
import { easings } from '../../lib/motion';

type StudentTab =
  | 'schedule'
  | 'assignments'
  | 'fees'
  | 'results'
  | 'materials'
  | 'syllabus'
  | 'leave'
  | 'discussions';

export const StudentPortal: React.FC = () => {
  const { currentPath, navigate } = useRouter();
  const {
    currentUser,
    students,
    batches,
    attendanceRecords,
    exams,
    examResults,
    assignments,
    studyMaterials,
    timetableSlots,
    announcements,
    invoices,
    setActiveUpiModalInvoice,
    setActiveReceiptInvoice,
    showToast
  } = useApp();

  const [activeTab, setActiveTab] = useState<StudentTab>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/assignments')) return 'assignments';
      if (path.includes('/fees')) return 'fees';
      if (path.includes('/results')) return 'results';
      if (path.includes('/materials')) return 'materials';
      if (path.includes('/syllabus')) return 'syllabus';
      if (path.includes('/discussions') || path.includes('/messages')) return 'discussions';
      if (path.includes('/leave')) return 'leave';
    }
    return 'schedule';
  });

  useEffect(() => {
    const path = currentPath.toLowerCase();
    if (path.includes('/assignments') && activeTab !== 'assignments') setActiveTab('assignments');
    else if (path.includes('/fees') && activeTab !== 'fees') setActiveTab('fees');
    else if (path.includes('/results') && activeTab !== 'results') setActiveTab('results');
    else if (path.includes('/materials') && activeTab !== 'materials') setActiveTab('materials');
    else if (path.includes('/syllabus') && activeTab !== 'syllabus') setActiveTab('syllabus');
    else if ((path.includes('/discussions') || path.includes('/messages')) && activeTab !== 'discussions') setActiveTab('discussions');
    else if (path.includes('/leave') && activeTab !== 'leave') setActiveTab('leave');
    else if ((path === '/student' || path === '/student/' || path.includes('/schedule')) && activeTab !== 'schedule') {
      setActiveTab('schedule');
    }
  }, [currentPath]);

  const [showEditProfileModal, setShowEditProfileModal] = useState<boolean>(false);
  const [showIdCard, setShowIdCard] = useState<boolean>(false);
  const [submittedTasks, setSubmittedTasks] = useState<{ [id: string]: boolean }>({});
  const [celebrationTick, setCelebrationTick] = useState<number>(0);

  const availableStudents =
    students.length > 0 ? students : import.meta.env.DEV ? MOCK_STUDENTS : [];
  const isPreviewRole =
    currentUser?.role === 'PLATFORM_OWNER' || currentUser?.role === 'CENTER_ADMIN';

  const student: Student | null =
    availableStudents.find(s => s.userId === currentUser?.id) ||
    availableStudents.find(s => s.id === currentUser?.id) ||
    availableStudents.find(
      s => !!s.email && !!currentUser?.email && s.email === currentUser.email
    ) ||
    (import.meta.env.DEV || isPreviewRole
      ? availableStudents.find(s => s.id === 'stud-rahul-10') || availableStudents[0]
      : undefined) ||
    null;

  if (!student) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: easings.outQuart }}
        className="max-w-4xl mx-auto p-4 sm:p-6"
      >
        <div className="rounded-2xl border border-dashed border-[var(--fb-border-strong)] bg-[var(--fb-bg-surface)] p-6">
          <EmptyStateIllustration
            kind="no-students"
            title="Student profile not linked yet"
            description="Ask your coaching institute admin to link your mobile number or admit your student profile to unlock schedules, homework, fees, and report cards."
            actionText="Back to Home"
            onAction={() => navigate('/')}
          />
        </div>
      </motion.div>
    );
  }

  const enrolledBatches = batches.filter(b => student.batchIds.includes(b.id));
  const studentSlots = timetableSlots.filter(t => student.batchIds.includes(t.batchId));

  const studentUser: User = {
    id: student.id,
    name: student.name,
    email: student.email || '',
    phone: student.phone,
    avatar: student.avatar,
    role: 'STUDENT',
    orgId: student.orgId,
    schoolName: student.schoolName,
    classGrade: student.classGrade,
    rollNo: student.rollNo,
    address: student.address,
    emergencyContact: student.guardian?.fatherPhone || student.phone,
    bloodGroup: student.bloodGroup,
    dateOfBirth: student.dateOfBirth
  };

  const studentAttendance = attendanceRecords.filter(a => a.studentId === student.id);
  const presentCount = studentAttendance.filter(a => a.status === 'present').length;
  const attendanceRate =
    studentAttendance.length > 0
      ? Math.round((presentCount / studentAttendance.length) * 100)
      : 100;

  const studentResults = examResults.filter(r => r.studentId === student.id);
  const latestResult = studentResults[0];
  const studentMaterials = studyMaterials.filter(
    m => !m.batchId || student.batchIds.includes(m.batchId)
  );
  const studentAssignments = assignments.filter(
    a =>
      student.batchIds.includes(a.batchId) &&
      (!a.targetStudentIds || a.targetStudentIds.length === 0 || a.targetStudentIds.includes(student.id))
  );
  const pendingHomeworkCount = studentAssignments.filter(a => !submittedTasks[a.id]).length;

  const studentInvoices = invoices.filter(i => i.studentId === student.id);
  const pendingInvoices = studentInvoices.filter(i => i.status !== 'paid');
  const totalFeeDue = pendingInvoices.reduce(
    (sum, i) => sum + Math.max(0, (i.netAmount || 0) - (i.paidAmount || 0)),
    0
  );
  const totalFeePaid = studentInvoices.reduce((sum, i) => sum + (i.paidAmount || 0), 0);

  const visibleAnnouncements = announcements.filter(
    a => a.targetAudience === 'all' || a.targetAudience === 'students'
  );

  const handleToggleSubmit = (assignId: string) => {
    const wasDone = !!submittedTasks[assignId];
    setSubmittedTasks(prev => ({ ...prev, [assignId]: !wasDone }));
    if (!wasDone) {
      setCelebrationTick(t => t + 1);
      showToast('Homework marked as completed!', 'success');
    }
  };

  const handleSelectTab = (tabId: StudentTab) => {
    setActiveTab(tabId);
    if (tabId === 'schedule') {
      navigate('/student');
    } else {
      navigate(`/student/${tabId}`);
    }
  };

  const studentTabs: {
    id: StudentTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    iconBg: string;
    badge?: string | number;
  }[] = [
    {
      id: 'schedule',
      label: 'My Schedule',
      icon: Clock,
      iconColor: 'text-sky-600 dark:text-sky-400',
      iconBg: 'bg-sky-500/12'
    },
    {
      id: 'assignments',
      label: 'Homework & Tasks',
      icon: BookOpen,
      iconColor: 'text-violet-600 dark:text-violet-400',
      iconBg: 'bg-violet-500/12',
      badge: pendingHomeworkCount > 0 ? pendingHomeworkCount : undefined
    },
    {
      id: 'fees',
      label: 'Fees & Receipts',
      icon: CreditCard,
      iconColor: 'text-rose-600 dark:text-rose-400',
      iconBg: 'bg-rose-500/12',
      badge: totalFeeDue > 0 ? `₹${totalFeeDue.toLocaleString('en-IN')}` : undefined
    },
    {
      id: 'results',
      label: 'Exam Results',
      icon: Award,
      iconColor: 'text-amber-600 dark:text-amber-400',
      iconBg: 'bg-amber-500/12'
    },
    {
      id: 'materials',
      label: 'Study Vault',
      icon: FileText,
      iconColor: 'text-teal-600 dark:text-teal-400',
      iconBg: 'bg-teal-500/12'
    },
    {
      id: 'syllabus',
      label: 'Syllabus',
      icon: ListChecks,
      iconColor: 'text-indigo-600 dark:text-indigo-400',
      iconBg: 'bg-indigo-500/12'
    },
    {
      id: 'leave',
      label: 'Apply Leave',
      icon: Calendar,
      iconColor: 'text-pink-600 dark:text-pink-400',
      iconBg: 'bg-pink-500/12'
    },
    {
      id: 'discussions',
      label: 'VidyaChat',
      icon: MessageSquare,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      iconBg: 'bg-emerald-500/12'
    }
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-3.5 p-3 sm:p-4 lg:p-5">
      <CelebrationBurst trigger={celebrationTick} label="Homework Completed!" />

      <div className="relative overflow-hidden rounded-[22px] border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] p-3 sm:p-4 shadow-xs">
        <PageHeader
          breadcrumbs={
            activeTab === 'schedule'
              ? [{ label: 'Student Workspace' }, { label: student.name }]
              : [
                  { label: 'Student Workspace', onClick: () => handleSelectTab('schedule') },
                  { label: student.name, onClick: () => handleSelectTab('schedule') },
                  {
                    label:
                      studentTabs.find(t => t.id === activeTab)?.label.toUpperCase() ||
                      activeTab.toUpperCase()
                  }
                ]
          }
          onBack={activeTab !== 'schedule' ? () => handleSelectTab('schedule') : undefined}
          title={
            activeTab === 'schedule'
              ? student.name
              : `${student.name} · ${studentTabs.find(t => t.id === activeTab)?.label || activeTab}`
          }
          subtitle={`${student.classGrade} (${student.board}) · Student #${student.integerId || student.rollNo} · ${student.enrollmentNo}${student.schoolName ? ` · ${student.schoolName}` : ''}`}
          badge={
            <StatusChip
              label={`${attendanceRate}% ATTENDANCE`}
              variant={attendanceRate >= 75 ? 'success' : 'warning'}
              size="xs"
            />
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ConsoleButton
                variant="secondary"
                size="sm"
                icon={<UserCheck className="w-3.5 h-3.5 text-[var(--fb-primary)]" />}
                onClick={() => setShowEditProfileModal(true)}
              >
                Profile
              </ConsoleButton>
              <ConsoleButton
                variant="primary"
                size="sm"
                icon={<IdCard className="w-3.5 h-3.5" />}
                onClick={() => setShowIdCard(true)}
              >
                ID Card
              </ConsoleButton>
            </div>
          }
        />
      </div>

      {/* Student Hero Banner */}
      {activeTab === 'schedule' && (
        <PortalHeroBanner
          roleLabel="Student Portal"
          title={`Keep going, ${student.name}!`}
          subtitle={`${student.classGrade} (${student.board}) · ${enrolledBatches.length} active batch${enrolledBatches.length === 1 ? '' : 'es'} · ${attendanceRate}% attendance`}
          assetKey="student-focus"
          caption="Daily Study & Test Prep"
          actions={
            <>
              <ConsoleButton
                variant="primary"
                size="sm"
                icon={<FileText className="w-4 h-4" />}
                onClick={() => handleSelectTab('assignments')}
              >
                View Homework
              </ConsoleButton>
              <ConsoleButton
                variant="secondary"
                size="sm"
                icon={<CreditCard className="w-4 h-4 text-rose-500" />}
                onClick={() => handleSelectTab('fees')}
              >
                {totalFeeDue > 0 ? `Pay Fee (₹${totalFeeDue.toLocaleString('en-IN')})` : 'Fee Receipts'}
              </ConsoleButton>
              <ConsoleButton
                variant="secondary"
                size="sm"
                icon={<Award className="w-4 h-4 text-amber-500" />}
                onClick={() => handleSelectTab('results')}
              >
                My Results
              </ConsoleButton>
            </>
          }
        />
      )}

      {/* Colorful Student KPI Strip */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label="Attendance Rate"
          value={`${attendanceRate}%`}
          subtext={
            studentAttendance.length > 0
              ? `${presentCount} of ${studentAttendance.length} classes present`
              : 'No attendance marked yet'
          }
          accentColor="#10B981"
          icon={<CalendarCheck className="h-4 w-4" />}
          onClick={() => handleSelectTab('leave')}
        />
        <MetricCard
          label="Fee Status"
          value={totalFeeDue > 0 ? `₹${totalFeeDue.toLocaleString('en-IN')}` : 'Cleared'}
          subtext={
            totalFeeDue > 0
              ? `${pendingInvoices.length} pending invoice${pendingInvoices.length === 1 ? '' : 's'}`
              : `₹${totalFeePaid.toLocaleString('en-IN')} paid total`
          }
          accentColor={totalFeeDue > 0 ? '#EF4444' : '#10B981'}
          icon={<CreditCard className="h-4 w-4" />}
          onClick={() => handleSelectTab('fees')}
        />
        <MetricCard
          label="Homework Tasks"
          value={`${pendingHomeworkCount}`}
          subtext={
            studentAssignments.length > 0
              ? `${studentAssignments.length - pendingHomeworkCount} of ${studentAssignments.length} completed`
              : 'All caught up'
          }
          accentColor="#8B5CF6"
          icon={<BookOpen className="h-4 w-4" />}
          onClick={() => handleSelectTab('assignments')}
        />
        <MetricCard
          label="Latest Test Score"
          value={latestResult ? `${latestResult.percentage}%` : '—'}
          subtext={
            latestResult?.rank != null
              ? `Batch Rank #${latestResult.rank}`
              : `${studentResults.length} exam${studentResults.length === 1 ? '' : 's'} graded`
          }
          accentColor="#F59E0B"
          icon={<Award className="h-4 w-4" />}
          onClick={() => handleSelectTab('results')}
        />
      </div>

      {/* Color-Coded Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[var(--fb-border)] pb-2 overflow-x-auto custom-scrollbar">
        {studentTabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleSelectTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] font-semibold transition cursor-pointer whitespace-nowrap active:scale-95 ${
                isActive
                  ? 'bg-[var(--fb-primary)] text-white shadow-sm shadow-blue-600/25'
                  : 'text-[var(--fb-text-secondary)] hover:bg-[var(--fb-bg-surface-hover)] hover:text-[var(--fb-text-primary)]'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-lg ${
                  isActive ? 'bg-white/20 text-white' : `${tab.iconBg} ${tab.iconColor}`
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: easings.outQuart }}
        className="space-y-4"
      >
        {/* TAB 1: SCHEDULE & OVERVIEW */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ConsoleCard
                title="Enrolled Coaching Batches"
                subtitle="Your classrooms, subjects, and weekly timings"
                icon={<BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
              >
                {enrolledBatches.length === 0 ? (
                  <EmptyStateIllustration
                    kind="no-batches"
                    title="No batches assigned yet"
                    description="Once your coaching admin assigns you to a batch, your class schedule and faculty details will appear here."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {enrolledBatches.map(b => (
                      <div
                        key={b.id}
                        className="p-3.5 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] flex items-start gap-3 text-[13px]"
                      >
                        <SubjectThumbnail subject={b.subject} batchName={b.name} size="md" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-semibold text-[14px] text-[var(--fb-text-primary)] truncate">
                            {b.name}
                          </div>
                          <div className="text-[var(--fb-text-secondary)]">
                            {b.scheduleDays.join(', ') || 'Schedule TBD'} · {b.timeSlot}
                          </div>
                          <div className="text-xs text-[var(--fb-text-muted)]">
                            Classroom: {b.classroom || 'Main Hall'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ConsoleCard>

              <ConsoleCard
                title="Weekly Lecture Timings"
                subtitle="Live class links and subject timetable"
                icon={<Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
              >
                {studentSlots.length === 0 ? (
                  <EmptyStateIllustration
                    kind="no-timetable"
                    title="No timetable slots published"
                    description="Your weekly lecture grid and online class join links will appear here once scheduled."
                  />
                ) : (
                  <div className="space-y-2">
                    {studentSlots.map(t => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] flex items-center justify-between text-[13px] gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SubjectThumbnail subject={t.subject} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-amber-600 dark:text-amber-400 text-xs uppercase tracking-wide">
                                {t.dayOfWeek}
                              </span>
                              {joinState(t, getIndiaDayName()) === 'live' && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-white bg-emerald-600 rounded-full px-1.5 py-0.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                  Live now
                                </span>
                              )}
                            </div>
                            <div className="font-semibold text-[var(--fb-text-primary)] truncate">
                              {t.subject}
                            </div>
                          </div>
                        </div>
                        <div className="text-right space-y-1 flex-shrink-0">
                          <div className="font-mono text-xs text-[var(--fb-text-secondary)] tabular-nums">
                            {t.startTime} - {t.endTime}
                          </div>
                          <div className="text-[11px] text-[var(--fb-text-muted)]">{t.classroom}</div>
                          {normalizeMeetUrl(t.meetUrl) && (
                            <a
                              href={normalizeMeetUrl(t.meetUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-[var(--fb-primary)] hover:brightness-110 rounded-full px-2.5 py-1"
                            >
                              <Video className="w-3 h-3" />
                              Join Class
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ConsoleCard>
            </div>

            {/* Institute Notices for Students */}
            <ConsoleCard
              title="Institute Notices & Announcements"
              subtitle="Important exam updates, holidays, and center circulars"
              icon={<Megaphone className="w-4 h-4 text-rose-500" />}
            >
              {visibleAnnouncements.length === 0 ? (
                <EmptyStateIllustration
                  kind="no-announcements"
                  title="No new notices"
                  description="Holiday schedules, test announcements, and circulars from your institute will appear here."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visibleAnnouncements.slice(0, 4).map(ann => (
                    <div
                      key={ann.id}
                      className="p-3.5 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] space-y-2"
                    >
                      {ann.imageUrl && (
                        <img
                          src={ann.imageUrl}
                          alt={ann.title}
                          loading="lazy"
                          className="w-full h-28 rounded-lg object-cover border border-[var(--fb-border)]"
                          onError={e => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[var(--fb-text-primary)] truncate">
                          {ann.title}
                        </span>
                        <span className="text-[11px] text-[var(--fb-text-muted)] font-mono flex-shrink-0">
                          {ann.createdAt.split('T')[0]}
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--fb-text-secondary)] leading-relaxed line-clamp-3">
                        {ann.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </ConsoleCard>
          </div>
        )}

        {/* TAB 2: ASSIGNMENTS */}
        {activeTab === 'assignments' && (
          <ConsoleCard
            title="Homework & NCERT Practice Assignments"
            subtitle="Coursework, deadlines, and completion status"
            icon={<BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
          >
            {studentAssignments.length === 0 ? (
              <EmptyStateIllustration
                kind="no-assignments"
                title="No homework assigned yet"
                description="When your faculty posts daily practice problems or NCERT assignments for your batches, you can track and mark them complete here."
              />
            ) : (
              <div className="space-y-3">
                {studentAssignments.map(asg => {
                  const isDone = submittedTasks[asg.id];
                  return (
                    <div
                      key={asg.id}
                      className="p-4 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]"
                    >
                      <div className="flex items-start gap-3">
                        <SubjectThumbnail subject={asg.subject} size="md" />
                        <div className="space-y-1">
                          <div className="font-semibold text-[15px] text-[var(--fb-text-primary)]">
                            {asg.title}
                          </div>
                          <p className="text-[var(--fb-text-secondary)]">{asg.description}</p>
                          <div className="text-xs text-[var(--fb-text-muted)]">
                            Due: {asg.dueDate} · Subject: {asg.subject}
                          </div>
                        </div>
                      </div>

                      <ConsoleButton
                        variant={isDone ? 'secondary' : 'primary'}
                        size="sm"
                        icon={isDone ? <Check className="w-4 h-4 text-emerald-500" /> : <Sparkles className="w-3.5 h-3.5" />}
                        onClick={() => handleToggleSubmit(asg.id)}
                      >
                        {isDone ? 'Completed' : 'Mark as Done'}
                      </ConsoleButton>
                    </div>
                  );
                })}
              </div>
            )}
          </ConsoleCard>
        )}

        {/* TAB 3: FEES & RECEIPTS */}
        {activeTab === 'fees' && (
          <ConsoleCard
            title="My Coaching Fees & Digital Receipts"
            subtitle="Track monthly fee invoices, pay via UPI QR, and download receipts"
            icon={<CreditCard className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
          >
            {studentInvoices.length === 0 ? (
              <EmptyStateIllustration
                kind="no-fees"
                title="No fee invoices issued yet"
                description="Your coaching fee invoices, due dates, UPI payment QR, and paid digital receipts will appear here."
              />
            ) : (
              <div className="space-y-3">
                {studentInvoices.map(inv => {
                  const due = Math.max(0, (inv.netAmount || 0) - (inv.paidAmount || 0));
                  const isPaid = inv.status === 'paid' || due === 0;
                  return (
                    <div
                      key={inv.id}
                      className="p-4 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[15px] text-[var(--fb-text-primary)]">
                            {inv.title || `Coaching Fee · ${inv.monthYear}`}
                          </span>
                          <StatusChip
                            label={isPaid ? 'PAID' : inv.status === 'overdue' ? 'OVERDUE' : 'PENDING'}
                            variant={isPaid ? 'success' : inv.status === 'overdue' ? 'error' : 'warning'}
                            size="xs"
                          />
                        </div>
                        <div className="text-[13px] text-[var(--fb-text-secondary)]">
                          Billed: ₹{(inv.netAmount || 0).toLocaleString('en-IN')} · Paid: ₹
                          {(inv.paidAmount || 0).toLocaleString('en-IN')} · Due Date: {inv.dueDate}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {!isPaid && (
                          <ConsoleButton
                            variant="primary"
                            size="sm"
                            icon={<QrCode className="w-4 h-4" />}
                            onClick={() => setActiveUpiModalInvoice(inv)}
                          >
                            Pay ₹{due.toLocaleString('en-IN')} via UPI
                          </ConsoleButton>
                        )}
                        {(inv.paidAmount || 0) > 0 && (
                          <ConsoleButton
                            variant="secondary"
                            size="sm"
                            icon={<Receipt className="w-4 h-4 text-emerald-600" />}
                            onClick={() => setActiveReceiptInvoice(inv)}
                          >
                            View Receipt
                          </ConsoleButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ConsoleCard>
        )}

        {/* TAB 4: RESULTS */}
        {activeTab === 'results' && (
          <ConsoleCard
            title="Diagnostic Test Report Cards"
            subtitle="Exam marks, rank standings, and instructor evaluations"
            icon={<Award className="w-4 h-4 text-amber-500" />}
          >
            {studentResults.length === 0 ? (
              <EmptyStateIllustration
                kind="no-exams"
                title="No exam results published yet"
                description="Once your unit tests or mock exams are graded, your marks, batch rank, percentile, and teacher feedback will appear here."
              />
            ) : (
              <div className="space-y-3">
                {studentResults.map(res => {
                  const exam = exams.find(e => e.id === res.examId);
                  return (
                    <div
                      key={res.id}
                      className="p-4 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] space-y-2.5 text-[13px]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <SubjectThumbnail subject={exam?.subject || 'Exam'} size="md" />
                          <div className="min-w-0">
                            <div className="font-semibold text-[15px] text-[var(--fb-text-primary)] truncate">
                              {exam?.title || 'Assessment'}
                            </div>
                            <div className="text-xs text-[var(--fb-text-secondary)]">
                              {exam?.subject} · Exam Date: {exam?.examDate}
                            </div>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                            {res.marksObtained} / {exam?.maxMarks}
                          </div>
                          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {res.percentage}% Score
                          </div>
                        </div>
                      </div>
                      <div className="bg-[var(--fb-bg-surface)] p-3 rounded-xl border border-[var(--fb-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          Batch Rank:{' '}
                          <strong className="text-[var(--fb-text-primary)]">
                            {res.rank != null ? `#${res.rank}` : '—'}
                          </strong>
                        </div>
                        <div>
                          Percentile:{' '}
                          <strong className="text-[var(--fb-primary)]">
                            {res.percentile != null ? `${res.percentile}th` : '—'}
                          </strong>
                        </div>
                        <span className="text-[var(--fb-text-secondary)] truncate">
                          Faculty: {res.teacherRemarks ? `"${res.teacherRemarks}"` : 'No feedback'}
                        </span>
                      </div>
                      {formatAllIndiaRank(res) && (
                        <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                          All-India Rank {formatAllIndiaRank(res)}
                          {res.externalPercentile != null
                            ? ` · ${res.externalPercentile}th percentile nationally`
                            : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ConsoleCard>
        )}

        {/* TAB 5: STUDY MATERIALS */}
        {activeTab === 'materials' && (
          <ConsoleCard
            title="Study Vault & Revision Notes"
            subtitle="NCERT solutions, formula sheets, and chapter summaries"
            icon={<FileText className="w-4 h-4 text-teal-600 dark:text-teal-400" />}
          >
            {studentMaterials.length === 0 ? (
              <EmptyStateIllustration
                kind="no-materials"
                title="No study materials uploaded yet"
                description="Revision notes, PDF worksheets, and formula sheets shared by your faculty will appear here."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {studentMaterials.map(mat => (
                  <div
                    key={mat.id}
                    className="p-4 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] space-y-2.5 text-[13px] flex flex-col justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <SubjectThumbnail subject={mat.subject || mat.title} size="md" />
                      <div className="min-w-0">
                        <StatusChip label={mat.type} variant="info" size="xs" />
                        <div className="font-semibold text-[var(--fb-text-primary)] text-[15px] mt-1">
                          {mat.title}
                        </div>
                        <p className="text-xs text-[var(--fb-text-secondary)] mt-0.5">
                          {mat.chapterTopic} · {mat.fileSize}
                        </p>
                      </div>
                    </div>

                    <ConsoleButton
                      variant="secondary"
                      size="sm"
                      icon={<Download className="w-3.5 h-3.5" />}
                      onClick={() => {
                        if (mat.fileUrl && mat.fileUrl !== '#') {
                          window.open(mat.fileUrl, '_blank', 'noopener,noreferrer');
                        } else {
                          showToast(`Prepared "${mat.title}" for viewing.`, 'info');
                        }
                      }}
                      className="w-full mt-1"
                    >
                      Download Material
                    </ConsoleButton>
                  </div>
                ))}
              </div>
            )}
          </ConsoleCard>
        )}

        {/* TAB 6: SYLLABUS */}
        {activeTab === 'syllabus' && (
          <SyllabusProgress batchIds={enrolledBatches.map(b => b.id)} title="My Syllabus Progress" />
        )}

        {/* TAB 7: APPLY LEAVE */}
        {activeTab === 'leave' && (
          <LeavePortalPanel requesterType="student" studentId={student.id} />
        )}

        {/* TAB 8: VIDYACHAT */}
        {activeTab === 'discussions' && <InstituteMessenger className="mt-2" />}
      </motion.div>

      {/* Edit Student Profile Modal */}
      {showEditProfileModal && (
        <EditProfileModal
          isOpen={showEditProfileModal}
          targetUser={studentUser}
          onClose={() => setShowEditProfileModal(false)}
        />
      )}

      {/* Self-service Student ID card */}
      {showIdCard && <StudentIdCardModal student={student} onClose={() => setShowIdCard(false)} />}
    </div>
  );
};
