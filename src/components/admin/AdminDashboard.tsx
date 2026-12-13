import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
  LayoutDashboard,
  CalendarCheck,
  Users,
  CreditCard,
  Calendar,
  Award,
  BookOpen,
  Clock,
  Plus,
  QrCode,
  FileText,
  Printer,
  Share2,
  CheckCircle,
  TrendingUp,
  UserCheck,
  DollarSign,
  Download,
  FolderOpen,
  ShieldCheck,
  ShieldAlert,
  AlertCircle,
  BarChart3,
  FileSpreadsheet,
  HeartHandshake,
  Megaphone,
  MessageSquare,
  Settings as SettingsIcon,
  Check,
  ArrowRight,
  Zap,
  Phone,
  Search,
  ChevronRight,
  Upload,
  Camera,
  Trash2,
  Building2,
  Sparkles,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  UserCog,
  IdCard,
  X,
  Loader2,
  ExternalLink,
  Cloud,
  Smartphone,
  Palette,
  Video,
  Bot,
  Crown,
  ShoppingCart,
  RefreshCw
} from 'lucide-react';
import { IndianBoard, AttendanceStatus, Batch, FeeInvoice, StudyMaterial, User, Teacher, Student, Inquiry, ExamKind, RazorpayPaymentLink, CloudSkuId } from '../../types';
import { uploadFileToStorage } from '../../lib/firebase';
import {
  EXAM_KINDS,
  EXAM_KIND_LABEL,
  parseExternalRankSheet,
  externalStats
} from '../../lib/exams';
import {
  buildInstallments,
  allocatePayment,
  invoiceStatusFromInstallments,
  installmentsSummary,
  installmentBalance,
  nextPaymentDueDate,
  nextPaymentDueAmount,
  formatInstallmentStatus,
  isInstallmentOverdue,
  INSTALLMENT_INTERVAL_PRESETS,
  MIN_INSTALLMENTS,
  MAX_INSTALLMENTS,
  DEFAULT_INSTALLMENT_INTERVAL_DAYS
} from '../../lib/installments';
import { requestPaymentLink, subscribeToPaymentLinks, persistEmailInvite, persistPublicCenterProfile } from '../../lib/firestoreService';
import { resolveEntitlements, hasSku, withinStudentCap, entitlementSummary, skuNextRenewal } from '../../lib/entitlements';
import { usageBoard, estimatedMonthlyCloudCost, skuGrantLabel, storeCatalog } from '../../lib/cloudStore';
import { EditProfileModal } from '../profile/EditProfileModal';
import { BulkStudentImportModal } from './BulkStudentImportModal';
import { ProgramTrackSelect, ProgramLevelSelect } from '../common/ProgramSelect';
import { PhotoUploadInput } from '../common/PhotoUploadInput';
import { allLevels } from '../../lib/programs';
import { StudentIdCardModal } from '../documents/StudentIdCardModal';
import { TransferCertificateModal } from '../documents/TransferCertificateModal';
import {
  PageHeader,
  MetricCard,
  ConsoleCard,
  ConsoleButton,
  StatusChip,
  DataTable,
  PaginationLoadStrip,
  ActionDropdown,
  StudentAvatar,
  Column,
  EmptyStateIllustration,
  SubjectThumbnail,
  CelebrationBurst
} from '../ui';
import { OverviewWelcomeBanner } from './OverviewWelcomeBanner';
import { seedDemoDataForOrg } from '../../lib/seedOrgDemoData';
import { resetLocalShowcaseData } from '../../lib/showcaseDemo';
import { InstituteMessenger } from '../chat/InstituteMessenger';
import { AuditTrailModule } from './AuditTrailModule';
import { InquiriesModule } from './InquiriesModule';
import { LeavesModule } from './LeavesModule';
import { StaffOpsModule } from '../staffops/StaffOpsModule';
import { FinanceModule } from '../finance/FinanceModule';
import { TimetableModule } from '../timetable/TimetableModule';
import { SyllabusOverview } from '../syllabus/SyllabusOverview';
import { PtmAdminPanel } from '../ptm/PtmAdminPanel';
import { TestStudioModule } from '../teacher/TestStudioModule';
import { RolloverModule } from './RolloverModule';
import { PeopleDirectoryModule } from './PeopleDirectoryModule';
import { AdminParentsModule } from './AdminParentsModule';
import { AdminSubscriptionModule } from './AdminSubscriptionModule';
import { getIndiaDateString } from '../../lib/date';
import { AttendanceInsights, ExamInsights, FeeInsights, OverviewInsights } from '../analytics/Insights';
const AnalyticsDashboard = lazy(() =>
  import('../analytics/AnalyticsDashboard').then(m => ({ default: m.AnalyticsDashboard }))
);
import { motion, AnimatePresence } from 'motion/react';

const MODULE_META: Record<string, { label: string; breadcrumb: string; subtitle: string }> = {
  overview: { label: 'Institute Operations Overview', breadcrumb: 'Overview', subtitle: "Daily operations, batches, fee collections, and key performance metrics for your coaching/exam-prep institute" },
  students: { label: 'Student Directory & Profiles', breadcrumb: 'Students', subtitle: 'Manage student admissions, batch allocations, academic profiles & parent contacts' },
  batches: { label: 'Coaching Batches & Classrooms', breadcrumb: 'Batches', subtitle: 'Configure course schedules, faculty assignments, classroom capacity, and fees' },
  rollover: { label: 'New Academic Year (Rollover)', breadcrumb: 'New Academic Year', subtitle: 'Carry active batches and students into next year in one wizard — fresh batches, completed old ones, and first-month invoices' },
  attendance: { label: 'Daily Attendance Register', breadcrumb: 'Attendance', subtitle: 'Mark student presence, record late arrivals, and dispatch instant WhatsApp alerts to parents' },
  fees: { label: 'Fee Ledger & Payment Collection', breadcrumb: 'Fees', subtitle: 'Track monthly coaching invoices, record UPI/cash receipts, and send automated fee reminders' },
  timetable: { label: 'Master Institute Timetable', breadcrumb: 'Timetable', subtitle: 'Conflict-free schedule grid across all lecture halls and faculty timings' },
  exams: { label: 'Diagnostic Tests & Marks', breadcrumb: 'Exams', subtitle: 'Schedule unit tests, record student marks, and track performance percentiles' },
  teststudio: { label: 'Test & Paper Studio', breadcrumb: 'Test Studio', subtitle: 'Build question banks, generate AI papers, run online tests, and review submissions' },
  assignments: { label: 'Homework & Coursework', breadcrumb: 'Assignments', subtitle: 'Manage assigned coursework, submission deadlines, and student homework completion' },
  materials: { label: 'Study Material & Library', breadcrumb: 'Materials', subtitle: 'Curated NCERT solutions, formula sheets, lecture notes, and chapter summaries' },
  syllabus: { label: 'Syllabus Coverage Tracker', breadcrumb: 'Syllabus', subtitle: 'Chapter-by-chapter lesson-plan coverage per batch — generate from a board template and watch it get ticked off' },
  ptm: { label: 'Parent–Teacher Meetings (PTM)', breadcrumb: 'PTM', subtitle: 'Open a meeting window, cut it into bookable slots per teacher, and watch parents fill the grid — with day-of reminders' },
  teachers: { label: 'Faculty & Teachers Directory', breadcrumb: 'Teachers', subtitle: 'Instructor profiles, assigned subjects, contact details, and teaching schedules' },
  inquiries: { label: 'Admission Leads Pipeline', breadcrumb: 'Inquiries', subtitle: 'Walk-ins, calls & WhatsApp enquiries tracked from first hello to final admission' },
  leaves: { label: 'Leave Requests & Absences', breadcrumb: 'Leaves', subtitle: 'Absence asks from students & faculty — review, decide, and keep the centre register' },
  staffops: { label: 'Staff Operations & Salary', breadcrumb: 'Staff Ops', subtitle: 'Faculty daily attendance grid, month-end salary slips, and pay-now settlement' },
  finance: { label: 'Profit & Loss · Expenses', breadcrumb: 'Profit & Loss', subtitle: 'Money in vs money out per month — record rent, bills, salaries and see if the centre is profitable' },
  parents: { label: 'Parents & Guardians Directory', breadcrumb: 'Parents', subtitle: 'Direct communication channels, child linkages, and fee receipt sharing' },
  directory: { label: 'All People Directory', breadcrumb: 'All People', subtitle: 'Single searchable register of every student, faculty member and parent — with full profiles and one-click CSV export' },
  announcements: { label: 'Announcements & Broadcast System', breadcrumb: 'Announcements', subtitle: 'Publish urgent notices, holiday schedules, and WhatsApp broadcast templates' },
  discussions: { label: 'VidyaChat · Institute Slack Channels', breadcrumb: 'VidyaChat', subtitle: 'Real-time communication across batches, faculty lounge, parent desk & student doubt channels' },
  messages: { label: 'VidyaChat · Institute Slack Channels', breadcrumb: 'VidyaChat', subtitle: 'Real-time communication across batches, faculty lounge, parent desk & student doubt channels' },
  analytics: { label: 'Institute Analytics', breadcrumb: 'Analytics', subtitle: 'Insights into attendance, test performance, exam readiness, and fee recovery' },
  reports: { label: 'Academic & Fee Reports', breadcrumb: 'Reports', subtitle: 'Download audit trails, monthly fee collection ledgers, and student rosters' },
  audit: { label: 'Audit Trail & Secure Backup', breadcrumb: 'Audit Trail', subtitle: 'Complete append-only change history with CSV export and one-click tenant backup' },
  settings: { label: 'Institute Settings', breadcrumb: 'Settings', subtitle: 'Configure institute branding, exam-prep programs, payment credentials, and communication settings' },
  subscription: { label: 'VidyaOS SaaS Subscription', breadcrumb: 'Subscription', subtitle: 'Multi-tenant isolated coaching tier, active quotas, and resource limits' },
};

const BatchMetaRow: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="flex min-w-0 items-center gap-2 text-xs">
    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[var(--fb-bg-app)] text-[var(--fb-text-secondary)]">
      {icon}
    </span>
    <span className="min-w-0">
      <span className="block text-[10px] uppercase tracking-wide text-[var(--fb-text-muted)]">{label}</span>
      <span className="block truncate font-medium text-[var(--fb-text-primary)]" title={value}>
        {value}
      </span>
    </span>
  </div>
);

export const AdminDashboard: React.FC = () => {
  const {
    currentOrg,
    allUsers,
    students,
    teachers,
    batches,
    attendanceRecords,
    invoices,
    pendingPaymentSubmissions,
    exams,
    examResults,
    announcements,
    addStudent,
    deleteStudent,
    addBatch,
    updateBatch,
    enrollStudentInBatch,
    removeStudentFromBatch,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    deduplicateTeachers,
    markAttendance,
    markBatchAllPresent,
    recordPayment,
    verifyPayment,
    rejectPayment,
    createInvoice,
    createExam,
    importExternalResults,
    createAnnouncement,
    setActiveReceiptInvoice,
    setActiveUpiModalInvoice,
    setActiveWhatsappModal,
    activeTab,
    setActiveTab,
    assignments,
    studyMaterials,
    addStudyMaterial,
    deleteStudyMaterial,
    updateOrganization,
    showToast,
    recordAudit,
    auditLogs,
    markInquiryConverted,
    studentsHasMore,
    loadMoreStudents,
    invoicesHasMore,
    loadMoreInvoices,
    attendanceHasMore,
    loadMoreAttendance,
    selectedBranchId
  } = useApp();

  const { navigate } = useRouter();
  const { currentUser, session, registerUserCredentials, linkStudentToParent } = useAuth();
  const isStaff = currentUser?.role === 'STAFF';
  const isShowcaseSession = import.meta.env.DEV && session?.loginMethod === 'demo_preset';
  // Staff see faculty salaries? No — pay stays owner/admin-only at the UI level
  // (the rules still permit staff writes per spec; this is product philosophy
  // matching the 'teachers' directory restriction).
  const STAFF_RESTRICTED_MODULES = ['teachers', 'directory', 'staffops', 'finance', 'analytics', 'reports', 'audit', 'settings', 'subscription', 'syllabus', 'rollover'];

  const currentModule = (!activeTab || activeTab === 'dashboard' || !MODULE_META[activeTab]) ? 'overview' : activeTab;
  const setCurrentModule = (tab: string) => {
    if (isStaff && STAFF_RESTRICTED_MODULES.includes(tab)) {
      showToast('Access Restricted: Front desk staff cannot access this module.', 'warning');
      return;
    }
    setActiveTab(tab);
    if (tab === 'overview' || tab === 'dashboard') {
      navigate(`/admin/${currentOrg.id}`);
    } else {
      navigate(`/admin/${currentOrg.id}/${tab}`);
    }
  };

  // Search & Filter states
  const [isSeedingDemoData, setIsSeedingDemoData] = useState<boolean>(false);
  const handleFillDemoData = async () => {
    if (isSeedingDemoData) return;
    if (isShowcaseSession) {
      const confirmed = window.confirm(
        'Restore the local sample institute data? This clears demo changes saved in this browser only and does not write to Firebase.'
      );
      if (!confirmed) return;

      try {
        resetLocalShowcaseData(window.localStorage, isShowcaseSession);
        window.location.reload();
      } catch (err: any) {
        console.error('Failed to restore local showcase data:', err);
        showToast(err?.message || 'Could not restore local showcase data.', 'error');
      }
      return;
    }

    setIsSeedingDemoData(true);
    try {
      const summary = await seedDemoDataForOrg(currentOrg.id, currentOrg.branches?.[0]?.id);
      showToast(
        `Demo data loaded: ${summary.batches} batches, ${summary.teachers} faculty, ${summary.students} students, ${summary.invoices} invoices, ${summary.exams} exams.`,
        'success'
      );
    } catch (err: any) {
      console.error('Failed to populate demo data:', err);
      showToast(err?.message || 'Could not populate demo data. Check Firestore permissions.', 'error');
    } finally {
      setIsSeedingDemoData(false);
    }
  };

  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedBatchFilter, setSelectedBatchFilter] = useState<string>('all');
  const [studentStatusFilter, setStudentStatusFilter] = useState<'all' | 'due' | 'low_attendance'>('all');
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>('all');
  const [invoiceSearch, setInvoiceSearch] = useState<string>('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'all' | 'pending' | 'overdue' | 'paid' | 'verification'>('all');
  const [teacherSearch, setTeacherSearch] = useState<string>('');
  const [teacherSubjectFilter, setTeacherSubjectFilter] = useState<string>('all');
  const [batchSearch, setBatchSearch] = useState<string>('');
  const [batchGradeFilter, setBatchGradeFilter] = useState<string>('all');
  const [attSearch, setAttSearch] = useState<string>('');

  // Modals state
  const [editingPerson, setEditingPerson] = useState<User | null>(null);
  const [showAddStudentModal, setShowAddStudentModal] = useState<boolean>(false);
  // F9 — print flows: the student whose ID card / TC modal is open.
  const [idCardStudent, setIdCardStudent] = useState<Student | null>(null);
  const [tcStudent, setTcStudent] = useState<Student | null>(null);
  // F2 conversion handoff — set when the Inquiries board asks to admit a lead.
  // handleCreateStudent consumes it to mark the inquiry joined + linked after the
  // admission succeeds.
  const [inquiryPendingConversion, setInquiryPendingConversion] = useState<Inquiry | null>(null);
  const [showBulkImportModal, setShowBulkImportModal] = useState<boolean>(false);
  const [showAddBatchModal, setShowAddBatchModal] = useState<boolean>(false);
  const [showAddTeacherModal, setShowAddTeacherModal] = useState<boolean>(false);
  // Student batch enrollment modal — the student whose roster is being managed.
  const [enrollingStudentId, setEnrollingStudentId] = useState<string | null>(null);
  const [enrollingBatchId, setEnrollingBatchId] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState<string>('');
  const [teacherEmail, setTeacherEmail] = useState<string>('');
  const [teacherPhone, setTeacherPhone] = useState<string>('');
  const [teacherPassword, setTeacherPassword] = useState<string>('');
  const [showTeacherPassword, setShowTeacherPassword] = useState<boolean>(false);
  const [teacherQualification, setTeacherQualification] = useState<string>('B.Tech / M.Sc');
  const [teacherSubject, setTeacherSubject] = useState<string>('Mathematics');
  const [teacherSalary, setTeacherSalary] = useState<number>(35000);
  const [teacherAvatar, setTeacherAvatar] = useState<string>('');
  const [showCollectFeeModal, setShowCollectFeeModal] = useState<boolean>(false);
  const [feeCelebrationTick, setFeeCelebrationTick] = useState<number>(0);
  const [showNewExamModal, setShowNewExamModal] = useState<boolean>(false);
  // F10 — new exam form fields (kind + all-India flag).
  const [examTitle, setExamTitle] = useState<string>('');
  const [examSubject, setExamSubject] = useState<string>('Mathematics');
  const [examBatchId, setExamBatchId] = useState<string>(batches[0]?.id || '');
  const [examDate, setExamDate] = useState<string>(() => getIndiaDateString());
  const [examTimeSlot, setExamTimeSlot] = useState<string>('05:00 PM - 06:30 PM');
  const [examMaxMarks, setExamMaxMarks] = useState<number>(100);
  const [examPassingMarks, setExamPassingMarks] = useState<number>(33);
  const [examKind, setExamKind] = useState<ExamKind>('mock');
  const [examIsAllIndia, setExamIsAllIndia] = useState<boolean>(true);
  // F10 — bulk all-India ranking sheet paste.
  const [airExamId, setAirExamId] = useState<string | null>(null);
  const [showImportAirModal, setShowImportAirModal] = useState<boolean>(false);
  const [airSheet, setAirSheet] = useState<string>('');
  const [showNewNoticeModal, setShowNewNoticeModal] = useState<boolean>(false);
  const [showUploadMaterialModal, setShowUploadMaterialModal] = useState<boolean>(false);
  const [materialTitle, setMaterialTitle] = useState<string>('');
  const [materialSubject, setMaterialSubject] = useState<string>('Mathematics');
  const [materialType, setMaterialType] = useState<StudyMaterial['type']>('pdf');
  const [materialChapter, setMaterialChapter] = useState<string>('');
  const [materialBatchId, setMaterialBatchId] = useState<string>(batches[0]?.id || '');
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [uploadingMaterial, setUploadingMaterial] = useState<boolean>(false);

  const [selectedInvoiceToCollect, setSelectedInvoiceToCollect] = useState<string>('');
  const [collectAmount, setCollectAmount] = useState<number>(2000);
  const [collectMethod, setCollectMethod] = useState<'Cash' | 'UPI' | 'NetBanking'>('UPI');
  const [collectUtr, setCollectUtr] = useState<string>('');
  // G5 — Razorpay payment links for the currently selected invoice.
  const [paymentLinks, setPaymentLinks] = useState<RazorpayPaymentLink[]>([]);
  const [rzpBusy, setRzpBusy] = useState<boolean>(false);

  useEffect(() => {
    if (!currentOrg?.id) return;
    const unsub = subscribeToPaymentLinks(setPaymentLinks, currentOrg.id);
    return () => unsub?.();
  }, [currentOrg?.id]);

  // F11 — raise a fresh invoice, optionally split into a dated instalment plan.
  const [showGenerateInvoiceModal, setShowGenerateInvoiceModal] = useState<boolean>(false);
  const [genStudentId, setGenStudentId] = useState<string>('');
  const [genTitle, setGenTitle] = useState<string>('');
  const [genMonthYear, setGenMonthYear] = useState<string>(() =>
    new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  );
  const [genAmount, setGenAmount] = useState<number>(6000);
  const [genDiscount, setGenDiscount] = useState<number>(0);
  const [genDueDate, setGenDueDate] = useState<string>(() => getIndiaDateString());
  const [genSplit, setGenSplit] = useState<boolean>(true);
  const [genCount, setGenCount] = useState<number>(3);
  const [genIntervalDays, setGenIntervalDays] = useState<number>(DEFAULT_INSTALLMENT_INTERVAL_DAYS);
  // F11 — per-invoice instalment timeline.
  const [installmentInvoiceId, setInstallmentInvoiceId] = useState<string | null>(null);
  const [showInstallmentsModal, setShowInstallmentsModal] = useState<boolean>(false);

  const [allottingTeacher, setAllottingTeacher] = useState<Teacher | null>(null);
  const [allottedBatchIds, setAllottedBatchIds] = useState<string[]>([]);

  // Vacate / Remove confirmation states
  const [teacherToVacate, setTeacherToVacate] = useState<Teacher | null>(null);
  const [studentToVacate, setStudentToVacate] = useState<Student | null>(null);

  const handleConfirmVacateTeacher = () => {
    if (!teacherToVacate) return;
    const t = teacherToVacate;
    batches.forEach(b => {
      if (b.teacherId === t.id) {
        updateBatch(b.id, { teacherId: '' });
      }
    });
    deleteTeacher(t.id);
    recordAudit({
      action: 'delete',
      targetType: 'teacher',
      targetId: t.id,
      summary: `Removed faculty "${t.name}" from the directory and unassigned them from active batches.`
    });
    showToast(`Faculty member "${t.name}" has been vacated and unassigned from active batches.`, 'success');
    setTeacherToVacate(null);
  };

  const handleConfirmVacateStudent = () => {
    if (!studentToVacate) return;
    const s = studentToVacate;
    deleteStudent(s.id);
    recordAudit({
      action: 'delete',
      targetType: 'student',
      targetId: s.id,
      summary: `Vacated student "${s.name}" (${s.classGrade}) and removed them from the institute roster.`
    });
    showToast(`Student "${s.name}" has been vacated and removed from institute roster.`, 'success');
    setStudentToVacate(null);
  };

  const handleCleanDuplicates = () => {
    const res = deduplicateTeachers();
    if (res.removedCount > 0) {
      showToast(`Cleaned up ${res.removedCount} duplicate faculty record(s). Merged into ${res.mergedCount} active faculty.`, 'success');
    } else {
      showToast('No duplicate faculty records found in your database. All records are unique.', 'info');
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!materialTitle.trim()) return;

    setUploadingMaterial(true);
    try {
      let downloadUrl = '#';
      let fileSize = '1.2 MB';

      if (materialFile) {
        fileSize = `${(materialFile.size / (1024 * 1024)).toFixed(1)} MB`;
        const path = `study-materials/${currentOrg.id}/${Date.now()}_${materialFile.name.replace(/\s+/g, '_')}`;
        downloadUrl = await uploadFileToStorage(path, materialFile, materialFile.type);
      }

      const createdMaterial = addStudyMaterial({
        title: materialTitle.trim(),
        subject: materialSubject,
        type: materialType,
        fileUrl: downloadUrl,
        fileSize,
        uploadedByTeacherId: teachers[0]?.id || 'teach-admin',
        chapterTopic: materialChapter.trim() || undefined,
        batchId: materialBatchId || undefined
      });

      recordAudit({
        action: 'create',
        targetType: 'material',
        targetId: createdMaterial.id,
        summary: `Uploaded study material "${materialTitle.trim()}" (${materialType}) for ${materialSubject}${materialBatchId ? ' to a batch' : ''}.`
      });

      showToast('Resource uploaded to Firebase Cloud Storage!', 'success');
      setShowUploadMaterialModal(false);
      setMaterialTitle('');
      setMaterialChapter('');
      setMaterialFile(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to upload to Cloud Storage', 'error');
    } finally {
      setUploadingMaterial(false);
    }
  };

  // F10 — schedule a test. Unit exams never carry an all-India flag.
  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    const title = examTitle.trim();
    if (!title || !examBatchId) return;
    const batch = batches.find(b => b.id === examBatchId);
    const created = createExam({
      branchId: batch?.branchId || currentOrg.branches?.[0]?.id || 'branch-1',
      batchId: examBatchId,
      title,
      subject: examSubject,
      examDate,
      timeSlot: examTimeSlot,
      maxMarks: examMaxMarks,
      passingMarks: examPassingMarks,
      status: 'upcoming',
      examKind,
      isAllIndia: examKind === 'unit' ? false : examIsAllIndia
    });
    recordAudit({
      action: 'create',
      targetType: 'exam',
      targetId: created.id,
      summary: `Scheduled ${EXAM_KIND_LABEL[examKind]} "${title}" for ${batch?.name || 'a batch'}${created.isAllIndia ? ' with all-India rank' : ''}.`
    });
    showToast(
      `${EXAM_KIND_LABEL[examKind]} scheduled${created.isAllIndia ? ' — import the ranking sheet once results are out' : ''}.`,
      'success'
    );
    setShowNewExamModal(false);
    setExamTitle('');
  };

  // F10 — paste an external ranking sheet and publish all-India ranks.
  const parsedAirSheet = useMemo(
    () => (showImportAirModal ? parseExternalRankSheet(airSheet, students) : { rows: [], errors: [] }),
    [showImportAirModal, airSheet, students]
  );

  const handleImportAir = (e: React.FormEvent) => {
    e.preventDefault();
    if (!airExamId) return;
    const { rows, errors } = parseExternalRankSheet(airSheet, students);
    if (rows.length === 0) {
      showToast(errors[0] || 'No valid rank rows found in the pasted sheet.', 'warning');
      return;
    }
    const { updated, created } = importExternalResults(airExamId, rows);
    recordAudit({
      action: 'update',
      targetType: 'exam',
      targetId: airExamId,
      summary: `Imported all-India ranks for ${updated + created} student(s)${errors.length ? `, ${errors.length} line(s) skipped` : ''}.`
    });
    showToast(
      `AIR published — ${updated + created} student(s) updated.${errors.length ? ` ${errors.length} line(s) skipped.` : ''}`,
      errors.length ? 'warning' : 'success'
    );
    setShowImportAirModal(false);
    setAirExamId(null);
    setAirSheet('');
  };

  // Attendance state
  const [attDate, setAttDate] = useState<string>(() => getIndiaDateString());
  const [attBatchId, setAttBatchId] = useState<string>(batches[0]?.id || '');

  useEffect(() => {
    if ((!attBatchId || !batches.find(b => b.id === attBatchId)) && batches.length > 0) {
      setAttBatchId(batches[0].id);
    }
  }, [batches, attBatchId]);

  // New student form state
  const [stName, setStName] = useState<string>('');
  const [stAvatar, setStAvatar] = useState<string>('');
  const [stClass, setStClass] = useState<string>('Class 10');
  const [stBoard, setStBoard] = useState<IndianBoard>('Board level');
  const [stSchool, setStSchool] = useState<string>('');
  const [stPhone, setStPhone] = useState<string>('');
  const [stFather, setStFather] = useState<string>('');
  const [stBatchIds, setStBatchIds] = useState<string[]>([]);
  // Student identity + optional login credentials. Logins are keyed on the 10-digit
  // mobile number, so the student needs a number of their own — reusing the
  // parent's would make both Firebase accounts collide.
  const [stStudentPhone, setStStudentPhone] = useState<string>('');
  const [stEmail, setStEmail] = useState<string>('');
  const [stGender, setStGender] = useState<'' | 'Male' | 'Female' | 'Other'>('');
  const [stStudentPassword, setStStudentPassword] = useState<string>('');
  const [stParentPassword, setStParentPassword] = useState<string>('');
  const [showStudentPassword, setShowStudentPassword] = useState<boolean>(false);
  const [showParentPassword, setShowParentPassword] = useState<boolean>(false);
  const [isAdmitting, setIsAdmitting] = useState<boolean>(false);

  // New batch form state
  const [batchName, setBatchName] = useState<string>('');
  const [batchSubject, setBatchSubject] = useState<string>('Mathematics');
  const [batchClassGrade, setBatchClassGrade] = useState<string>('Class 10');
  const [batchTeacherId, setBatchTeacherId] = useState<string>(teachers[0]?.id || '');
  const [batchTeacherIds, setBatchTeacherIds] = useState<string[]>([]);
  const [batchRoom, setBatchRoom] = useState<string>('Room 1');
  const [batchTime, setBatchTime] = useState<string>('05:00 PM - 06:30 PM');
  const [batchFee, setBatchFee] = useState<number>(2000);

  // New Notice state
  const [noticeTitle, setNoticeTitle] = useState<string>('');
  const [noticeContent, setNoticeContent] = useState<string>('');
  const [noticeAudience, setNoticeAudience] = useState<'all' | 'parents' | 'students' | 'teachers'>('parents');
  const [noticeImageUrl, setNoticeImageUrl] = useState<string>('');

  // Center Fee Counter UPI Settings state
  const [upiSettingsId, setUpiSettingsId] = useState<string>(currentOrg?.upiId || '');
  const [upiMerchantName, setUpiMerchantName] = useState<string>(currentOrg?.upiMerchantName || currentOrg?.name || '');
  const [isSavingUpi, setIsSavingUpi] = useState<boolean>(false);
  const [upiSaveSuccess, setUpiSaveSuccess] = useState<boolean>(false);

  // Center Profile Settings state
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [profileName, setProfileName] = useState<string>(currentOrg?.name || '');
  const [profileTagline, setProfileTagline] = useState<string>(currentOrg?.tagline || '');
  const [profileOwnerName, setProfileOwnerName] = useState<string>(currentOrg?.ownerName || '');
  const [profilePhone, setProfilePhone] = useState<string>(currentOrg?.phone || '');
  const [profileEmail, setProfileEmail] = useState<string>(currentOrg?.email || '');
  const [profileAddress, setProfileAddress] = useState<string>(currentOrg?.address || '');
  const [profileCity, setProfileCity] = useState<string>(currentOrg?.city || '');
  const [profileState, setProfileState] = useState<string>(currentOrg?.state || '');
  const [profileLogoText, setProfileLogoText] = useState<string>(currentOrg?.logoText || '');
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  useEffect(() => {
    if (currentOrg) {
      setUpiSettingsId(currentOrg.upiId || '');
      setUpiMerchantName(currentOrg.upiMerchantName || currentOrg.name || '');
      setProfileName(currentOrg.name || '');
      setProfileTagline(currentOrg.tagline || '');
      setProfileOwnerName(currentOrg.ownerName || '');
      setProfilePhone(currentOrg.phone || '');
      setProfileEmail(currentOrg.email || '');
      setProfileAddress(currentOrg.address || '');
      setProfileCity(currentOrg.city || '');
      setProfileState(currentOrg.state || '');
      setProfileLogoText(currentOrg.logoText || '');
    }
  }, [currentOrg]);

  const handleCancelProfileEdit = () => {
    if (currentOrg) {
      setProfileName(currentOrg.name || '');
      setProfileTagline(currentOrg.tagline || '');
      setProfileOwnerName(currentOrg.ownerName || '');
      setProfilePhone(currentOrg.phone || '');
      setProfileEmail(currentOrg.email || '');
      setProfileAddress(currentOrg.address || '');
      setProfileCity(currentOrg.city || '');
      setProfileState(currentOrg.state || '');
      setProfileLogoText(currentOrg.logoText || '');
    }
    setIsEditingProfile(false);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = profileName.trim();
    const cleanOwner = profileOwnerName.trim();
    const cleanPhone = profilePhone.trim();

    if (!cleanName) {
      showToast('Please enter the institute display name', 'error');
      return;
    }
    if (!cleanOwner) {
      showToast('Please enter the director / center owner name', 'error');
      return;
    }
    if (!cleanPhone) {
      showToast('Please enter the contact phone / WhatsApp number', 'error');
      return;
    }

    setIsSavingProfile(true);
    updateOrganization(currentOrg.id, {
      name: cleanName,
      tagline: profileTagline.trim(),
      ownerName: cleanOwner,
      phone: cleanPhone,
      email: profileEmail.trim(),
      address: profileAddress.trim(),
      city: profileCity.trim(),
      state: profileState.trim(),
      logoText: (profileLogoText.trim() || cleanName.slice(0, 4)).toUpperCase()
    });

    recordAudit({
      action: 'update',
      targetType: 'settings',
      targetId: currentOrg.id,
      summary: `Updated institute profile (name → "${cleanName}", owner → "${cleanOwner}", phone → ${cleanPhone}).`
    });

    setTimeout(() => {
      setIsSavingProfile(false);
      setIsEditingProfile(false);
      showToast('Institute profile updated successfully!', 'success');
    }, 400);
  };

  const handleSaveUpiSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUpi = upiSettingsId.trim();
    if (!cleanUpi) {
      showToast('Please enter a valid UPI ID (e.g. coaching@okaxis or 9876543210@paytm)', 'error');
      return;
    }

    setIsSavingUpi(true);
    updateOrganization(currentOrg.id, {
      upiId: cleanUpi,
      upiMerchantName: upiMerchantName.trim() || currentOrg.name
    });

    recordAudit({
      action: 'update',
      targetType: 'settings',
      targetId: currentOrg.id,
      summary: `Updated desk UPI ID to ${cleanUpi} (merchant: ${upiMerchantName.trim() || currentOrg.name}).`
    });

    setTimeout(() => {
      setIsSavingUpi(false);
      setUpiSaveSuccess(true);
      showToast('Center Fee Counter UPI ID updated successfully in Firestore!', 'success');
      setTimeout(() => setUpiSaveSuccess(false), 3000);
    }, 400);
  };

  // Calculations
  const totalStudents = students.length;
  const activeBatchesCount = batches.filter(b => b.status === 'active').length;
  const totalCollectedFees = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  const totalNetFees = invoices.reduce((sum, inv) => sum + inv.netAmount, 0);
  const totalPendingFees = totalNetFees - totalCollectedFees;
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const todayAttendance = attendanceRecords.filter(a => a.date === todayStr || a.date === attDate);
  const todayPresent = todayAttendance.filter(a => a.status === 'present' || a.status === 'late').length;
  const todayAttendancePct = todayAttendance.length > 0 ? Math.round((todayPresent / todayAttendance.length) * 100) : 0;

  const todayBatch = batches[0];
  const pendingInvoices = invoices.filter(i => i.status !== 'paid');
  const topDueInvoice = pendingInvoices[0];
  const topDueStudent = topDueInvoice ? students.find(s => s.id === topDueInvoice.studentId) : null;
  const lastPaidInvoice = invoices.find(i => i.payments && i.payments.length > 0) || invoices[0];
  const recentActivity = useMemo(
    () =>
      [...auditLogs]
        .filter(log => !log.orgId || log.orgId === currentOrg.id)
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 3),
    [auditLogs, currentOrg.id]
  );

  const getStudentDueAmount = useCallback((studentId: string): number => {
    return invoices
      .filter(inv => inv.studentId === studentId && inv.status !== 'paid')
      .reduce((sum, inv) => sum + Math.max(0, (inv.netAmount ?? 0) - (inv.paidAmount ?? 0)), 0);
  }, [invoices]);

  const getStudentAttendanceRate = useCallback((studentId: string): number | null => {
    const sAtt = attendanceRecords.filter(a => a.studentId === studentId);
    if (sAtt.length === 0) return null;
    const pCount = sAtt.filter(a => a.status === 'present' || a.status === 'late').length;
    return Math.round((pCount / sAtt.length) * 100);
  }, [attendanceRecords]);

  const availableClassGrades = useMemo(() => {
    const grades = new Set<string>();
    students.forEach(s => {
      if (s.classGrade) grades.add(s.classGrade);
    });
    return Array.from(grades).sort();
  }, [students]);

  // Filtered Students with Grade & Status filtering
  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    return students.filter(s => {
      const matchesSearch = !query ||
        s.name.toLowerCase().includes(query) ||
        s.enrollmentNo.toLowerCase().includes(query) ||
        s.phone.includes(query) ||
        (s.rollNo && s.rollNo.toLowerCase().includes(query)) ||
        (s.integerId && String(s.integerId) === query) ||
        (s.integerId && `student #${s.integerId}`.toLowerCase().includes(query));
      const matchesBatch = selectedBatchFilter === 'all' || s.batchIds.includes(selectedBatchFilter);
      const matchesGrade = selectedGradeFilter === 'all' || s.classGrade === selectedGradeFilter;
      
      let matchesStatus = true;
      if (studentStatusFilter === 'due') {
        matchesStatus = getStudentDueAmount(s.id) > 0;
      } else if (studentStatusFilter === 'low_attendance') {
        const rate = getStudentAttendanceRate(s.id);
        matchesStatus = rate !== null && rate < 75;
      }
      return matchesSearch && matchesBatch && matchesGrade && matchesStatus;
    });
  }, [students, studentSearch, selectedBatchFilter, selectedGradeFilter, studentStatusFilter, getStudentDueAmount, getStudentAttendanceRate]);

  const filteredInvoices = useMemo(() => {
    const query = invoiceSearch.trim().toLowerCase();
    return invoices.filter(invoice => {
      const student = students.find(s => s.id === invoice.studentId);
      const matchesQuery = !query ||
        invoice.invoiceNo.toLowerCase().includes(query) ||
        invoice.monthYear.toLowerCase().includes(query) ||
        (student?.name.toLowerCase().includes(query) ?? false) ||
        (student?.rollNo && student.rollNo.toLowerCase().includes(query));
      
      let matchesStatus = true;
      const dueDate = nextPaymentDueDate(invoice);
      const isOverdue = invoice.status !== 'paid' && dueDate < todayStr;
      const reportedPending = pendingPaymentSubmissions.some(
        sub => sub.invoiceId === invoice.id && sub.status === 'pending_verification'
      );
      
      if (invoiceStatusFilter === 'pending') {
        matchesStatus = invoice.status === 'pending' || invoice.status === 'partially_paid';
      } else if (invoiceStatusFilter === 'overdue') {
        matchesStatus = isOverdue || invoice.status === 'overdue';
      } else if (invoiceStatusFilter === 'paid') {
        matchesStatus = invoice.status === 'paid';
      } else if (invoiceStatusFilter === 'verification') {
        matchesStatus = reportedPending;
      }
      return matchesQuery && matchesStatus;
    });
  }, [invoices, invoiceSearch, invoiceStatusFilter, students, todayStr, pendingPaymentSubmissions]);

  const overdueInvoices = useMemo(() => {
    return invoices.filter(inv => {
      if (inv.status === 'paid') return false;
      const due = nextPaymentDueDate(inv);
      const balance = (inv.netAmount ?? 0) - (inv.paidAmount ?? 0);
      return balance > 0 && (inv.status === 'overdue' || (due && due < todayStr));
    });
  }, [invoices, todayStr]);

  const getDaysOverdue = useCallback((dueDate: string): number => {
    if (!dueDate || dueDate >= todayStr) return 0;
    const diff = new Date(todayStr).getTime() - new Date(dueDate).getTime();
    return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
  }, [todayStr]);

  const [overdueSeverity, setOverdueSeverity] = useState<'all' | 'week' | 'fortnight' | 'critical'>('all');

  const overdueBreakdown = useMemo(() => {
    let weekCount = 0;
    let fortnightCount = 0;
    let criticalCount = 0;
    overdueInvoices.forEach(inv => {
      const due = nextPaymentDueDate(inv);
      const days = getDaysOverdue(due);
      if (days <= 7) weekCount++;
      else if (days <= 14) fortnightCount++;
      else criticalCount++;
    });
    return {
      all: overdueInvoices.length,
      week: weekCount,
      fortnight: fortnightCount,
      critical: criticalCount
    };
  }, [overdueInvoices, getDaysOverdue]);

  const filteredOverdueInvoices = useMemo(() => {
    return overdueInvoices.filter(inv => {
      if (overdueSeverity === 'all') return true;
      const due = nextPaymentDueDate(inv);
      const days = getDaysOverdue(due);
      if (overdueSeverity === 'week') return days <= 7;
      if (overdueSeverity === 'fortnight') return days >= 8 && days <= 14;
      if (overdueSeverity === 'critical') return days >= 15;
      return true;
    });
  }, [overdueInvoices, overdueSeverity, getDaysOverdue]);

  const handleExportOverdueCsv = useCallback(() => {
    if (overdueInvoices.length === 0) {
      showToast('No overdue fee records to export.', 'info');
      return;
    }
    const headers = [
      'Student Name',
      'Roll Number',
      'Class / Grade',
      'Father / Guardian Name',
      'Contact Phone',
      'Invoice No',
      'Due Date',
      'Days Overdue',
      'Net Fee (INR)',
      'Paid Fee (INR)',
      'Overdue Balance (INR)'
    ];

    const rows = overdueInvoices.map(inv => {
      const student = students.find(s => s.id === inv.studentId);
      const balance = Math.max(0, (inv.netAmount ?? 0) - (inv.paidAmount ?? 0));
      const due = nextPaymentDueDate(inv);
      const days = getDaysOverdue(due);
      const phone = student?.guardian.fatherPhone || student?.phone || '';
      return [
        `"${(student?.name || 'Student').replace(/"/g, '""')}"`,
        `"${(student?.rollNo || '').replace(/"/g, '""')}"`,
        `"${(student?.classGrade || '').replace(/"/g, '""')}"`,
        `"${(student?.guardian.fatherName || '').replace(/"/g, '""')}"`,
        `"${phone.replace(/"/g, '""')}"`,
        `"${(inv.invoiceNo || '').replace(/"/g, '""')}"`,
        `"${due}"`,
        days,
        inv.netAmount ?? 0,
        inv.paidAmount ?? 0,
        balance
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `overdue-fee-defaulters-${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`✓ Exported ${overdueInvoices.length} overdue defaulter records to CSV`, 'success');
  }, [overdueInvoices, students, todayStr, getDaysOverdue, showToast]);

  // Faculty filtering & stats
  const availableTeacherSubjects = useMemo(() => {
    const set = new Set<string>();
    teachers.forEach(t => {
      t.subjects?.forEach(s => {
        const clean = s?.trim();
        if (clean) set.add(clean);
      });
    });
    return Array.from(set).sort();
  }, [teachers]);

  const filteredTeachers = useMemo(() => {
    return teachers.filter(t => {
      const q = teacherSearch.trim().toLowerCase();
      const matchesSearch = !q ||
        t.name.toLowerCase().includes(q) ||
        (t.phone && t.phone.toLowerCase().includes(q)) ||
        (t.email && t.email.toLowerCase().includes(q)) ||
        (t.qualification && t.qualification.toLowerCase().includes(q)) ||
        (t.integerId && String(t.integerId) === q) ||
        (t.integerId && `faculty #${t.integerId}`.toLowerCase().includes(q)) ||
        t.subjects?.some(s => s.toLowerCase().includes(q));

      const matchesSubject = teacherSubjectFilter === 'all' ||
        t.subjects?.some(s => s.toLowerCase() === teacherSubjectFilter.toLowerCase());

      return matchesSearch && matchesSubject;
    });
  }, [teachers, teacherSearch, teacherSubjectFilter]);

  const teacherAssignedBatchCount = useMemo(() => {
    const set = new Set<string>();
    teachers.forEach(t => {
      (t.assignedBatchIds || []).forEach(bId => {
        if (bId) set.add(bId);
      });
    });
    return set.size;
  }, [teachers]);

  // Batch filtering & capacity metrics
  const availableBatchGrades = useMemo(() => {
    const set = new Set<string>();
    batches.forEach(b => {
      const g = b.classGrade?.trim();
      if (g) set.add(g);
    });
    return Array.from(set).sort();
  }, [batches]);

  const filteredBatches = useMemo(() => {
    return batches.filter(b => {
      const q = batchSearch.trim().toLowerCase();
      const matchesSearch = !q ||
        b.name.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q) ||
        (b.classroom && b.classroom.toLowerCase().includes(q));
      const matchesGrade = batchGradeFilter === 'all' ||
        b.classGrade?.toLowerCase() === batchGradeFilter.toLowerCase();
      return matchesSearch && matchesGrade;
    });
  }, [batches, batchSearch, batchGradeFilter]);

  const batchTotalEnrolled = useMemo(() => {
    return batches.reduce((sum, b) => sum + (b.studentIds?.length || 0), 0);
  }, [batches]);

  const batchTotalCapacity = useMemo(() => {
    return batches.reduce((sum, b) => sum + (b.capacity || 0), 0);
  }, [batches]);

  // Attendance live helpers
  const batchEnrolledStudents = useMemo(() => {
    const b = batches.find(x => x.id === attBatchId);
    if (!b) return [];
    return students.filter(s => b.studentIds.includes(s.id));
  }, [batches, attBatchId, students]);

  const filteredAttStudents = useMemo(() => {
    const q = attSearch.trim().toLowerCase();
    if (!q) return batchEnrolledStudents;
    return batchEnrolledStudents.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.rollNo?.toLowerCase().includes(q) ||
      s.guardian?.fatherPhone?.includes(q)
    );
  }, [batchEnrolledStudents, attSearch]);

  const attSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let unmarked = 0;
    batchEnrolledStudents.forEach(s => {
      const rec = attendanceRecords.find(
        a => a.batchId === attBatchId && a.studentId === s.id && a.date === attDate
      );
      if (!rec) {
        unmarked++;
      } else if (rec.status === 'present') {
        present++;
      } else if (rec.status === 'absent') {
        absent++;
      } else if (rec.status === 'late') {
        late++;
      }
    });
    return { present, absent, late, unmarked, total: batchEnrolledStudents.length };
  }, [batchEnrolledStudents, attendanceRecords, attBatchId, attDate]);

  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const formattedTodayDate = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }, []);

  const resetStudentForm = () => {
    setStName('');
    setStAvatar('');
    setStFather('');
    setStSchool('');
    setStPhone('');
    setStStudentPhone('');
    setStEmail('');
    setStGender('');
    setStStudentPassword('');
    setStParentPassword('');
    setShowStudentPassword(false);
    setShowParentPassword(false);
    setStBatchIds([]);
  };

  // F2 — a lead from the Inquiries board is being admitted. Pre-fill the standard
  // admission form with the details we already captured (name / parent phone /
  // class / board / interested batches), then let the existing flow provision
  // the student + optional logins. The inquiry is marked 'joined' only after the
  // admission actually succeeds (see handleCreateStudent).
  const handleConvertInquiry = (inquiry: Inquiry) => {
    setInquiryPendingConversion(inquiry);
    setStName(inquiry.name);
    const phoneDigits = inquiry.phone.replace(/[^0-9]/g, '').slice(-10);
    setStPhone(phoneDigits || inquiry.phone);
    setStClass(inquiry.classGrade || 'Class 10');
    setStBoard((inquiry.board || 'Board level') as IndianBoard);
    const interestedBatchIds = inquiry.interestedBatchIds?.filter(id => batches.some(b => b.id === id)) || [];
    setStBatchIds(interestedBatchIds.length > 0 ? interestedBatchIds : (batches[0]?.id ? [batches[0].id] : []));
    setStSchool('');
    setStFather('');
    setStGender('');
    setStStudentPhone('');
    setStEmail('');
    setStStudentPassword('');
    setStParentPassword('');
    setShowStudentPassword(false);
    setShowParentPassword(false);
    setShowAddStudentModal(true);
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stName.trim() || !stGender) return;

    // Free-tier cap gate — enforce before any auth account is provisioned so we
    // never strand an orphaned login behind an over-cap admission.
    const admitEnt = resolveEntitlements(currentOrg);
    const curCount = students.filter(s => s.orgId === currentOrg.id).length;
    if (!withinStudentCap(admitEnt, curCount)) {
      showToast(
        `Student limit reached (${admitEnt.maxStudents}). Add the Growth or Cloud Pro SKU to admit more students.`,
        'error'
      );
      setShowAddStudentModal(false);
      setCurrentModule('subscription');
      return;
    }

    const studentDigits = stStudentPhone.replace(/[^0-9]/g, '').slice(-10);
    const parentDigits = stPhone.replace(/[^0-9]/g, '').slice(-10);
    const studentPassword = stStudentPassword.trim();
    const parentPassword = stParentPassword.trim();
    const guardianName = stFather.trim();

    if (studentPassword && studentDigits.length !== 10) {
      showToast('Enter a 10-digit student mobile number to create a student login.', 'error');
      return;
    }
    if (parentPassword && parentDigits.length !== 10) {
      showToast('Enter a 10-digit parent mobile number to create a parent login.', 'error');
      return;
    }
    if (parentPassword && !guardianName) {
      showToast('Enter the guardian name before creating a parent login.', 'error');
      return;
    }
    if (studentDigits && parentDigits && studentDigits === parentDigits) {
      showToast('Student and parent mobile numbers must differ — login accounts are keyed on mobile number.', 'error');
      return;
    }

    setIsAdmitting(true);
    try {
      // Step 1: provision Firebase Auth accounts. Done before the student record so
      // the guardian link can be written in a single pass afterwards.
      //
      // The two accounts are treated independently: if the parent login fails, the
      // admission still goes ahead. Aborting here would strand an Auth account with
      // no student record behind it, and that mobile number would then be taken by
      // an account nobody can use.
      let studentAuthUid: string | undefined;
      let parentAuthUid: string | undefined;
      let parentLoginError: string | undefined;
      const describeCredError = (credErr: unknown) => {
        const msg = credErr instanceof Error ? credErr.message : String(credErr);
        if (msg.includes('8 characters')) return 'Login passwords must be at least 8 characters long.';
        if (msg.includes('10-digit')) return 'Please enter a valid 10-digit mobile number.';
        return `Could not create login: ${msg}`;
      };

      if (studentPassword) {
        try {
          studentAuthUid = await registerUserCredentials(
            studentDigits, studentPassword, 'STUDENT', stName.trim(), '', currentOrg.id
          );
        } catch (credErr: unknown) {
          // Nothing has been written yet, so it is safe to stop here.
          showToast(describeCredError(credErr), 'error');
          return;
        }
      }
      if (parentPassword) {
        try {
          parentAuthUid = await registerUserCredentials(
            parentDigits, parentPassword, 'PARENT', guardianName, '', currentOrg.id
          );
        } catch (credErr: unknown) {
          parentLoginError = describeCredError(credErr);
        }
      }

      // Step 2: create the student record. Fields the admission form does not collect
      // stay empty rather than being filled with placeholder people/places.
      const orgStudents = students.filter(s => s.orgId === currentOrg.id);
      const nextStudentIntegerId = orgStudents.reduce((max, s) => {
        const val = s.integerId || (s.rollNo && /^\d+$/.test(s.rollNo) ? parseInt(s.rollNo, 10) : 0);
        return Math.max(max, val || 0);
      }, 0) + 1;

      const newStudent = addStudent({
        branchId: currentOrg.branches[0]?.id || 'branch-1',
        integerId: nextStudentIntegerId,
        rollNo: String(nextStudentIntegerId),
        name: stName.trim(),
        gender: stGender,
        classGrade: stClass,
        board: stBoard,
        schoolName: stSchool.trim(),
        dateOfBirth: '',
        admissionDate: new Date().toISOString().split('T')[0],
        phone: studentDigits ? `+91 ${studentDigits}` : stPhone,
        email: stEmail.trim().toLowerCase() || undefined,
        address: '',
        avatar: stAvatar.trim() || undefined,
        batchIds: stBatchIds,
        userId: studentAuthUid,
        guardian: {
          fatherName: guardianName || '',
          fatherPhone: stPhone.trim(),
          parentUserId: parentAuthUid || ''
        },
        status: 'active'
      });

      // Step 2b: if a Gmail/email was provided, register an invite so the student can sign in via Google Sign-In.
      if (stEmail.trim().includes('@')) {
        void persistEmailInvite({
          email: stEmail.trim().toLowerCase(),
          orgId: currentOrg.id,
          role: 'STUDENT',
          memberId: newStudent.id,
          name: newStudent.name,
          phone: newStudent.phone,
          branchId: newStudent.branchId,
          createdAt: new Date().toISOString()
        });
      }

      // Step 3: backfill the parent profile with this child's id.
      if (parentAuthUid) {
        try {
          await linkStudentToParent(parentAuthUid, newStudent.id);
        } catch (linkErr) {
          console.warn('Parent/child link could not be saved:', linkErr);
          showToast('Student admitted, but the parent portal link failed to save — the parent will see an empty dashboard.', 'warning');
        }
      }

      recordAudit({
        action: 'create',
        targetType: 'student',
        targetId: newStudent.id,
        summary: `Admitted ${newStudent.name} (${stClass}, ${stBatchIds.length} batch allocation${stBatchIds.length === 1 ? '' : 's'})${studentAuthUid ? ' with a student login.' : '.'}`
      });

      // F2 — admission started from the Inquiries board: close the loop on the
      // lead — status 'joined' + convertedStudentId + a conversion note.
      if (inquiryPendingConversion) {
        markInquiryConverted(inquiryPendingConversion.id, newStudent.id, newStudent.name);
        recordAudit({
          action: 'verify',
          targetType: 'inquiry',
          targetId: inquiryPendingConversion.id,
          summary: `Admitted lead ${inquiryPendingConversion.name} (${inquiryPendingConversion.phone}) as student ${newStudent.name} — pipeline completed.`
        });
        setInquiryPendingConversion(null);
      }

      setShowAddStudentModal(false);
      resetStudentForm();
      if (parentLoginError) {
        showToast(
          `✓ "${newStudent.name}" admitted, but the parent login was not created — ${parentLoginError}`,
          'warning'
        );
      } else {
        showToast(
          studentAuthUid
            ? `✓ "${newStudent.name}" admitted with a student login.`
            : `✓ "${newStudent.name}" admitted.`,
          'success'
        );
      }
    } catch (capErr) {
      // Defensive backstop for the free-tier cap (the pre-check above normally
      // catches it earlier with a nicer paywall message).
      const msg = capErr instanceof Error && capErr.message.startsWith('STUDENT_CAP_REACHED') ? capErr.message : '';
      if (msg) {
        showToast(msg.split(':').slice(1).join(' '), 'error');
        setShowAddStudentModal(false);
        setCurrentModule('subscription');
      } else {
        throw capErr;
      }
    } finally {
      setIsAdmitting(false);
    }
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchName.trim()) return;

    const assignedTeachers = Array.from(new Set([
      ...(batchTeacherIds.length > 0 ? batchTeacherIds : [batchTeacherId || teachers[0]?.id || ''])
    ].filter(Boolean)));
    const primaryTeacherId = assignedTeachers[0] || '';

    const newBatch = addBatch({
      branchId: currentOrg.branches[0]?.id || 'branch-1',
      name: batchName,
      subject: batchSubject,
      classGrade: batchClassGrade,
      teacherId: primaryTeacherId,
      teacherIds: assignedTeachers,
      classroom: batchRoom,
      scheduleDays: ['Mon', 'Wed', 'Fri'],
      timeSlot: batchTime,
      capacity: 30,
      studentIds: [],
      feeAmountMonthly: batchFee,
      academicYear: '2026-2027',
      status: 'active'
    });

    recordAudit({
      action: 'create',
      targetType: 'batch',
      targetId: newBatch.id,
      summary: `Created batch "${batchName}" (${batchSubject}, ${batchClassGrade}) with monthly fee ₹${batchFee.toLocaleString('en-IN')} in ${batchRoom}.`
    });

    setShowAddBatchModal(false);
    setBatchName('');
    setBatchTeacherIds([]);
  };

  const handlePublishStorefront = async () => {
    const slug = (currentOrg.slug || currentOrg.id).trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
    try {
      await persistPublicCenterProfile({
        slug,
        orgId: currentOrg.id,
        name: currentOrg.name,
        tagline: currentOrg.tagline || 'Coaching & Exam Preparation',
        logoText: currentOrg.logoText || currentOrg.name.slice(0, 3).toUpperCase(),
        logoUrl: currentOrg.logoUrl,
        brandColor: currentOrg.brandColor,
        heroTitle: currentOrg.heroTitle || currentOrg.name,
        heroSubtitle: currentOrg.heroSubtitle || currentOrg.tagline,
        city: currentOrg.city || 'India',
        state: currentOrg.state || '',
        phone: currentOrg.phone,
        batches: batches
          .filter(b => b.status === 'active')
          .slice(0, 40)
          .map(b => {
            const tIds = Array.from(new Set([b.teacherId, ...(b.teacherIds || [])].filter(Boolean)));
            const teacherNames = tIds
              .map(id => teachers.find(t => t.id === id)?.name)
              .filter((n): n is string => Boolean(n));
            return {
              id: b.id,
              name: b.name,
              subject: b.subject,
              classGrade: b.classGrade,
              scheduleDays: b.scheduleDays,
              timeSlot: b.timeSlot,
              feeAmountMonthly: b.feeAmountMonthly,
              teacherNames
            };
          }),
        teachers: teachers
          .filter(t => t.status === 'active')
          .slice(0, 40)
          .map(t => ({
            id: t.id,
            name: t.name,
            qualification: t.qualification,
            subjects: t.subjects || []
          })),
        updatedAt: new Date().toISOString()
      });
      showToast(`Public site published at /c/${slug}`, 'success');
      window.open(`/c/${slug}`, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      console.error('Failed to publish public site:', err);
      showToast(err?.message || 'Could not publish public site.', 'error');
    }
  };

  /**
   * Toggle a student's enrolment in one batch from the admin roster manager.
   * Delegates to the shared roster-sync path in StudentContext, which keeps
   * `student.batchIds` and `batch.studentIds` in lockstep before it returns.
   */
  const handleToggleStudentBatch = async (studentId: string, batchId: string) => {
    const enrolled = students.find(s => s.id === studentId)?.batchIds.includes(batchId) || false;
    setEnrollingBatchId(batchId);
    try {
      const result = enrolled
        ? await removeStudentFromBatch(studentId, batchId)
        : await enrollStudentInBatch(studentId, batchId);
      if (result.ok) {
        showToast(
          enrolled ? 'Student removed from the batch.' : 'Student enrolled in the batch.',
          'success'
        );
        const student = students.find(s => s.id === studentId);
        const batch = batches.find(b => b.id === batchId);
        recordAudit({
          action: 'update',
          targetType: 'batch',
          targetId: batchId,
          summary: enrolled
            ? `Removed ${student?.name || 'student'} from batch "${batch?.name || batchId}" (roster sync).`
            : `Enrolled ${student?.name || 'student'} into batch "${batch?.name || batchId}" (roster sync).`
        });
      } else {
        showToast(result.error, 'error');
      }
    } finally {
      setEnrollingBatchId(null);
    }
  };

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherName.trim()) return;

    const cleanDigits = teacherPhone.replace(/[^0-9]/g, '').slice(-10);
    if (!cleanDigits || cleanDigits.length < 10) {
      showToast('Please enter a valid 10-digit mobile number', 'error');
      return;
    }

    // Check if faculty with this mobile number already exists in current coaching center
    const existingTeacher = teachers.find(t =>
      t.orgId === currentOrg.id &&
      t.phone.replace(/[^0-9]/g, '').slice(-10) === cleanDigits
    );

    if (existingTeacher) {
      showToast(`A faculty member with mobile +91 ${cleanDigits} already exists (${existingTeacher.name}).`, 'info');
      setShowAddTeacherModal(false);
      setTeacherName('');
      setTeacherPhone('');
      setTeacherEmail('');
      return;
    }

    const assignedPassword = teacherPassword.trim();
    const rawTeacherEmail = teacherEmail.trim().toLowerCase();
    if (!assignedPassword && !rawTeacherEmail.includes('@')) {
      showToast('Provide either a login password (8+ chars) or a valid Gmail address for Google Sign-In.', 'error');
      return;
    }
    if (assignedPassword && assignedPassword.length < 8) {
      showToast('Faculty password must be at least 8 characters long.', 'error');
      return;
    }
    const assignedEmail = rawTeacherEmail || `${teacherName.toLowerCase().replace(/\s+/g, '.')}@${currentOrg.slug || currentOrg.id}.in`;

    // Step 1: Provision Firebase Auth account + Firestore user profile if password is provided.
    let authUid = '';
    if (assignedPassword) {
      try {
        authUid = await registerUserCredentials(
          cleanDigits,
          assignedPassword,
          'TEACHER',
          teacherName.trim(),
          assignedEmail,
          currentOrg.id
        );
      } catch (credErr: any) {
        const errMsg = credErr instanceof Error ? credErr.message : String(credErr);
        if (errMsg.includes('mobile number already exists')) {
          showToast(`An authentication account with mobile +91 ${cleanDigits} already exists. If this teacher was previously registered, they can log in directly. Otherwise, ask them to reset their password.`, 'error');
        } else if (errMsg.includes('10-digit')) {
          showToast('Please enter a valid 10-digit mobile number for the faculty member.', 'error');
        } else if (errMsg.includes('8 characters')) {
          showToast('The faculty password must be at least 8 characters long.', 'error');
        } else {
          showToast(`Could not create faculty account: ${errMsg}`, 'error');
        }
        return;
      }
    }

    // Step 2: Create teacher profile document in the teachers collection.
    const newTeacher = addTeacher({
      branchId: currentOrg.branches[0]?.id || 'branch-1',
      userId: authUid,
      name: teacherName.trim(),
      phone: `+91 ${cleanDigits}`,
      email: assignedEmail,
      qualification: teacherQualification.trim() || 'Graduate / Subject Specialist',
      subjects: teacherSubject.split(',').map(s => s.trim()).filter(Boolean),
      salary: teacherSalary || 35000,
      assignedBatchIds: [], // Admin assigns batches separately
      avatar: teacherAvatar.trim() || undefined,
      status: 'active'
    });

    if (rawTeacherEmail.includes('@')) {
      void persistEmailInvite({
        email: rawTeacherEmail,
        orgId: currentOrg.id,
        role: 'TEACHER',
        memberId: newTeacher.id,
        name: newTeacher.name,
        phone: newTeacher.phone,
        branchId: newTeacher.branchId,
        subjects: newTeacher.subjects,
        createdAt: new Date().toISOString()
      });
    }

    recordAudit({
      action: 'create',
      targetType: 'teacher',
      targetId: newTeacher.id,
      summary: `Added faculty ${teacherName.trim()} (${assignedEmail}) with monthly salary ₹${(teacherSalary || 35000).toLocaleString('en-IN')}.`
    });

    setShowAddTeacherModal(false);
    setTeacherName('');
    setTeacherAvatar('');
    setTeacherEmail('');
    setTeacherPhone('');
    setTeacherPassword('');
    showToast(`✓ Faculty "${teacherName}" added! They can sign in via Mobile (+91 ${cleanDigits}) & Password.`, 'success');
  };

  // G5 — active payment link for the invoice being collected.
  const activePaymentLink = paymentLinks.find(l => l.invoiceId === selectedInvoiceToCollect);

  const handleRequestPaymentLink = async () => {
    if (!selectedInvoiceToCollect || rzpBusy) return;
    const inv = invoices.find(i => i.id === selectedInvoiceToCollect);
    if (!inv) {
      showToast('Select the invoice first.', 'error');
      return;
    }
    const student = students.find(s => s.id === inv.studentId);
    setRzpBusy(true);
    try {
      const amount = Number(collectAmount) > 0 ? Number(collectAmount) : Math.max(1, inv.netAmount - inv.paidAmount);
      await requestPaymentLink(currentOrg.id, inv.id, {
        amountInr: amount,
        customerName: student?.name ? `Parent of ${student.name}` : 'VidyaOS Parent',
        customerPhone: student?.phone
      });
      showToast(
        activePaymentLink ? 'Payment link refreshed.' : 'Razorpay link requested — it goes live once Cloud Billing is enabled.',
        'success'
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not request the payment link.', 'error');
    } finally {
      setRzpBusy(false);
    }
  };

  const handleConfirmFeeCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceToCollect) return;

    const transactionRef = collectUtr.trim();
    if (collectMethod === 'UPI' && !/^\d{12}$/.test(transactionRef)) {
      showToast('Enter the 12-digit UPI UTR before confirming this payment.', 'error');
      return;
    }
    const inv = invoices.find(i => i.id === selectedInvoiceToCollect);
    if (!inv) {
      showToast('The selected invoice could not be found.', 'error');
      return;
    }

    try {
      const payment = await recordPayment(selectedInvoiceToCollect, {
        amount: Number(collectAmount),
        paymentMethod: collectMethod,
        transactionRef: transactionRef || `CASH-${Date.now()}`
      });
      const paidAmount = Math.round((inv.paidAmount + payment.amount) * 100) / 100;
      const nextInstallments = inv.installments && inv.installments.length
        ? allocatePayment(inv.installments, payment.amount, payment.id).installments
        : inv.installments;
      const settled = nextInstallments && nextInstallments.length
        ? invoiceStatusFromInstallments(nextInstallments) === 'paid'
        : paidAmount >= inv.netAmount;
      const payerName = students.find(s => s.id === inv.studentId)?.name || 'student';
      recordAudit({
        action: 'verify',
        targetType: 'payment',
        targetId: inv.id,
        summary: `Recorded ${collectMethod} payment of ₹${payment.amount.toLocaleString('en-IN')} on invoice ${inv.invoiceNo} for ${payerName} (${settled ? 'invoice settled' : 'partial payment'}).`
      });
      setActiveReceiptInvoice({
        ...inv,
        paidAmount,
        ...(nextInstallments ? { installments: nextInstallments } : {}),
        status: settled ? 'paid' : 'partially_paid',
        payments: [...(inv.payments || []), payment]
      });
      setShowCollectFeeModal(false);
      setFeeCelebrationTick(t => t + 1);
      showToast('Payment recorded and receipt generated.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not record this payment.', 'error');
    }
  };

  // F11 — raise a fresh invoice, optionally split into dated instalments.
  const handleGenerateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const student = students.find(s => s.id === genStudentId);
    if (!student) {
      showToast('Select a student before raising the invoice.', 'error');
      return;
    }
    const amount = Math.max(0, Number(genAmount) || 0);
    const discount = Math.max(0, Number(genDiscount) || 0);
    const net = Math.round((amount - discount) * 100) / 100;
    if (net <= 0) {
      showToast('Enter a fee amount greater than the discount.', 'error');
      return;
    }
    if (!genDueDate) {
      showToast('Pick the first due date for this fee.', 'error');
      return;
    }
    const installments = genSplit
      ? buildInstallments(net, genCount, genDueDate, genIntervalDays)
      : undefined;
    const monthYear = genMonthYear.trim() || new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const title = genTitle.trim() || `Coaching Fees — ${monthYear}`;
    const invoice = createInvoice({
      branchId: student.branchId,
      studentId: student.id,
      batchId: student.batchIds?.[0],
      monthYear,
      title,
      amount,
      discount,
      lateFee: 0,
      netAmount: net,
      paidAmount: 0,
      dueDate: genDueDate,
      status: 'pending',
      installments
    });
    recordAudit({
      action: 'create',
      targetType: 'invoice',
      targetId: invoice.id,
      summary: installments
        ? `Raised invoice ${invoice.invoiceNo} for ${student.name} — ₹${net.toLocaleString('en-IN')} split into ${installments.length} instalments.`
        : `Raised fee invoice ${invoice.invoiceNo} of ₹${net.toLocaleString('en-IN')} for ${student.name}.`
    });
    showToast(
      installments
        ? `Invoice ${invoice.invoiceNo} created with ${installments.length} instalments.`
        : `Invoice ${invoice.invoiceNo} generated.`,
      'success'
    );
    setShowGenerateInvoiceModal(false);
    setGenTitle('');
    setGenDiscount(0);
  };

  const openCollectForInstallment = (invoice: FeeInvoice, installmentId: string) => {
    const target = invoice.installments?.find(item => item.id === installmentId);
    if (!target) return;
    setShowInstallmentsModal(false);
    setInstallmentInvoiceId(null);
    setSelectedInvoiceToCollect(invoice.id);
    setCollectAmount(installmentBalance(target));
    setCollectMethod('UPI');
    setCollectUtr('');
    setShowCollectFeeModal(true);
  };

  const installmentInvoice = useMemo(
    () => invoices.find(inv => inv.id === installmentInvoiceId) || null,
    [invoices, installmentInvoiceId]
  );

  const handleCreateNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim()) return;

    const newNotice = createAnnouncement({
      title: noticeTitle,
      content: noticeContent,
      imageUrl: noticeImageUrl.trim() || undefined,
      targetAudience: noticeAudience,
      priority: 'normal',
      channel: ['in-app', 'whatsapp']
    });

    recordAudit({
      action: 'create',
      targetType: 'announcement',
      targetId: newNotice.id,
      summary: `Published notice "${noticeTitle}" to ${noticeAudience} audience.`
    });

    setShowNewNoticeModal(false);
    setNoticeTitle('');
    setNoticeContent('');
    setNoticeImageUrl('');
  };

  const handleSendWhatsAppFeeReminder = (inv: FeeInvoice) => {
    const student = students.find(s => s.id === inv.studentId);
    if (!student) return;
    const phone = student.guardian.fatherPhone || student.phone;
    const dueAmount = inv.netAmount - inv.paidAmount;
    const upiLink = `upi://pay?pa=${encodeURIComponent(currentOrg.upiId)}&pn=${encodeURIComponent(currentOrg.name)}&am=${dueAmount}&cu=INR&tn=${encodeURIComponent(`Coaching Fee ${student.name}`)}`;
    const msg = `*FEE REMINDER - ${currentOrg.name}*\n` +
      `Dear Parent of ${student.name},\n` +
      `This is a gentle reminder that coaching fees for *${inv.monthYear}* of *₹${(dueAmount ?? 0).toLocaleString('en-IN')}* is pending (Due Date: ${inv.dueDate}).\n\n` +
      `You can pay directly via UPI to: *${currentOrg.upiId}*\n` +
      `Or click here to pay: ${upiLink}\n\n` +
      `After payment, please reply with the screenshot or UTR.\n` +
      `Thank you,\n${currentOrg.name}`;

    setActiveWhatsappModal({
      title: `Send WhatsApp Fee Reminder to ${student.name}'s Parent`,
      phone,
      message: msg
    });
  };

  const handleSendAbsentWhatsApp = (batch: Batch, studentId: string) => {
    const student = students.find(s => s.id === studentId);
    if (!student) return;
    const phone = student.guardian.fatherPhone || student.phone;
    const msg = `*ATTENDANCE ALERT - ${currentOrg.name}*\n` +
      `Dear Parent,\n` +
      `Your ward *${student.name}* was marked *ABSENT* for ${batch.name} today.\n` +
      `Class timing: ${batch.timeSlot}.\n\n` +
      `If this was unplanned, please contact the institute office immediately at ${currentOrg.phone}.\n` +
      `- ${currentOrg.name}`;

    setActiveWhatsappModal({
      title: `Send Absent Alert to ${student.name}'s Parent`,
      phone,
      message: msg
    });
  };

  const currentMeta = MODULE_META[currentModule] || {
    label: currentModule.toUpperCase(),
    breadcrumb: currentModule,
    subtitle: 'Manage institute operations (coaching, JEE/NEET, govt exams)'
  };

  // Header primary actions
  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      <ConsoleButton
        variant="primary"
        size="sm"
        icon={<Plus className="w-3.5 h-3.5" />}
        onClick={() => setShowAddStudentModal(true)}
      >
        + Add Student
      </ConsoleButton>

      <ConsoleButton
        variant="secondary"
        size="sm"
        icon={<CreditCard className="w-3.5 h-3.5 text-[#FFA000]" />}
        onClick={() => {
          if (invoices.length > 0) {
            setSelectedInvoiceToCollect(invoices[0].id);
            setShowCollectFeeModal(true);
          }
        }}
      >
        Record Fee
      </ConsoleButton>

      {invoices.some(i => i.status !== 'paid') && (
        <ConsoleButton
          variant="secondary"
          size="sm"
          icon={<QrCode className="w-3.5 h-3.5 text-[#188038] dark:text-[#81C995]" />}
          onClick={() => {
            const firstPending = invoices.find(i => i.status !== 'paid') || invoices[0];
            setActiveUpiModalInvoice(firstPending);
          }}
          title="Open Dynamic Desk Counter UPI QR Code"
        >
          Desk UPI QR
        </ConsoleButton>
      )}
    </div>
  );

  return (
    <div className="w-full space-y-4 p-4 md:p-5">
      <CelebrationBurst trigger={feeCelebrationTick} label="Fee Receipt Recorded!" />
      {/* Page header */}
      <PageHeader
        breadcrumbs={
          isStaff
            ? (currentModule === 'overview'
                ? [
                    { label: 'Front Desk' },
                    { label: currentOrg.name }
                  ]
                : [
                    {
                      label: 'Front Desk',
                      onClick: () => setCurrentModule('overview')
                    },
                    {
                      label: currentOrg.name,
                      onClick: () => setCurrentModule('overview')
                    },
                    { label: currentMeta.breadcrumb }
                  ])
            : (currentModule === 'overview'
                ? [
                    { label: 'Admin Console' },
                    { label: currentOrg.name }
                  ]
                : [
                    {
                      label: 'Admin Console',
                      onClick: () => setCurrentModule('overview')
                    },
                    {
                      label: currentOrg.name,
                      onClick: () => setCurrentModule('overview')
                    },
                    { label: currentMeta.breadcrumb }
                  ])
        }
        onBack={currentModule !== 'overview' ? () => setCurrentModule('overview') : undefined}
        title={currentModule === 'overview' ? currentOrg.name : currentMeta.label}
        subtitle={isStaff && currentModule === 'overview' ? `Front Desk & Operations Desk · ${currentOrg.name}` : currentMeta.subtitle}
        badge={
          isStaff ? (
            <StatusChip
              label="FRONT DESK COUNTER"
              variant="info"
              size="xs"
            />
          ) : (
            <StatusChip
              label={`${currentOrg.planId === 'starter' ? 'STARTER BATCH' : currentOrg.planId === 'growth' ? 'GROWTH ACADEMY' : 'MULTI-BRANCH PRO'} · ${currentOrg.city}, ${currentOrg.state}`}
              variant="info"
              size="xs"
            />
          )
        }
        actions={headerActions}
      />

      {/* Access Restriction Screen for Front Desk Staff */}
      {isStaff && STAFF_RESTRICTED_MODULES.includes(currentModule) && (
        <ConsoleCard
          title="Administrative Section Restricted"
          subtitle="This section contains sensitive administrative controls and financial analytics reserved exclusively for the Center Director."
          icon={<ShieldAlert className="w-5 h-5 text-rose-500" />}
        >
          <div className="py-12 text-center space-y-4 max-w-md mx-auto">
            <div className="w-16 h-16 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#202124] dark:text-[#E8EAED]">
                Front Desk Counter Permission Limit
              </h3>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-1.5 leading-relaxed">
                As a front desk coordinator, your profile is authorized for student admissions, daily batch attendance, fee counter receipts, and parent communication. Faculty salaries, institute P&amp;L analytics, and system settings require Center Director credentials.
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-3">
              <ConsoleButton
                variant="primary"
                size="sm"
                onClick={() => setCurrentModule('overview')}
              >
                Return to Front Desk Overview
              </ConsoleButton>
              <ConsoleButton
                variant="secondary"
                size="sm"
                onClick={() => setCurrentModule('fees')}
              >
                Go to Fee Counter
              </ConsoleButton>
            </div>
          </div>
        </ConsoleCard>
      )}

      {/* Animated module region: keyed by active tab so switching modules
          plays a quick fade-up instead of a hard content swap. Modals live
          outside this wrapper so they are not remounted on tab change. */}
      <motion.div
        key={currentModule}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.25, 1, 0.5, 1] }}
      >
      {/* 2. OVERVIEW MODULE */}
      {currentModule === 'overview' && (
        <div className="space-y-4">
          {/* Institute Mission Control Photographic Briefing Banner */}
          <OverviewWelcomeBanner
            currentOrg={currentOrg}
            isStaff={isStaff}
            activeBatchesCount={activeBatchesCount}
            totalStudents={totalStudents}
            formattedTodayDate={formattedTodayDate}
            invoices={invoices}
            onAdmitStudent={() => setShowAddStudentModal(true)}
            onOpenTestStudio={() => setCurrentModule('teststudio')}
            onRecordFee={() => {
              if (invoices.length > 0) {
                const firstUnpaid = invoices.find(i => i.status !== 'paid') || invoices[0];
                setSelectedInvoiceToCollect(firstUnpaid.id);
                setShowCollectFeeModal(true);
              } else {
                setShowGenerateInvoiceModal(true);
              }
            }}
            onOpenDeskQr={() => {
              const firstPending = invoices.find(i => i.status !== 'paid') || invoices[0];
              if (firstPending) {
                setActiveUpiModalInvoice(firstPending);
              } else {
                showToast('No pending invoices available for desk QR', 'info');
              }
            }}
            onFillDemoData={handleFillDemoData}
            onPublishStorefront={handlePublishStorefront}
            isSeedingDemoData={isSeedingDemoData}
            isShowcaseSession={isShowcaseSession}
          />

          {/* Focus strip: the two decisions an owner needs to make today */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 w-full items-stretch">
            <div className="min-w-0 rounded-xl border border-emerald-200/75 border-l-4 border-l-emerald-500 bg-emerald-50/55 dark:border-emerald-800/40 dark:border-l-emerald-400 dark:bg-emerald-950/20 shadow-sm flex flex-col gap-3 p-4.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Clock className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15.5px] font-bold text-[var(--fb-text-primary)]">Attendance action</h3>
                    <StatusChip
                      label={todayBatch ? 'Batch ready' : 'Setup needed'}
                      variant={todayBatch ? 'success' : 'warning'}
                      dot={false}
                    />
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-[var(--fb-text-secondary)]">
                    {todayBatch
                      ? `${todayBatch.name} · ${todayBatch.timeSlot} · ${todayBatch.studentIds.length} students`
                      : 'Create a batch to start tracking daily attendance.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                {todayBatch ? (
                  <>
                    <ConsoleButton
                      variant="primary"
                      size="sm"
                      icon={<CheckCircle className="h-3.5 w-3.5" />}
                      onClick={() => markBatchAllPresent(todayBatch.id, attDate)}
                    >
                      Mark all present
                    </ConsoleButton>
                    {todayBatch.studentIds.length > 0 && (
                      <ConsoleButton
                        variant="secondary"
                        size="sm"
                        icon={<MessageSquare className="h-3.5 w-3.5" />}
                        onClick={() => handleSendAbsentWhatsApp(todayBatch, todayBatch.studentIds[0])}
                      >
                        Absent alert
                      </ConsoleButton>
                    )}
                  </>
                ) : (
                  <ConsoleButton
                    variant="primary"
                    size="sm"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => setShowAddBatchModal(true)}
                  >
                    Create first batch
                  </ConsoleButton>
                )}
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-rose-200/75 border-l-4 border-l-rose-500 bg-rose-50/55 dark:border-rose-800/40 dark:border-l-rose-400 dark:bg-rose-950/20 shadow-sm flex flex-col gap-3 p-4.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  <CreditCard className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15.5px] font-bold text-[var(--fb-text-primary)]">Fee recovery</h3>
                    <StatusChip
                      label={`${pendingInvoices.length} pending`}
                      variant={pendingInvoices.length ? 'warning' : 'success'}
                      dot={false}
                    />
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-[var(--fb-text-secondary)]">
                    {topDueStudent && topDueInvoice
                      ? `${topDueStudent.name} · ₹${(((topDueInvoice.netAmount ?? 0) - (topDueInvoice.paidAmount ?? 0))).toLocaleString('en-IN')} due`
                      : students.length === 0
                        ? 'Enroll students to issue fee invoices.'
                        : 'All monthly dues are cleared.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                {topDueInvoice ? (
                  <>
                    <ConsoleButton
                      variant="primary"
                      size="sm"
                      icon={<MessageSquare className="h-3.5 w-3.5" />}
                      onClick={() => handleSendWhatsAppFeeReminder(topDueInvoice)}
                    >
                      Send reminder
                    </ConsoleButton>
                    <ConsoleButton
                      variant="secondary"
                      size="sm"
                      icon={<QrCode className="h-3.5 w-3.5" />}
                      onClick={() => setActiveUpiModalInvoice(topDueInvoice)}
                    >
                      Desk QR
                    </ConsoleButton>
                    {lastPaidInvoice && (
                      <ConsoleButton
                        variant="ghost"
                        size="sm"
                        icon={<Printer className="h-3.5 w-3.5" />}
                        onClick={() => setActiveReceiptInvoice(lastPaidInvoice)}
                        title="Print last receipt"
                        aria-label="Print last receipt"
                      />
                    )}
                  </>
                ) : students.length === 0 ? (
                  <ConsoleButton
                    variant="primary"
                    size="sm"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => setShowAddStudentModal(true)}
                  >
                    Enroll first student
                  </ConsoleButton>
                ) : (
                  <ConsoleButton
                    variant="secondary"
                    size="sm"
                    icon={<CreditCard className="h-3.5 w-3.5" />}
                    onClick={() => setShowCollectFeeModal(true)}
                  >
                    Record fee
                  </ConsoleButton>
                )}
              </div>
            </div>
          </section>

          {/* Compact KPI row — the four numbers an owner checks first.
              `auto-grid` self-wraps to the card's own width (Modern Web Guidance). */}
          <div className="auto-grid" style={{ '--auto-grid-min': '150px' } as React.CSSProperties}>
            <MetricCard
              label="Enrolled students"
              value={(totalStudents ?? 0).toLocaleString('en-IN')}
              subtext="Active student records"
              accentColor="#5B4DF5"
              icon={<Users className="h-4 w-4" />}
              onClick={() => setCurrentModule('students')}
            />
            <MetricCard
              label="Today's attendance"
              value={todayAttendance.length > 0 ? `${todayAttendancePct}%` : '0%'}
              subtext={todayAttendance.length > 0 ? `${todayPresent} present today` : 'No attendance recorded'}
              accentColor="#10B981"
              icon={<CalendarCheck className="h-4 w-4" />}
              onClick={() => setCurrentModule('attendance')}
            />
            <MetricCard
              label="Pending fee dues"
              value={`₹${(totalPendingFees ?? 0).toLocaleString('en-IN')}`}
              subtext={`${pendingInvoices.length} open collections`}
              accentColor="#F59E0B"
              icon={<CreditCard className="h-4 w-4" />}
              onClick={() => setCurrentModule('fees')}
            />
            <MetricCard
              label="Active batches"
              value={activeBatchesCount.toLocaleString('en-IN')}
              subtext={`${batches.length} configured in total`}
              accentColor="#06B6D4"
              icon={<BookOpen className="h-4 w-4" />}
              onClick={() => setCurrentModule('batches')}
            />
          </div>

          <OverviewInsights onNavigate={setCurrentModule} />

          {/* Shared Two-Column Dashboard Grid (Row 1: Today's Schedule + Pending Fees, Row 2: Recent Activity + Recent Announcements) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 w-full items-stretch">
            {/* Today's Schedule */}
            <ConsoleCard
              title="Today's Schedule"
              subtitle="Classes scheduled for this evening"
              icon={<Clock className="w-4 h-4" />}
              action={
                <button
                  onClick={() => setCurrentModule('timetable')}
                  className="text-xs text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] hover:underline font-medium cursor-pointer"
                >
                  View Timetable →
                </button>
              }
            >
              {batches.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6] space-y-2">
                  <p className="font-semibold text-[#202124] dark:text-[#E8EAED]">No classes scheduled yet</p>
                  <p>Create batches with time slots to populate your daily schedule.</p>
                  <ConsoleButton
                    variant="primary"
                    size="xs"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setShowAddBatchModal(true)}
                  >
                    + Create Batch
                  </ConsoleButton>
                </div>
              ) : (
                <div className="divide-y divide-[#DADCE0]/60 dark:divide-[#3C4043]">
                  {batches.slice(0, 4).map(b => {
                    const faculty = teachers.find(t => t.id === b.teacherId);
                    return (
                      <div key={b.id} className="py-2.5 flex items-center justify-between text-[13px] gap-3">
                        <div className="flex items-center space-x-3 min-w-0">
                          <SubjectThumbnail subject={b.subject} batchName={b.name} size="sm" />
                          <div className="truncate">
                            <div className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/10 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/20 font-mono font-semibold text-[11px] whitespace-nowrap">
                                {b.timeSlot.split(' - ')[0] || '5:00 PM'}
                              </span>
                              <span className="font-semibold text-sm text-[#202124] dark:text-[#E8EAED] truncate">
                                {b.name}
                              </span>
                            </div>
                            <div className="text-[13px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5 truncate">
                              {b.subject} · {b.classGrade} · {b.classroom} · {faculty?.name || 'Faculty'}
                            </div>
                          </div>
                        </div>

                        <ConsoleButton
                          variant="secondary"
                          size="xs"
                          onClick={() => {
                            setAttBatchId(b.id);
                            setCurrentModule('attendance');
                          }}
                        >
                          Attendance
                        </ConsoleButton>
                      </div>
                    );
                  })}
                </div>
              )}
            </ConsoleCard>

            {/* Pending Invoices */}
            <ConsoleCard
              title="Pending Fees"
              subtitle="Immediate fee recovery"
              icon={<DollarSign className="w-4 h-4" />}
              action={
                <button
                  onClick={() => setCurrentModule('fees')}
                  className="text-xs text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] hover:underline font-medium cursor-pointer"
                >
                  View All →
                </button>
              }
            >
              {invoices.filter(i => i.status !== 'paid').length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <CheckCircle className="w-8 h-8 text-[#188038] dark:text-[#81C995] mx-auto opacity-80" />
                  <p className="text-xs font-medium text-[#202124] dark:text-[#E8EAED]">
                    {invoices.length === 0 ? 'No fee dues recorded yet' : 'All dues cleared! No pending fee invoices.'}
                  </p>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] max-w-xs mx-auto">
                    {invoices.length === 0 ? 'Generate student fee invoices from Fee Manager to track receipts.' : 'All issued invoices show a zero balance.'}
                  </p>
                  {invoices.length === 0 && (
                    <div className="pt-1">
                      <ConsoleButton
                        variant="secondary"
                        size="xs"
                        onClick={() => setCurrentModule('fees')}
                      >
                        + Go to Fee Manager
                      </ConsoleButton>
                    </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#DADCE0]/60 dark:divide-[#3C4043]">
                  {invoices
                    .filter(i => i.status !== 'paid')
                    .slice(0, 4)
                    .map(inv => {
                      const student = students.find(s => s.id === inv.studentId);
                      const due = inv.netAmount - inv.paidAmount;

                      return (
                        <div key={inv.id} className="py-3 flex items-center justify-between text-xs gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#202124] dark:text-[#E8EAED] truncate">
                              {student?.name || 'Student'}
                            </div>
                            <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                              {inv.monthYear} · Due: {inv.dueDate}
                            </div>
                          </div>

                          <div className="flex items-center space-x-1.5 flex-shrink-0">
                            <span className="font-bold text-xs text-[#D93025] dark:text-[#F28B82] mr-1">
                              ₹{(due ?? 0).toLocaleString('en-IN')}
                            </span>
                            <ConsoleButton
                              variant="secondary"
                              size="xs"
                              icon={<QrCode className="w-3 h-3 text-[#188038]" />}
                              onClick={() => setActiveUpiModalInvoice(inv)}
                              title="Instant UPI QR"
                            />
                            <ConsoleButton
                              variant="secondary"
                              size="xs"
                              onClick={() => {
                                const fatherPhone = student?.guardian.fatherPhone || student?.phone || '';
                                setActiveWhatsappModal({
                                  title: `Fee Due Reminder for ${student?.name}`,
                                  phone: fatherPhone,
                                  message: `Dear Parent, gentle reminder that monthly coaching fee of ₹${(due ?? 0).toLocaleString('en-IN')} for ${student?.name} is due on ${inv.dueDate} at ${currentOrg.name}. You can pay directly via UPI ID: ${currentOrg.upiId}.`
                                });
                              }}
                            >
                              WhatsApp
                            </ConsoleButton>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </ConsoleCard>

            {/* Recent Activity */}
            <ConsoleCard
              title="Recent activity"
              subtitle="Latest recorded changes in this workspace"
              icon={<BarChart3 className="h-4 w-4" />}
              action={
                !isStaff ? (
                  <button
                    type="button"
                    onClick={() => setCurrentModule('audit')}
                    className="text-xs font-medium text-[var(--fb-primary)] hover:underline"
                  >
                    View log
                  </button>
                ) : undefined
              }
            >
              {recentActivity.length === 0 ? (
                <p className="py-3 text-xs text-[var(--fb-text-secondary)]">
                  Admissions, fee receipts and attendance changes will appear here.
                </p>
              ) : (
                <div className="divide-y divide-[var(--fb-border-subtle)]">
                  {recentActivity.map(log => (
                    <div key={log.id} className="flex items-start justify-between gap-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--fb-text-primary)]" title={log.summary}>
                          {log.summary}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--fb-text-secondary)]">
                          {log.actorName} · {log.targetType}
                        </p>
                      </div>
                      <span className="flex-shrink-0 text-[11px] text-[var(--fb-text-muted)] tabular-nums">
                        {log.createdAt
                          ? new Date(log.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </ConsoleCard>

            {/* Announcements */}
            <ConsoleCard
              title="Recent Announcements"
              subtitle="Broadcast notices to faculty and parents"
              icon={<Megaphone className="w-4 h-4" />}
              action={
                <button
                  onClick={() => setShowNewNoticeModal(true)}
                  className="text-xs text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] hover:underline font-medium cursor-pointer"
                >
                  + Broadcast
                </button>
              }
            >
              {announcements.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <Megaphone className="w-8 h-8 text-[#5F6368] dark:text-[#9AA0A6] mx-auto opacity-40" />
                  <p className="text-xs font-medium text-[#202124] dark:text-[#E8EAED]">
                    No announcements broadcast yet
                  </p>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] max-w-xs mx-auto">
                    Send urgent circulars, exam dates, and holiday updates to students and parents.
                  </p>
                  <div className="pt-1">
                    <ConsoleButton
                      variant="secondary"
                      size="xs"
                      onClick={() => setShowNewNoticeModal(true)}
                    >
                      + Post First Announcement
                    </ConsoleButton>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[var(--fb-border-subtle)]">
                  {announcements.slice(0, 3).map(ann => (
                    <div key={ann.id} className="py-2.5 flex items-start gap-3 text-xs">
                      {ann.imageUrl ? (
                        <img
                          src={ann.imageUrl}
                          alt={ann.title}
                          loading="lazy"
                          className="w-11 h-11 rounded-lg object-cover flex-shrink-0 border border-[#DADCE0] dark:border-[#3C4043]"
                          onError={e => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
                          <Megaphone className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-[var(--fb-text-primary)]">{ann.title}</span>
                          <span className="flex-shrink-0 text-[10px] text-[var(--fb-text-muted)] font-mono">
                            {ann.createdAt.split('T')[0]}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--fb-text-secondary)]">{ann.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ConsoleCard>
          </div>
        </div>
      )}

      {/* 3. STUDENTS DIRECTORY */}
      {currentModule === 'students' && (
        <div className="space-y-3">
          {/* Student Status KPI / Quick Filter Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setStudentStatusFilter('all')}
              className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between ${
                studentStatusFilter === 'all'
                  ? 'border-[var(--fb-primary)] bg-[var(--fb-primary-subtle)] ring-1 ring-[var(--fb-primary)]'
                  : 'border-[var(--fb-border)] bg-[var(--fb-bg-surface)] hover:bg-[var(--fb-bg-surface-hover)]'
              }`}
            >
              <div>
                <div className="text-[10px] font-bold text-[var(--fb-text-secondary)] uppercase tracking-wider">Total Enrolled</div>
                <div className="text-lg font-bold text-[var(--fb-text-primary)] tabular-nums">{students.length}</div>
              </div>
              <Users className="w-5 h-5 text-[var(--fb-primary)] opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => setStudentStatusFilter(studentStatusFilter === 'due' ? 'all' : 'due')}
              className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between ${
                studentStatusFilter === 'due'
                  ? 'border-[var(--fb-status-error)] bg-red-50 dark:bg-red-950/20 ring-1 ring-[var(--fb-status-error)]'
                  : 'border-[var(--fb-border)] bg-[var(--fb-bg-surface)] hover:bg-[var(--fb-bg-surface-hover)]'
              }`}
            >
              <div>
                <div className="text-[10px] font-bold text-[var(--fb-text-secondary)] uppercase tracking-wider">Fee Dues Pending</div>
                <div className="text-lg font-bold text-[var(--fb-status-error)] tabular-nums">
                  {students.filter(s => getStudentDueAmount(s.id) > 0).length}
                </div>
              </div>
              <CreditCard className="w-5 h-5 text-[var(--fb-status-error)] opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => setStudentStatusFilter(studentStatusFilter === 'low_attendance' ? 'all' : 'low_attendance')}
              className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between ${
                studentStatusFilter === 'low_attendance'
                  ? 'border-[var(--fb-status-warning)] bg-amber-50 dark:bg-amber-950/20 ring-1 ring-[var(--fb-status-warning)]'
                  : 'border-[var(--fb-border)] bg-[var(--fb-bg-surface)] hover:bg-[var(--fb-bg-surface-hover)]'
              }`}
            >
              <div>
                <div className="text-[10px] font-bold text-[var(--fb-text-secondary)] uppercase tracking-wider">Attendance &lt; 75%</div>
                <div className="text-lg font-bold text-[var(--fb-status-warning)] tabular-nums">
                  {students.filter(s => {
                    const r = getStudentAttendanceRate(s.id);
                    return r !== null && r < 75;
                  }).length}
                </div>
              </div>
              <CalendarCheck className="w-5 h-5 text-[var(--fb-status-warning)] opacity-80" />
            </button>

            <div className="p-3 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold text-[var(--fb-text-secondary)] uppercase tracking-wider">Active Batches</div>
                <div className="text-lg font-bold text-[var(--fb-text-primary)] tabular-nums">{batches.length}</div>
              </div>
              <BookOpen className="w-5 h-5 text-[var(--fb-primary)] opacity-80" />
            </div>
          </div>

          {/* Monthly Student Movement: Added Monthly & Left This Month */}
          {(() => {
            const currentMonthKey = getIndiaDateString().slice(0, 7);
            const currentMonthLabel = new Date().toLocaleString('en-IN', { month: 'short', year: 'numeric' });
            const addedThisMonth = students.filter(s => (s.admissionDate || '').startsWith(currentMonthKey));
            const leftThisMonthLogs = auditLogs.filter(
              l =>
                l.orgId === currentOrg.id &&
                l.action === 'delete' &&
                l.targetType === 'student' &&
                (l.createdAt || '').startsWith(currentMonthKey)
            );
            const monthCountsMap = new Map<string, number>();
            students.forEach(s => {
              const mk = (s.admissionDate || '').slice(0, 7);
              if (/^\d{4}-\d{2}$/.test(mk)) {
                monthCountsMap.set(mk, (monthCountsMap.get(mk) || 0) + 1);
              }
            });
            const recentMonthEntries = Array.from(monthCountsMap.entries())
              .sort((a, b) => b[0].localeCompare(a[0]))
              .slice(0, 4);

            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Added Monthly */}
                <div className="p-3.5 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                        <TrendingUp className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-[var(--fb-text-primary)]">
                          Students Added Monthly
                        </div>
                        <div className="text-[11px] text-[var(--fb-text-secondary)]">
                          {currentMonthLabel}: <strong className="text-emerald-600 dark:text-emerald-400">+{addedThisMonth.length}</strong> new admission{addedThisMonth.length === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>
                    <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{addedThisMonth.length}
                    </span>
                  </div>

                  {recentMonthEntries.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {recentMonthEntries.map(([mk, count]) => {
                        const [yr, mo] = mk.split('-');
                        const label = new Date(Number(yr), Number(mo) - 1, 1).toLocaleString('en-IN', {
                          month: 'short',
                          year: '2-digit'
                        });
                        return (
                          <span
                            key={mk}
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                              mk === currentMonthKey
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 font-semibold'
                                : 'bg-[var(--fb-bg-app)] text-[var(--fb-text-secondary)] border-[var(--fb-border)]'
                            }`}
                          >
                            {label}: +{count}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {addedThisMonth.length > 0 && (
                    <div className="text-[11px] text-[var(--fb-text-secondary)] truncate pt-0.5">
                      Recent: <span className="font-medium text-[var(--fb-text-primary)]">
                        {addedThisMonth.slice(0, 3).map(s => s.name).join(', ')}
                        {addedThisMonth.length > 3 ? ` +${addedThisMonth.length - 3} more` : ''}
                      </span>
                    </div>
                  )}
                </div>

                {/* Left This Month */}
                <div className="p-3.5 rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400">
                        <Users className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-[var(--fb-text-primary)]">
                          Students Left This Month
                        </div>
                        <div className="text-[11px] text-[var(--fb-text-secondary)]">
                          Vacated / removed in {currentMonthLabel}
                        </div>
                      </div>
                    </div>
                    <span className={`text-lg font-bold tabular-nums ${leftThisMonthLogs.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--fb-text-muted)]'}`}>
                      {leftThisMonthLogs.length}
                    </span>
                  </div>

                  {leftThisMonthLogs.length === 0 ? (
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium pt-0.5">
                      0 students left in {currentMonthLabel} · 100% retention this month
                    </div>
                  ) : (
                    <div className="space-y-1 pt-0.5">
                      {leftThisMonthLogs.slice(0, 3).map(log => (
                        <div key={log.id} className="flex items-center justify-between gap-2 text-[11px] text-[var(--fb-text-secondary)]">
                          <span className="truncate">{log.summary}</span>
                          <span className="flex-shrink-0 font-mono text-[10px] text-[var(--fb-text-muted)]">
                            {(log.createdAt || '').split('T')[0]}
                          </span>
                        </div>
                      ))}
                      {leftThisMonthLogs.length > 3 && (
                        <div className="text-[11px] text-[var(--fb-text-muted)]">
                          +{leftThisMonthLogs.length - 3} more in Audit Trail
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          <DataTable
            columns={[
              {
                key: 'student',
                header: 'Student & roll no',
                sortable: true,
                width: '280px',
                render: (s) => (
                  <div className="flex min-w-0 items-center gap-2.5">
                    <StudentAvatar src={s.avatar} name={s.name} size="md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--fb-text-primary)]">{s.name}</div>
                      <div className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-[var(--fb-text-secondary)]">
                        <span className="flex-shrink-0 font-mono font-bold text-[10px] text-[var(--fb-primary)] bg-[var(--fb-primary)]/10 px-1.5 py-0.5 rounded border border-[var(--fb-primary)]/20">
                          Student #{s.integerId || s.rollNo}
                        </span>
                        <span className="text-[var(--fb-text-muted)]">·</span>
                        <span
                          className="truncate font-mono"
                          title={`UID: ${s.userId || s.id} · ${s.enrollmentNo}`}
                        >
                          {s.enrollmentNo}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              },
              {
                key: 'classGrade',
                header: 'Class & board',
                sortable: true,
                width: '140px',
                render: (s) => (
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[var(--fb-text-primary)]">{s.classGrade}</div>
                    <div className="truncate text-[11px] text-[var(--fb-text-secondary)]" title={s.board}>
                      {s.board} · {s.schoolName}
                    </div>
                  </div>
                )
              },
              {
                key: 'guardian',
                header: 'Parent / contact',
                width: '160px',
                render: (s) => (
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[var(--fb-text-primary)]">{s.guardian.fatherName}</div>
                    <div className="truncate font-mono text-[11px] text-[var(--fb-text-secondary)]">
                      {s.guardian.fatherPhone}
                    </div>
                  </div>
                )
              },
              {
                key: 'batchIds',
                header: 'Batches',
                width: '140px',
                render: (s) => {
                  const visibleBatches = s.batchIds.slice(0, 2);
                  return (
                    <div className="flex flex-wrap gap-1">
                      {visibleBatches.map(bid => {
                        const b = batches.find(x => x.id === bid);
                        return (
                          <span
                            key={bid}
                            className="rounded bg-[var(--fb-primary-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--fb-primary)]"
                          >
                            {b?.name.split('-')[0] || 'Batch'}
                          </span>
                        );
                      })}
                      {s.batchIds.length > 2 && (
                        <span className="text-[10px] text-[var(--fb-text-secondary)]">
                          +{s.batchIds.length - 2}
                        </span>
                      )}
                    </div>
                  );
                }
              },
              {
                key: 'attendanceRate',
                header: 'Attendance',
                sortable: true,
                align: 'center',
                width: '95px',
                render: (s) => {
                  const rate = getStudentAttendanceRate(s.id);
                  const sAtt = attendanceRecords.filter(a => a.studentId === s.id);
                  const pCount = sAtt.filter(a => a.status === 'present' || a.status === 'late').length;
                  return (
                    <span
                      className={`font-semibold tabular-nums text-xs ${
                        rate === null
                          ? 'text-[var(--fb-text-muted)]'
                          : rate >= 80
                            ? 'text-[var(--fb-status-success)]'
                            : 'text-[var(--fb-status-warning)]'
                      }`}
                      title={rate === null ? 'No attendance recorded' : `${pCount} of ${sAtt.length} classes marked present`}
                    >
                      {rate === null ? '—' : `${rate}%`}
                    </span>
                  );
                }
              },
              {
                key: 'feeDues',
                header: 'Fee dues',
                sortable: true,
                align: 'right',
                width: '110px',
                render: (s) => {
                  const due = getStudentDueAmount(s.id);
                  return due > 0 ? (
                    <span className="font-semibold text-xs tabular-nums text-[var(--fb-status-error)]">
                      ₹{due.toLocaleString('en-IN')}
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-[var(--fb-status-success)]">
                      Cleared
                    </span>
                  );
                }
              },
              {
                key: 'actions',
                header: '',
                align: 'right',
                width: '64px',
                render: (s) => {
                  const studentUser: User = {
                    id: s.id,
                    name: s.name,
                    email: s.email || '',
                    phone: s.phone,
                    avatar: s.avatar,
                    role: 'STUDENT',
                    orgId: currentOrg.id,
                    schoolName: s.schoolName,
                    classGrade: s.classGrade,
                    rollNo: s.rollNo,
                    address: s.address,
                    emergencyContact: s.guardian.fatherPhone || s.phone,
                    bloodGroup: s.bloodGroup,
                    dateOfBirth: s.dateOfBirth
                  };
                  const studentDue = getStudentDueAmount(s.id);
                  const studentUnpaidInvoice = invoices.find(inv => inv.studentId === s.id && inv.status !== 'paid');

                  return (
                    <ActionDropdown
                      label={`Actions for ${s.name}`}
                      items={[
                        ...(studentDue > 0 && studentUnpaidInvoice ? [
                          {
                            label: `Record Fee (₹${studentDue.toLocaleString('en-IN')})`,
                            icon: <CreditCard className="h-3.5 w-3.5 text-[var(--fb-primary)]" />,
                            onClick: () => {
                              setSelectedInvoiceToCollect(studentUnpaidInvoice.id);
                              setShowCollectFeeModal(true);
                            }
                          }
                        ] : []),
                        {
                          label: 'Edit profile',
                          icon: <Edit2 className="h-3.5 w-3.5" />,
                          onClick: () => setEditingPerson(studentUser)
                        },
                        {
                          label: 'Manage student',
                          icon: <UserCog className="h-3.5 w-3.5" />,
                          onClick: () => setEnrollingStudentId(s.id)
                        },
                        {
                          label: 'WhatsApp parent',
                          icon: <Share2 className="h-3.5 w-3.5" />,
                          onClick: () => {
                            const fatherPhone = s.guardian.fatherPhone || s.phone;
                            setActiveWhatsappModal({
                              title: `WhatsApp Message to ${s.name}'s Parent`,
                              phone: fatherPhone,
                              message: `Namaste Shri ${s.guardian.fatherName}, this is from ${currentOrg.name} regarding ${s.name}'s academic progress.`
                            });
                          }
                        },
                        {
                          label: 'Generate ID card',
                          icon: <IdCard className="h-3.5 w-3.5" />,
                          onClick: () => setIdCardStudent(s)
                        },
                        {
                          label: 'Transfer certificate',
                          icon: <FileText className="h-3.5 w-3.5" />,
                          onClick: () => setTcStudent(s)
                        },
                        {
                          label: 'Delete student',
                          icon: <Trash2 className="h-3.5 w-3.5" />,
                          danger: true,
                          separatorBefore: true,
                          onClick: () => setStudentToVacate(s)
                        }
                      ]}
                    />
                  );
                }
              }
            ]}
            minWidth={1000}
            data={filteredStudents}
            footerExtra={
              studentsHasMore ? (
                <PaginationLoadStrip
                  variant="inline"
                  loadedCount={students.length}
                  hasMore
                  noun="students"
                  onLoadMore={() => void loadMoreStudents()}
                />
              ) : undefined
            }
            keyExtractor={(s) => s.id}
            searchPlaceholder="Filter students by name, roll no, phone..."
            onSearchChange={setStudentSearch}
            filterComponent={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedBatchFilter}
                  onChange={e => setSelectedBatchFilter(e.target.value)}
                  aria-label="Filter students by batch"
                  className="h-10 rounded-lg border border-[var(--fb-border-strong)] bg-[var(--fb-bg-surface)] px-2.5 text-xs font-medium text-[var(--fb-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fb-primary-border)]"
                >
                  <option value="all">All batches</option>
                  {batches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>

                {availableClassGrades.length > 0 && (
                  <select
                    value={selectedGradeFilter}
                    onChange={e => setSelectedGradeFilter(e.target.value)}
                    aria-label="Filter students by class"
                    className="h-10 rounded-lg border border-[var(--fb-border-strong)] bg-[var(--fb-bg-surface)] px-2.5 text-xs font-medium text-[var(--fb-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fb-primary-border)]"
                  >
                    <option value="all">All classes</option>
                    {availableClassGrades.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                )}

                {(studentStatusFilter !== 'all' || selectedBatchFilter !== 'all' || selectedGradeFilter !== 'all' || studentSearch) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudentStatusFilter('all');
                      setSelectedBatchFilter('all');
                      setSelectedGradeFilter('all');
                      setStudentSearch('');
                    }}
                    className="text-xs text-[var(--fb-primary)] hover:underline font-medium px-1 cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            }
            toolbarActions={
              <div className="flex items-center gap-2">
                <ConsoleButton
                  variant="secondary"
                  size="sm"
                  icon={<Upload className="h-3.5 w-3.5" />}
                  onClick={() => setShowBulkImportModal(true)}
                >
                  Bulk import
                </ConsoleButton>
                <ConsoleButton
                  variant="primary"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setShowAddStudentModal(true)}
                >
                  Add student
                </ConsoleButton>
              </div>
            }
          />
        </div>
      )}

      {/* 4. BATCHES MANAGEMENT */}
      {currentModule === 'batches' && (
        <div className="space-y-4">
          {/* Batches KPI Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl border border-violet-200/75 border-t-4 border-t-violet-500 bg-violet-50/55 dark:border-violet-800/40 dark:border-t-violet-400 dark:bg-violet-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-violet-700 dark:text-violet-300">Total Batches</div>
              <div className="text-2xl font-extrabold text-[#0F172A] dark:text-[#E8EAED] mt-1">{batches.length}</div>
              <div className="text-xs text-[#475569] dark:text-[#9AA0A6] mt-0.5">Active classrooms</div>
            </div>
            <div className="p-4 rounded-xl border border-sky-200/75 border-t-4 border-t-sky-500 bg-sky-50/55 dark:border-sky-800/40 dark:border-t-sky-400 dark:bg-sky-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-sky-700 dark:text-sky-300">Total Enrolled</div>
              <div className="text-2xl font-extrabold text-sky-700 dark:text-sky-300 mt-1">
                {batchTotalEnrolled}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9AA0A6] mt-0.5">Allocated learners</div>
            </div>
            <div className="p-4 rounded-xl border border-indigo-200/75 border-t-4 border-t-indigo-500 bg-indigo-50/55 dark:border-indigo-800/40 dark:border-t-indigo-400 dark:bg-indigo-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-indigo-700 dark:text-indigo-300">Total Capacity</div>
              <div className="text-2xl font-extrabold text-[#0F172A] dark:text-[#E8EAED] mt-1">{batchTotalCapacity}</div>
              <div className="text-xs text-[#475569] dark:text-[#9AA0A6] mt-0.5">Physical desk seats</div>
            </div>
            <div className="p-4 rounded-xl border border-emerald-200/75 border-t-4 border-t-emerald-500 bg-emerald-50/55 dark:border-emerald-800/40 dark:border-t-emerald-400 dark:bg-emerald-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">Center Occupancy</div>
              <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                {batchTotalCapacity > 0 ? Math.round((batchTotalEnrolled / batchTotalCapacity) * 100) : 0}%
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9AA0A6] mt-0.5">Utilization rate</div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--fb-text-primary)]">
                Coaching batches & classrooms
              </h2>
              <p className="mt-0.5 text-xs text-[var(--fb-text-secondary)]">
                Schedules, faculty, capacity and monthly fees at a glance
              </p>
            </div>
            <ConsoleButton
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setShowAddBatchModal(true)}
            >
              Create batch
            </ConsoleButton>
          </div>

          {batches.length === 0 ? (
            <div className="app-surface-muted py-6">
              <EmptyStateIllustration
                kind="no-batches"
                title="No batches created yet"
                description="Add a batch to configure its schedule, faculty assignment, classroom and monthly fee."
                actionText="Create first batch"
                actionIcon={<Plus className="h-3.5 w-3.5" />}
                onAction={() => setShowAddBatchModal(true)}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Batch Search & Filter Toolbar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pb-1">
                <div className="flex flex-1 items-center gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[200px] max-w-md">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#5F6368] dark:text-[#9AA0A6] pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search batch by name, subject, or classroom..."
                      value={batchSearch}
                      onChange={e => setBatchSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] placeholder-[#5F6368] focus:outline-none focus:ring-1 focus:ring-[var(--fb-primary)]"
                    />
                  </div>
                  {availableBatchGrades.length > 0 && (
                    <select
                      aria-label="Filter batches by grade"
                      value={batchGradeFilter}
                      onChange={e => setBatchGradeFilter(e.target.value)}
                      className="text-xs px-2.5 py-1.5 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-1 focus:ring-[var(--fb-primary)]"
                    >
                      <option value="all">All Grades ({availableBatchGrades.length})</option>
                      {availableBatchGrades.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  )}
                </div>
                {(batchSearch.trim() || batchGradeFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setBatchSearch('');
                      setBatchGradeFilter('all');
                    }}
                    className="text-xs text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] hover:underline whitespace-nowrap self-end sm:self-center"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {filteredBatches.length === 0 ? (
                <div className="py-10 text-center space-y-2 border border-dashed border-[#DADCE0] dark:border-[#3C4043] rounded-xl bg-[#F8F9FA]/50 dark:bg-[#282A2C]/50">
                  <Calendar className="w-8 h-8 text-[#5F6368] dark:text-[#9AA0A6] mx-auto opacity-40" />
                  <p className="text-sm font-semibold text-[#202124] dark:text-[#E8EAED]">
                    No batches match your filter
                  </p>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Try adjusting your search query or grade filter.
                  </p>
                  <div className="pt-2">
                    <ConsoleButton
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        setBatchSearch('');
                        setBatchGradeFilter('all');
                      }}
                    >
                      Reset Filters
                    </ConsoleButton>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {filteredBatches.map((batch, batchIdx) => {
                    const faculty = teachers.find(t => t.id === batch.teacherId);
                    const enrolled = batch.studentIds?.length || 0;
                    const capacity = batch.capacity || 0;
                    const capacityPct = capacity > 0 ? Math.min(100, Math.round((enrolled / capacity) * 100)) : 0;
                    const seatsLeft = Math.max(0, capacity - enrolled);
                    const schedule = `${(batch.scheduleDays || []).join(', ') || '—'} · ${batch.timeSlot || 'TBD'}`;
                    const batchAccentBorders = [
                      'border-t-4 border-t-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/15',
                      'border-t-4 border-t-violet-500 bg-violet-50/30 dark:bg-violet-950/15',
                      'border-t-4 border-t-sky-500 bg-sky-50/30 dark:bg-sky-950/15',
                      'border-t-4 border-t-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/15',
                      'border-t-4 border-t-rose-500 bg-rose-50/30 dark:bg-rose-950/15',
                      'border-t-4 border-t-teal-500 bg-teal-50/30 dark:bg-teal-950/15'
                    ];
                    const accentCls = batchAccentBorders[batchIdx % batchAccentBorders.length];

                    return (
                      <article key={batch.id} className={`app-surface flex h-full flex-col p-4.5 shadow-sm hover:shadow-md hover:border-[var(--fb-primary)]/40 transition-all ${accentCls}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <SubjectThumbnail subject={batch.subject} batchName={batch.name} size="sm" />
                            <div className="min-w-0">
                              <h3 className="truncate text-[15.5px] font-bold text-[var(--fb-text-primary)]" title={batch.name}>
                                {batch.name}
                              </h3>
                              <p className="mt-0.5 truncate text-[13px] font-medium text-[var(--fb-text-secondary)]">{batch.subject}</p>
                            </div>
                          </div>
                          <div className="flex-shrink-0 text-right">
                            <div className="text-[15.5px] font-bold tabular-nums text-[var(--fb-text-primary)]">
                              ₹{(batch.feeAmountMonthly ?? 0).toLocaleString('en-IN')}
                            </div>
                            <div className="text-[11px] text-[var(--fb-text-muted)]">per month</div>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--fb-border-subtle)] pt-3">
                          <BatchMetaRow icon={<BookOpen className="h-3.5 w-3.5" />} label="Class" value={batch.classGrade || '—'} />
                          <BatchMetaRow icon={<Building2 className="h-3.5 w-3.5" />} label="Classroom" value={batch.classroom || '—'} />
                          <BatchMetaRow icon={<UserCheck className="h-3.5 w-3.5" />} label="Faculty" value={faculty?.name || 'Unassigned'} />
                          <BatchMetaRow icon={<Calendar className="h-3.5 w-3.5" />} label="Schedule" value={schedule} />
                        </div>

                        <div className="mt-auto pt-4">
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="text-[var(--fb-text-secondary)]">Seat capacity</span>
                            <span className="font-medium text-[var(--fb-text-primary)] tabular-nums">
                              {enrolled} / {capacity || '—'}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--fb-bg-app)]">
                            <div
                              className={`h-full rounded-full ${seatsLeft === 0 ? 'bg-[var(--fb-status-warning)]' : 'bg-[var(--fb-primary)]'}`}
                              style={{ width: `${capacityPct}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-[11px] text-[var(--fb-text-secondary)]">
                            {seatsLeft > 0 ? `${seatsLeft} seats available` : 'Batch is full'}
                          </p>

                          {/* Quick batch navigation shortcuts */}
                          <div className="mt-3 pt-2.5 border-t border-[var(--fb-border-subtle)] flex items-center justify-between gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBatchFilter(batch.id);
                                setCurrentModule('students');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] bg-[var(--fb-primary)]/10 hover:bg-[var(--fb-primary)]/20 transition-colors"
                              title="View students in this batch"
                            >
                              <Users className="w-3 h-3" />
                              <span>Students ({enrolled})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAttBatchId(batch.id);
                                setCurrentModule('attendance');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors border border-emerald-200 dark:border-emerald-800/60"
                              title="Mark attendance for this batch"
                            >
                              <CalendarCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Attendance</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setCurrentModule('timetable')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6] bg-[#F1F3F4] dark:bg-[#282A2C] hover:bg-[#E8EAED] dark:hover:bg-[#3C4043] transition-colors"
                              title="View batch in timetable"
                            >
                              <Calendar className="w-3 h-3" />
                              <span>Schedule</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. DAILY ATTENDANCE */}
      {currentModule === 'attendance' && (
        <div className="space-y-5">
          <AttendanceInsights onNavigate={setCurrentModule} initialBatchId={attBatchId} />
        <ConsoleCard
          title="Daily Attendance Register"
          subtitle="Mark presence, late arrivals and dispatch automated WhatsApp alerts to parents"
          action={
            batches.length > 0 ? (
              <div className="flex items-center space-x-2">
                <select
                  value={attBatchId}
                  onChange={e => setAttBatchId(e.target.value)}
                  className="bg-[#F1F3F4] dark:bg-[#282A2C] border border-[#DADCE0] dark:border-[#3C4043] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#202124] dark:text-[#E8EAED]"
                >
                  {batches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={attDate}
                  onChange={e => setAttDate(e.target.value)}
                  className="bg-[#F1F3F4] dark:bg-[#282A2C] border border-[#DADCE0] dark:border-[#3C4043] rounded-lg px-2 py-1 text-xs text-[#202124] dark:text-[#E8EAED]"
                />
                <ConsoleButton
                  variant="primary"
                  size="xs"
                  icon={<CheckCircle className="w-3.5 h-3.5" />}
                  onClick={() => {
                    markBatchAllPresent(attBatchId, attDate);
                    showToast(`Marked all ${batchEnrolledStudents.length} students present for ${attDate}`, 'success');
                  }}
                >
                  Mark All Present
                </ConsoleButton>
              </div>
            ) : undefined
          }
        >
          {batches.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <CalendarCheck className="w-10 h-10 text-[#5F6368] dark:text-[#9AA0A6] mx-auto opacity-40" />
              <p className="text-sm font-semibold text-[#202124] dark:text-[#E8EAED]">
                No batches configured
              </p>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] max-w-sm mx-auto">
                Create a batch and enroll students to start tracking attendance and sending parent WhatsApp alerts.
              </p>
              <div className="pt-2">
                <ConsoleButton
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowAddBatchModal(true)}
                >
                  Create First Batch
                </ConsoleButton>
              </div>
            </div>
          ) : batchEnrolledStudents.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Users className="w-10 h-10 text-[#5F6368] dark:text-[#9AA0A6] mx-auto opacity-40" />
              <p className="text-sm font-semibold text-[#202124] dark:text-[#E8EAED]">
                No students enrolled in this batch
              </p>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] max-w-sm mx-auto">
                Admit students and allocate them to this batch to mark daily attendance.
              </p>
              <div className="pt-2">
                <ConsoleButton
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowAddStudentModal(true)}
                >
                  Admit Student
                </ConsoleButton>
              </div>
            </div>
          ) : (
          <div className="space-y-3">
            {/* Live Attendance Rollcall Summary & Quick Search */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pb-2 border-b border-[#DADCE0] dark:border-[#3C4043]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                  Present: {attSummary.present}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60">
                  Absent: {attSummary.absent}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                  Late: {attSummary.late}
                </span>
                {attSummary.unmarked > 0 && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    Unmarked: {attSummary.unmarked}
                  </span>
                )}
                <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                  Total: {attSummary.total}
                </span>
              </div>
              <div className="relative min-w-[180px] max-w-xs">
                <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#5F6368] dark:text-[#9AA0A6] pointer-events-none" />
                <input
                  type="text"
                  placeholder="Find student..."
                  value={attSearch}
                  onChange={e => setAttSearch(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] placeholder-[#5F6368] focus:outline-none focus:ring-1 focus:ring-[var(--fb-primary)]"
                />
              </div>
            </div>

            {filteredAttStudents.length === 0 ? (
              <p className="text-center text-xs text-[#5F6368] dark:text-[#9AA0A6] py-6">
                No students match "{attSearch}"
              </p>
            ) : (
              <div className="divide-y divide-[#DADCE0]/60 dark:divide-[#3C4043]">
                {filteredAttStudents.map(student => {
                  const rec = attendanceRecords.find(
                    a => a.batchId === attBatchId && a.studentId === student.id && a.date === attDate
                  );
                  const currentStatus = rec?.status ?? null;

                  return (
                    <div key={student.id} className="py-3 flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center space-x-3 min-w-0">
                        <StudentAvatar src={student.avatar} name={student.name} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#202124] dark:text-[#E8EAED] text-sm truncate">{student.name}</span>
                            {!rec && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                Not marked
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] truncate">
                            Roll: {student.rollNo} · Parent: {student.guardian?.fatherPhone || student.phone || '—'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1">
                        {[
                          { status: 'present', label: 'Present', activeBg: 'bg-emerald-600 text-white font-semibold' },
                          { status: 'absent', label: 'Absent', activeBg: 'bg-red-600 text-white font-semibold' },
                          { status: 'late', label: 'Late', activeBg: 'bg-amber-500 text-white font-semibold' }
                        ].map(btn => (
                          <button
                            key={btn.status}
                            onClick={() => {
                              markAttendance({
                                batchId: attBatchId,
                                studentId: student.id,
                                date: attDate,
                                status: btn.status as any
                              });
                            }}
                            className={`px-3 py-1 rounded text-xs font-medium transition cursor-pointer ${
                              currentStatus === btn.status
                                ? btn.activeBg
                                : 'bg-[#F1F3F4] dark:bg-[#282A2C] text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#E8EAED] dark:hover:bg-[#3C4043]'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {attendanceRecords.length > 0 && (
          <PaginationLoadStrip
            variant="bar"
            loadedCount={attendanceRecords.length}
            hasMore={attendanceHasMore}
            noun="attendance records"
            onLoadMore={() => void loadMoreAttendance()}
          />
        )}
        </ConsoleCard>
        </div>
      )}

      {/* 6. FEE & PAYMENT MANAGEMENT */}
      {currentModule === 'fees' && (
            <div className="space-y-4">
            <FeeInsights onNavigate={setCurrentModule} onSelectStatus={setInvoiceStatusFilter} />

            {/* Dedicated Overdue Recovery Action Center */}
            {overdueInvoices.length > 0 && (
              <ConsoleCard
                title={
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-bold text-sm text-[var(--fb-text-primary)]">
                      Overdue Fee Defaulters ({overdueInvoices.length})
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                      ₹{overdueInvoices.reduce((sum, inv) => sum + Math.max(0, (inv.netAmount ?? 0) - (inv.paidAmount ?? 0)), 0).toLocaleString('en-IN')} total overdue
                    </span>
                  </div>
                }
                subtitle="High-priority recovery console. Filter by overdue age, export reports for accounts, or recover via WhatsApp & desk QR."
                icon={<AlertCircle className="w-4 h-4 text-rose-500" />}
                action={
                  <div className="flex items-center gap-2">
                    <ConsoleButton
                      variant="secondary"
                      size="xs"
                      icon={<Download className="w-3.5 h-3.5" />}
                      onClick={handleExportOverdueCsv}
                    >
                      Export CSV
                    </ConsoleButton>
                    <ConsoleButton
                      variant={invoiceStatusFilter === 'overdue' ? 'primary' : 'secondary'}
                      size="xs"
                      onClick={() => setInvoiceStatusFilter(invoiceStatusFilter === 'overdue' ? 'all' : 'overdue')}
                    >
                      {invoiceStatusFilter === 'overdue' ? 'Showing Overdue' : 'Filter Ledger'}
                    </ConsoleButton>
                  </div>
                }
              >
                {/* Severity Breakdown Filters */}
                <div className="flex flex-wrap items-center gap-1.5 pb-2.5 mb-2 border-b border-[var(--fb-border-subtle)] text-xs">
                  <span className="text-[11px] font-medium text-[var(--fb-text-secondary)] mr-1">Overdue Age:</span>
                  <button
                    type="button"
                    onClick={() => setOverdueSeverity('all')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      overdueSeverity === 'all'
                        ? 'bg-[var(--fb-primary)] text-white shadow-xs'
                        : 'bg-[var(--fb-bg-surface-raised)] text-[var(--fb-text-secondary)] hover:text-[var(--fb-text-primary)]'
                    }`}
                  >
                    All ({overdueBreakdown.all})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverdueSeverity('week')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      overdueSeverity === 'week'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-[var(--fb-bg-surface-raised)] text-[var(--fb-text-secondary)] hover:text-[var(--fb-text-primary)]'
                    }`}
                  >
                    1–7 Days ({overdueBreakdown.week})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverdueSeverity('fortnight')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      overdueSeverity === 'fortnight'
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'bg-[var(--fb-bg-surface-raised)] text-[var(--fb-text-secondary)] hover:text-[var(--fb-text-primary)]'
                    }`}
                  >
                    8–14 Days ({overdueBreakdown.fortnight})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverdueSeverity('critical')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      overdueSeverity === 'critical'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-[var(--fb-bg-surface-raised)] text-[var(--fb-text-secondary)] hover:text-[var(--fb-text-primary)]'
                    }`}
                  >
                    15+ Days Critical ({overdueBreakdown.critical})
                  </button>
                </div>

                <div className="divide-y divide-[var(--fb-border-subtle)] max-h-80 overflow-y-auto custom-scrollbar">
                  {filteredOverdueInvoices.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[var(--fb-text-secondary)]">
                      No overdue students in this time bucket.
                    </div>
                  ) : (
                    filteredOverdueInvoices.map(inv => {
                      const student = students.find(s => s.id === inv.studentId);
                      const balance = Math.max(0, (inv.netAmount ?? 0) - (inv.paidAmount ?? 0));
                      const dueDate = nextPaymentDueDate(inv);
                      const daysOverdue = getDaysOverdue(dueDate);
                      const fatherPhone = student?.guardian.fatherPhone || student?.phone || '';

                      return (
                        <div key={inv.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-[var(--fb-text-primary)]">
                                {student?.name || 'Student'}
                              </span>
                              <span className="text-[11px] text-[var(--fb-text-secondary)]">
                                ({student?.classGrade || 'Class'})
                              </span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold font-mono ${
                                daysOverdue >= 15
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                                  : daysOverdue >= 8
                                    ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/20'
                                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                              }`}>
                                {daysOverdue} {daysOverdue === 1 ? 'day' : 'days'} overdue
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--fb-text-secondary)] flex items-center gap-2 flex-wrap">
                              <span>Invoice <span className="font-mono">{inv.invoiceNo}</span></span>
                              <span>·</span>
                              <span>Due since <span className="font-medium">{dueDate}</span></span>
                              <span>·</span>
                              <span className="font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                                ₹{balance.toLocaleString('en-IN')} pending
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <ConsoleButton
                              variant="secondary"
                              size="xs"
                              icon={<Share2 className="w-3 h-3 text-emerald-600" />}
                              onClick={() => {
                                setActiveWhatsappModal({
                                  title: `Overdue Fee Reminder for ${student?.name}`,
                                  phone: fatherPhone,
                                  message: `Dear Parent, reminder that coaching fee of ₹${balance.toLocaleString('en-IN')} for ${student?.name} is overdue since ${dueDate} (${daysOverdue} days late) at ${currentOrg.name}. Please settle immediately via UPI: ${currentOrg.upiId}.`
                                });
                              }}
                            >
                              WhatsApp
                            </ConsoleButton>

                            <ConsoleButton
                              variant="primary"
                              size="xs"
                              icon={<CreditCard className="w-3 h-3" />}
                              onClick={() => {
                                setSelectedInvoiceToCollect(inv.id);
                                setShowCollectFeeModal(true);
                              }}
                            >
                              Collect
                            </ConsoleButton>

                            <ConsoleButton
                              variant="ghost"
                              size="xs"
                              icon={<QrCode className="w-3 h-3" />}
                              onClick={() => setActiveUpiModalInvoice(inv)}
                              title="Desk QR"
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </ConsoleCard>
            )}
            {pendingPaymentSubmissions.some(submission => submission.status === 'pending_verification') && (
              <ConsoleCard
                title="UPI Reports Awaiting Verification"
                subtitle="Check each transfer in your bank or UPI account before settling it."
                icon={<ShieldCheck className="w-4 h-4" />}
              >
                <div className="divide-y divide-[#DADCE0] dark:divide-[#3C4043]">
                  {pendingPaymentSubmissions
                    .filter(submission => submission.status === 'pending_verification')
                    .map(submission => {
                      const student = students.find(item => item.id === submission.studentId);
                      const invoice = invoices.find(item => item.id === submission.invoiceId);
                      return (
                        <div key={submission.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 text-xs">
                            <div className="font-bold text-[#202124] dark:text-[#E8EAED]">
                              {student?.name || 'Student'} · ₹{submission.amount.toLocaleString('en-IN')}
                            </div>
                            <div className="text-[#5F6368] dark:text-[#9AA0A6]">
                              {invoice?.invoiceNo || submission.invoiceId} · UTR <span className="font-mono">{submission.transactionRef}</span>
                            </div>
                            <div className="text-[#5F6368] dark:text-[#9AA0A6]">
                              Submitted by {submission.submittedByName} · {new Date(submission.submittedAt).toLocaleString('en-IN')}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <ConsoleButton
                              variant="primary"
                              size="xs"
                              onClick={async () => {
                                if (!window.confirm('Confirm you have matched this UTR and amount in the center bank/UPI account.')) return;
                                try {
                                  await verifyPayment(submission.id);
                                  recordAudit({
                                    action: 'verify',
                                    targetType: 'payment',
                                    targetId: submission.invoiceId,
                                    summary: `Verified UPI payment of ₹${submission.amount.toLocaleString('en-IN')} (UTR ${submission.transactionRef}) submitted by ${submission.submittedByName}.`
                                  });
                                  showToast('UPI transfer verified and invoice settled.', 'success');
                                } catch (error) {
                                  showToast(error instanceof Error ? error.message : 'Could not verify payment.', 'error');
                                }
                              }}
                            >
                              Verify & Settle
                            </ConsoleButton>
                            <ConsoleButton
                              variant="secondary"
                              size="xs"
                              onClick={async () => {
                                try {
                                  await rejectPayment(submission.id);
                                  recordAudit({
                                    action: 'reject',
                                    targetType: 'payment',
                                    targetId: submission.invoiceId,
                                    summary: `Rejected UPI payment report of ₹${submission.amount.toLocaleString('en-IN')} (UTR ${submission.transactionRef}) submitted by ${submission.submittedByName}.`
                                  });
                                  showToast('Payment report rejected.', 'warning');
                                } catch (error) {
                                  showToast(error instanceof Error ? error.message : 'Could not reject payment.', 'error');
                                }
                              }}
                            >
                              Reject
                            </ConsoleButton>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </ConsoleCard>
            )}
            <DataTable
          columns={[
            {
              key: 'invoiceNo',
              header: 'Invoice & month',
              sortable: true,
              width: '170px',
              render: (inv) => (
                <div className="min-w-0">
                  <div className="truncate font-medium text-[var(--fb-text-primary)]">{inv.monthYear}</div>
                  <div className="truncate font-mono text-[11px] text-[var(--fb-text-secondary)]">{inv.invoiceNo}</div>
                </div>
              )
            },
            {
              key: 'student',
              header: 'Student',
              width: '180px',
              render: (inv) => {
                const student = students.find(s => s.id === inv.studentId);
                return (
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[var(--fb-text-primary)]">{student?.name || 'Student'}</div>
                    <div className="truncate text-[11px] text-[var(--fb-text-secondary)]">{student?.classGrade}</div>
                  </div>
                );
              }
            },
            {
              key: 'netAmount',
              header: 'Net fee',
              sortable: true,
              align: 'right',
              width: '120px',
              render: (inv) => (
                <span className="font-medium tabular-nums text-[var(--fb-text-primary)]">
                  ₹{(inv.netAmount ?? 0).toLocaleString('en-IN')}
                </span>
              )
            },
            {
              key: 'paidAmount',
              header: 'Paid',
              sortable: true,
              align: 'right',
              width: '120px',
              render: (inv) => (
                <span className="font-medium tabular-nums text-[var(--fb-status-success)]">
                  ₹{(inv.paidAmount ?? 0).toLocaleString('en-IN')}
                </span>
              )
            },
            {
              key: 'balance',
              header: 'Balance',
              align: 'right',
              width: '120px',
              render: (inv) => {
                const balance = Math.max(0, (inv.netAmount ?? 0) - (inv.paidAmount ?? 0));
                return (
                  <span
                    className={`font-semibold tabular-nums ${
                      balance > 0 ? 'text-[var(--fb-status-error)]' : 'text-[var(--fb-text-muted)]'
                    }`}
                  >
                    ₹{balance.toLocaleString('en-IN')}
                  </span>
                );
              }
            },
            {
              key: 'dueDate',
              header: 'Due date',
              width: '150px',
              render: (inv) => {
                const dueDate = nextPaymentDueDate(inv);
                const isOverdue = inv.status !== 'paid' && dueDate < todayStr;
                return (
                  <div className="min-w-0">
                    <div
                      className={`truncate font-medium tabular-nums ${
                        isOverdue ? 'text-[var(--fb-status-error)]' : 'text-[var(--fb-text-primary)]'
                      }`}
                      title={isOverdue ? 'Overdue' : 'Next payment due'}
                    >
                      {dueDate}
                    </div>
                    {inv.installments && inv.installments.length > 0 && (
                      <div className="truncate text-[11px] text-[var(--fb-text-secondary)]">
                        {installmentsSummary(inv.installments).paidCount}/{inv.installments.length} instalments paid
                      </div>
                    )}
                  </div>
                );
              }
            },
            {
              key: 'status',
              header: 'Status',
              sortable: true,
              align: 'center',
              width: '130px',
              render: (inv) => {
                const reportedPending = pendingPaymentSubmissions.some(
                  submission => submission.invoiceId === inv.id && submission.status === 'pending_verification'
                );
                return (
                  <StatusChip
                    label={reportedPending ? 'verification pending' : inv.status.replace('_', ' ')}
                    variant={
                      inv.status === 'paid'
                        ? 'success'
                        : reportedPending
                          ? 'info'
                          : inv.status === 'overdue'
                            ? 'error'
                            : 'warning'
                    }
                    dot={false}
                  />
                );
              }
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              width: '64px',
              render: (inv) => {
                const isPaid = inv.status === 'paid';
                const student = students.find(s => s.id === inv.studentId);
                const balance = (inv.netAmount ?? 0) - (inv.paidAmount ?? 0);

                return (
                  <ActionDropdown
                    label={`Invoice actions for ${inv.invoiceNo}`}
                    items={[
                      ...(inv.installments && inv.installments.length > 0
                        ? [
                            {
                              label: 'View instalments',
                              icon: <Calendar className="h-3.5 w-3.5" />,
                              onClick: () => {
                                setInstallmentInvoiceId(inv.id);
                                setShowInstallmentsModal(true);
                              }
                            }
                          ]
                        : []),
                      ...((inv.paidAmount ?? 0) > 0
                        ? [
                            {
                              label: 'Print receipt',
                              icon: <FileText className="h-3.5 w-3.5" />,
                              onClick: () => setActiveReceiptInvoice(inv)
                            }
                          ]
                        : []),
                      ...(!isPaid
                        ? [
                            {
                              label: 'Record payment',
                              icon: <CreditCard className="h-3.5 w-3.5 text-[var(--fb-status-success)]" />,
                              onClick: () => {
                                setSelectedInvoiceToCollect(inv.id);
                                setShowCollectFeeModal(true);
                              }
                            },
                            {
                              label: 'Counter UPI QR',
                              icon: <QrCode className="h-3.5 w-3.5" />,
                              onClick: () => setActiveUpiModalInvoice(inv)
                            },
                            {
                              label: 'Send reminder',
                              icon: <Share2 className="h-3.5 w-3.5" />,
                              onClick: () => {
                                const fatherPhone = student?.guardian.fatherPhone || student?.phone || '';
                                const dueAmount = inv.installments && inv.installments.length ? nextPaymentDueAmount(inv) : (balance ?? 0);
                                const dueOn = nextPaymentDueDate(inv);
                                setActiveWhatsappModal({
                                  title: `Fee Due Reminder for ${student?.name}`,
                                  phone: fatherPhone,
                                  message: `Dear Parent, gentle reminder that the coaching fee of ₹${dueAmount.toLocaleString('en-IN')} for ${student?.name} is due on ${dueOn} at ${currentOrg.name}. You can pay directly via UPI ID: ${currentOrg.upiId}.`
                                });
                              }
                            }
                          ]
                        : [])
                    ]}
                  />
                );
              }
            }
          ]}
          minWidth={1100}
          data={filteredInvoices}
          footerExtra={
            invoicesHasMore ? (
              <PaginationLoadStrip
                variant="inline"
                loadedCount={invoices.length}
                hasMore
                noun="invoices"
                onLoadMore={() => void loadMoreInvoices()}
              />
            ) : undefined
          }
          keyExtractor={(inv) => inv.id}
          searchPlaceholder="Search invoices by student, roll no or number..."
          onSearchChange={setInvoiceSearch}
          filterComponent={
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All', count: invoices.length },
                { id: 'pending', label: 'Pending dues', count: invoices.filter(i => i.status === 'pending' || i.status === 'partially_paid').length },
                { id: 'overdue', label: 'Overdue', count: invoices.filter(i => i.status === 'overdue' || (i.status !== 'paid' && nextPaymentDueDate(i) < todayStr)).length },
                { id: 'paid', label: 'Settled', count: invoices.filter(i => i.status === 'paid').length },
                ...(pendingPaymentSubmissions.some(s => s.status === 'pending_verification')
                  ? [{ id: 'verification', label: 'Needs verification', count: pendingPaymentSubmissions.filter(s => s.status === 'pending_verification').length }]
                  : [])
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInvoiceStatusFilter(tab.id as any)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                    invoiceStatusFilter === tab.id
                      ? 'bg-[var(--fb-primary)] text-white shadow-xs'
                      : 'bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] text-[var(--fb-text-secondary)] hover:text-[var(--fb-text-primary)] hover:bg-[var(--fb-bg-surface-hover)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    invoiceStatusFilter === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-black/[0.06] dark:bg-white/[0.08] text-[var(--fb-text-secondary)]'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              ))}

              {(invoiceSearch || invoiceStatusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setInvoiceSearch('');
                    setInvoiceStatusFilter('all');
                  }}
                  className="text-xs text-[var(--fb-primary)] hover:underline font-medium px-1 cursor-pointer ml-1"
                >
                  Reset
                </button>
              )}
            </div>
          }
          toolbarActions={
            <div className="flex items-center gap-2">
              <ConsoleButton
                variant="secondary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setGenStudentId(prev => prev || students[0]?.id || '');
                  setGenDueDate(getIndiaDateString());
                  setShowGenerateInvoiceModal(true);
                }}
              >
                Generate Invoice
              </ConsoleButton>
              <ConsoleButton
                variant="primary"
                size="sm"
                icon={<CreditCard className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (invoices.length > 0) {
                    const firstUnpaid = invoices.find(i => i.status !== 'paid') || invoices[0];
                    setSelectedInvoiceToCollect(firstUnpaid.id);
                    setShowCollectFeeModal(true);
                  } else {
                    showToast('No invoices exist yet. Please generate an invoice first.', 'info');
                    setGenStudentId(students[0]?.id || '');
                    setGenDueDate(getIndiaDateString());
                    setShowGenerateInvoiceModal(true);
                  }
                }}
              >
                Record Fee
              </ConsoleButton>
            </div>
          }
        />
        </div>
      )}

      {/* 7b. TEST & PAPER STUDIO */}
      {currentModule === 'teststudio' && (
        <div className="space-y-5">
          <TestStudioModule
            myBatches={batches
              .filter(b => selectedBranchId === 'all' || b.branchId === selectedBranchId)
              .map(b => ({ id: b.id, name: b.name, subject: b.subject, classGrade: b.classGrade || '', branchId: b.branchId }))}
            teacherId={currentUser?.id || 'admin'}
          />
        </div>
      )}

      {/* 7. EXAMS & RESULTS */}
      {currentModule === 'exams' && (
        <div className="space-y-5">
          <ExamInsights onNavigate={setCurrentModule} />
        <ConsoleCard
          title="Diagnostic Tests & Examinations"
          subtitle="Schedule unit tests, record student marks, and view rank percentiles"
          action={
            <ConsoleButton
              variant="primary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowNewExamModal(true)}
            >
              Schedule Test
            </ConsoleButton>
          }
        >
          {exams.length === 0 ? (
            <div className="py-6">
              <EmptyStateIllustration
                kind="no-exams"
                title="No diagnostic tests or exams scheduled"
                description="Schedule your center's first mock test, unit exam, or board assessment to record and track student performance."
                actionText="Schedule First Test"
                actionIcon={<Plus className="w-3.5 h-3.5" />}
                onAction={() => setShowNewExamModal(true)}
              />
            </div>
          ) : (
            <div className="space-y-3">
              {exams.map(exam => {
                const batch = batches.find(b => b.id === exam.batchId);
                const resultsCount = examResults.filter(r => r.examId === exam.id).length;
                const air = exam.isAllIndia ? externalStats(examResults, exam.id) : null;

                return (
                  <div
                    key={exam.id}
                    className="p-4 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#202124] dark:text-[#E8EAED] flex items-center gap-2">
                        <span className="truncate">{exam.title}</span>
                        {exam.isAllIndia && (
                          <StatusChip
                            label={air && air.withAir > 0 ? `AIR ${air.bestRank}` : 'AIR Ready'}
                            variant="info"
                            size="xs"
                          />
                        )}
                      </div>
                      <div className="text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                        Batch: {batch?.name} · Subject: {exam.subject}
                      </div>
                      <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                        Date: {exam.examDate} · Max Marks: {exam.maxMarks}
                      </div>
                      {air && air.withAir > 0 && (
                        <div className="text-[11px] text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] mt-1 font-semibold">
                          All-India ranks imported for {air.withAir}/{air.total || air.withAir} learner(s)
                          {air.bestRank ? ` · Best AIR ${air.bestRank}` : ''}
                          {air.averagePercentile != null ? ` · Avg percentile ${air.averagePercentile}` : ''}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusChip
                        label={resultsCount > 0 ? `${resultsCount} Graded` : 'Scheduled'}
                        variant={resultsCount > 0 ? 'success' : 'neutral'}
                        size="xs"
                      />
                      {exam.isAllIndia && (
                        <ConsoleButton
                          variant="secondary"
                          size="xs"
                          icon={<Upload className="w-3 h-3 text-[var(--fb-primary)]" />}
                          onClick={() => {
                            setAirExamId(exam.id);
                            setAirSheet('');
                            setShowImportAirModal(true);
                          }}
                        >
                          Import AIR
                        </ConsoleButton>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ConsoleCard>
        </div>
      )}

      {/* 8. TIMETABLE (F6) — weekly schedule + live class links */}
      {currentModule === 'timetable' && <TimetableModule />}

      {/* 8b. SYLLABUS COVERAGE (F7) */}
      {currentModule === 'syllabus' && <SyllabusOverview />}

      {/* 8c. PTM SCHEDULER (F8) — parent–teacher meetings */}
      {currentModule === 'ptm' && <PtmAdminPanel />}

      {/* 8d. SESSION ROLLOVER (F12) — new academic year wizard */}
      {currentModule === 'rollover' && <RolloverModule />}

      {/* 9. ANNOUNCEMENTS */}
      {currentModule === 'announcements' && (
        <ConsoleCard
          title="Announcements & Broadcast System"
          subtitle="Publish urgent notices, holiday schedules, and WhatsApp broadcast templates"
          action={
            <ConsoleButton
              variant="blue"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowNewNoticeModal(true)}
            >
              Broadcast Notice
            </ConsoleButton>
          }
        >
          {announcements.length === 0 ? (
            <div className="py-6">
              <EmptyStateIllustration
                kind="no-announcements"
                title="No announcements broadcast yet"
                description="Send urgent circulars, exam dates, holiday schedules, and event notices to students and parents."
                actionText="Broadcast Notice"
                actionIcon={<Megaphone className="w-3.5 h-3.5" />}
                onAction={() => setShowNewNoticeModal(true)}
              />
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map(ann => (
                <div
                  key={ann.id}
                  className="p-4 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] space-y-3 text-xs"
                >
                  {ann.imageUrl && (
                    <div className="relative w-full h-40 sm:h-48 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-[#DADCE0]/60 dark:border-[#3C4043]">
                      <img
                        src={ann.imageUrl}
                        alt={ann.title}
                        loading="lazy"
                        className="w-full h-full object-cover object-center"
                        onError={e => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-[#202124] dark:text-[#E8EAED]">{ann.title}</span>
                    <StatusChip label={ann.targetAudience} variant="info" size="xs" />
                  </div>
                  <p className="text-[#3C4043] dark:text-[#C4C7C5] leading-relaxed whitespace-pre-wrap">{ann.content}</p>
                  <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
                    Posted by {ann.createdBy} · {ann.createdAt.split('T')[0]}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ConsoleCard>
      )}

      {/* 10. ASSIGNMENTS */}
      {currentModule === 'assignments' && (
        <ConsoleCard
          title="Homework & Assignments"
          subtitle="Manage assigned coursework, submission deadlines, and student homework completion"
        >
          {assignments.length === 0 ? (
            <div className="py-6">
              <EmptyStateIllustration
                kind="generic"
                title="No assignments issued yet"
                description="Faculty can upload and distribute daily practice problems and chapter homework here."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {assignments.map(assign => {
                const batch = batches.find(b => b.id === assign.batchId);
                return (
                  <div
                    key={assign.id}
                    className="p-4 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] flex items-center justify-between text-xs gap-3"
                  >
                    <div>
                      <div className="font-semibold text-sm text-[#202124] dark:text-[#E8EAED]">{assign.title}</div>
                      <div className="text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                        {assign.subject} · {batch?.name} · Due: {assign.dueDate}
                      </div>
                      <p className="text-[#5F6368] dark:text-[#9AA0A6] mt-1 text-[11px]">{assign.description}</p>
                    </div>
                    <StatusChip label={`${assign.submissions.length} Submitted`} variant="info" size="xs" />
                  </div>
                );
              })}
            </div>
          )}
        </ConsoleCard>
      )}

      {/* 11. STUDY MATERIAL */}
      {currentModule === 'materials' && (
        <ConsoleCard
          title="Study Material & Digital Library"
          subtitle="Curated NCERT solutions, formula sheets, lecture notes, and chapter summaries"
          action={
            <ConsoleButton
              variant="primary"
              size="sm"
              icon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => setShowUploadMaterialModal(true)}
            >
              Upload Material
            </ConsoleButton>
          }
        >
          {studyMaterials.length === 0 ? (
            <div className="py-6">
              <EmptyStateIllustration
                kind="no-materials"
                title="No study materials uploaded"
                description="Share revision sheets, NCERT solutions, and test notes with your students."
                actionText="Upload First Resource"
                actionIcon={<Upload className="w-3.5 h-3.5" />}
                onAction={() => setShowUploadMaterialModal(true)}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {studyMaterials.map(mat => (
                <div
                  key={mat.id}
                  className="p-4 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] flex flex-col justify-between space-y-3 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center space-x-2 text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)]">
                        <FolderOpen className="w-4 h-4" />
                        <span className="font-medium text-[11px] uppercase tracking-wider">{mat.type}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteStudyMaterial(mat.id)}
                        className="text-[#5F6368] hover:text-[#D93025] dark:text-[#9AA0A6] dark:hover:text-[#F28B82] p-1 rounded transition"
                        title="Delete material"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="font-semibold text-sm text-[#202124] dark:text-[#E8EAED]">{mat.title}</div>
                    <div className="text-[#5F6368] dark:text-[#9AA0A6] text-[11px]">{mat.subject} · {mat.fileSize}</div>
                    {mat.chapterTopic && (
                      <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] mt-1 bg-white dark:bg-[#1E1F20] px-2 py-0.5 rounded border border-[#DADCE0] dark:border-[#3C4043] inline-block">
                        Topic: {mat.chapterTopic}
                      </div>
                    )}
                  </div>

                  <a
                    href={mat.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-1.5 px-3 bg-white dark:bg-[#1E1F20] border border-[#DADCE0] dark:border-[#3C4043] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg font-medium text-center transition flex items-center justify-center space-x-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Resource</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </ConsoleCard>
      )}

      {/* 12. TEACHERS DIRECTORY */}
      {currentModule === 'teachers' && (
        <div className="space-y-4">
          {/* Faculty KPI Quick Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl border border-indigo-200/75 border-t-4 border-t-indigo-500 bg-indigo-50/55 dark:border-indigo-800/40 dark:border-t-indigo-400 dark:bg-indigo-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-indigo-700 dark:text-indigo-300">Total Faculty</div>
              <div className="text-2xl font-extrabold text-[#0F172A] dark:text-[#E8EAED] mt-1">{teachers.length}</div>
              <div className="text-xs text-[#475569] dark:text-[#9AA0A6] mt-0.5">Teaching instructors</div>
            </div>
            <div className="p-4 rounded-xl border border-sky-200/75 border-t-4 border-t-sky-500 bg-sky-50/55 dark:border-sky-800/40 dark:border-t-sky-400 dark:bg-sky-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-sky-700 dark:text-sky-300">Subjects Taught</div>
              <div className="text-2xl font-extrabold text-sky-700 dark:text-sky-300 mt-1">
                {availableTeacherSubjects.length}
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9AA0A6] mt-0.5">Distinct curriculums</div>
            </div>
            <div className="p-4 rounded-xl border border-emerald-200/75 border-t-4 border-t-emerald-500 bg-emerald-50/55 dark:border-emerald-800/40 dark:border-t-emerald-400 dark:bg-emerald-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">Batches Covered</div>
              <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                {teacherAssignedBatchCount} <span className="text-sm font-semibold text-[#475569] dark:text-[#9AA0A6]">/ {batches.length}</span>
              </div>
              <div className="text-xs text-[#475569] dark:text-[#9AA0A6] mt-0.5">Batches with faculty</div>
            </div>
            <div className="p-4 rounded-xl border border-violet-200/75 border-t-4 border-t-violet-500 bg-violet-50/55 dark:border-violet-800/40 dark:border-t-violet-400 dark:bg-violet-950/20 shadow-sm">
              <div className="text-[13px] font-semibold text-violet-700 dark:text-violet-300">Active Faculty</div>
              <div className="text-2xl font-extrabold text-[#0F172A] dark:text-[#E8EAED] mt-1">
                {teachers.filter(t => t.status !== 'on_leave').length}
              </div>
              <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-0.5">On duty & available</div>
            </div>
          </div>

          <ConsoleCard
            title="Faculty & Teachers Directory"
            subtitle="Instructor profiles, assigned subjects, contact details, and teaching schedules"
            action={
              <div className="flex items-center gap-2">
                <ConsoleButton
                  variant="secondary"
                  size="sm"
                  icon={<Sparkles className="w-3.5 h-3.5 text-[#FFA000]" />}
                  onClick={handleCleanDuplicates}
                  title="Merge duplicate faculty profiles & clean up redundant records"
                >
                  Clean Up Duplicates
                </ConsoleButton>
                <ConsoleButton
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowAddTeacherModal(true)}
                >
                  Add Faculty
                </ConsoleButton>
              </div>
            }
          >
            {teachers.length === 0 ? (
              <div className="py-6">
                <EmptyStateIllustration
                  kind="no-teachers"
                  title="No faculty members added yet"
                  description="Register teaching faculty, record their educational qualifications, and assign them to specific subject batches."
                  actionText="Add First Faculty"
                  actionIcon={<Plus className="w-3.5 h-3.5" />}
                  onAction={() => setShowAddTeacherModal(true)}
                />
              </div>
            ) : (
              <div className="space-y-4">
                {/* Search & Subject Filter Toolbar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pb-2 border-b border-[#DADCE0] dark:border-[#3C4043]">
                  <div className="flex flex-1 items-center gap-2 flex-wrap">
                    <div className="relative flex-1 min-w-[200px] max-w-md">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#5F6368] dark:text-[#9AA0A6] pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search faculty by name, phone, qualification, subject..."
                        value={teacherSearch}
                        onChange={e => setTeacherSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] placeholder-[#5F6368] focus:outline-none focus:ring-1 focus:ring-[var(--fb-primary)]"
                      />
                    </div>
                    {availableTeacherSubjects.length > 0 && (
                      <select
                        aria-label="Filter faculty by subject"
                        value={teacherSubjectFilter}
                        onChange={e => setTeacherSubjectFilter(e.target.value)}
                        className="text-xs px-2.5 py-1.5 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-1 focus:ring-[var(--fb-primary)]"
                      >
                        <option value="all">All Subjects ({availableTeacherSubjects.length})</option>
                        {availableTeacherSubjects.map(sub => (
                          <option key={sub} value={sub}>{sub}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  {(teacherSearch.trim() || teacherSubjectFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherSearch('');
                        setTeacherSubjectFilter('all');
                      }}
                      className="text-xs text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] hover:underline whitespace-nowrap self-end sm:self-center"
                    >
                      Clear filters
                    </button>
                  )}
                </div>

                {/* Faculty Card Grid or Empty Search */}
                {filteredTeachers.length === 0 ? (
                  <div className="py-10 text-center space-y-2 border border-dashed border-[#DADCE0] dark:border-[#3C4043] rounded-xl bg-[#F8F9FA]/50 dark:bg-[#282A2C]/50">
                    <Users className="w-8 h-8 text-[#5F6368] dark:text-[#9AA0A6] mx-auto opacity-40" />
                    <p className="text-sm font-semibold text-[#202124] dark:text-[#E8EAED]">
                      No faculty match your filters
                    </p>
                    <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                      Try adjusting your search keyword or subject filter.
                    </p>
                    <div className="pt-2">
                      <ConsoleButton
                        variant="secondary"
                        size="xs"
                        onClick={() => {
                          setTeacherSearch('');
                          setTeacherSubjectFilter('all');
                        }}
                      >
                        Reset Filters
                      </ConsoleButton>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredTeachers.map((t, teacherIdx) => {
                      const cleanPhone = t.phone ? t.phone.replace(/[^0-9]/g, '').slice(-10) : '';
                      const assignedBatches = (t.assignedBatchIds || [])
                        .map(bId => batches.find(b => b.id === bId))
                        .filter(Boolean) as Batch[];
                      const teacherAccentBorders = [
                        'border-t-4 border-t-violet-500 bg-violet-50/30 dark:bg-violet-950/15',
                        'border-t-4 border-t-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/15',
                        'border-t-4 border-t-teal-500 bg-teal-50/30 dark:bg-teal-950/15',
                        'border-t-4 border-t-sky-500 bg-sky-50/30 dark:bg-sky-950/15',
                        'border-t-4 border-t-rose-500 bg-rose-50/30 dark:bg-rose-950/15'
                      ];
                      const teacherCardAccent = teacherAccentBorders[teacherIdx % teacherAccentBorders.length];

                      return (
                        <div
                          key={t.id}
                          className={`p-4.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] space-y-3 text-[13px] flex flex-col justify-between shadow-sm hover:shadow-md hover:border-[var(--fb-primary)]/40 transition-all ${teacherCardAccent}`}
                        >
                          <div className="space-y-3">
                            {/* Header: Avatar, Name, Qualification, UID */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center space-x-3">
                                <StudentAvatar src={t.avatar} name={t.name} size="md" />
                                <div>
                                  <div className="font-bold text-[15px] text-[#0F172A] dark:text-[#E8EAED]">{t.name}</div>
                                  <div className="text-xs font-medium text-[#475569] dark:text-[#9AA0A6]">{t.qualification || 'Faculty Member'}</div>
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                <span className="font-mono font-bold text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                                  Faculty #{t.integerId || (filteredTeachers.indexOf(t) + 1)}
                                </span>
                                <span className="font-mono text-[10px] text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800 whitespace-nowrap">
                                  UID: {t.userId || t.id.slice(0, 8)}
                                </span>
                              </div>
                            </div>

                            {/* Subjects Chips */}
                            <div className="pt-2 border-t border-[#DADCE0]/60 dark:border-[#3C4043] space-y-1.5">
                              <div className="text-[11px] uppercase font-bold tracking-wider text-[#475569] dark:text-[#9AA0A6]">
                                Subjects
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {t.subjects && t.subjects.length > 0 ? (
                                  t.subjects.map(sub => (
                                    <span
                                      key={sub}
                                      className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50"
                                    >
                                      {sub}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] italic">No subjects specified</span>
                                )}
                              </div>
                            </div>

                            {/* Assigned Batches Chips */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-[10px] uppercase font-bold tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">
                                  Assigned Batches ({assignedBatches.length})
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const currentIds = Array.from(
                                      new Set([
                                        ...(t.assignedBatchIds || []),
                                        ...batches.filter(b => b.teacherId === t.id).map(b => b.id)
                                      ])
                                    );
                                    setAllottingTeacher(t);
                                    setAllottedBatchIds(currentIds);
                                  }}
                                  className="text-[11px] font-semibold text-[var(--fb-primary)] hover:underline cursor-pointer"
                                >
                                  + Allot Batches
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {assignedBatches.length > 0 ? (
                                  assignedBatches.map(b => (
                                    <span
                                      key={b.id}
                                      title={b.timeSlot ? `Time: ${b.timeSlot}${b.classroom ? ` · Room: ${b.classroom}` : ''}` : undefined}
                                      className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] border border-[#DADCE0] dark:border-[#3C4043]"
                                    >
                                      {b.name}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] italic">No batches assigned yet</span>
                                )}
                              </div>
                            </div>

                            {/* Contact & Schedule Shortcuts */}
                            <div className="pt-2 border-t border-[#DADCE0]/60 dark:border-[#3C4043] flex items-center gap-1.5 flex-wrap">
                              {cleanPhone && (
                                <a
                                  href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${t.name} sir/ma'am, `)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors border border-emerald-200 dark:border-emerald-800/60"
                                  title={`WhatsApp ${t.name}`}
                                >
                                  <MessageSquare className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                              {cleanPhone && (
                                <a
                                  href={`tel:${cleanPhone}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[#202124] dark:text-[#E8EAED] bg-white dark:bg-[#1E1F20] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] transition-colors border border-[#DADCE0] dark:border-[#3C4043]"
                                  title={`Call ${t.phone}`}
                                >
                                  <Phone className="w-3 h-3 text-[#5F6368] dark:text-[#9AA0A6]" />
                                  <span>{t.phone}</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => setCurrentModule('timetable')}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] bg-[var(--fb-primary)]/10 hover:bg-[var(--fb-primary)]/20 transition-colors border border-[var(--fb-primary)]/20"
                                title="View timetable schedule"
                              >
                                <Calendar className="w-3 h-3" />
                                <span>Schedule</span>
                              </button>
                            </div>
                          </div>

                          {/* Footer: Vacate & Edit */}
                          <div className="pt-2 border-t border-[#DADCE0]/60 dark:border-[#3C4043] flex items-center justify-between gap-2">
                            <ConsoleButton
                              variant="danger"
                              size="xs"
                              icon={<Trash2 className="w-3 h-3 text-[#D93025]" />}
                              onClick={() => setTeacherToVacate(t)}
                            >
                              Vacate Faculty
                            </ConsoleButton>
                            <ConsoleButton
                              variant="secondary"
                              size="xs"
                              icon={<UserCheck className="w-3 h-3 text-[var(--fb-primary)]" />}
                              onClick={() => {
                                const teacherUser: User = {
                                  id: t.id,
                                  name: t.name,
                                  email: t.email,
                                  phone: t.phone,
                                  avatar: t.avatar,
                                  role: 'TEACHER',
                                  orgId: currentOrg.id,
                                  qualification: t.qualification,
                                  subjects: t.subjects
                                };
                                setEditingPerson(teacherUser);
                              }}
                            >
                              Edit Profile
                            </ConsoleButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </ConsoleCard>
        </div>
      )}

      {/* 13. PARENTS DIRECTORY */}
      {currentModule === 'parents' && (
        <AdminParentsModule onEditPerson={setEditingPerson} />
      )}

      {/* 13b. UNIFIED PEOPLE DIRECTORY (admin only) — every student, faculty & parent in one register */}
      {!isStaff && currentModule === 'directory' && (
        <PeopleDirectoryModule onEditPerson={setEditingPerson} />
      )}

      {/* 14. VIDYACHAT / SLACK MESSAGES */}
      {(currentModule === 'discussions' || currentModule === 'messages') && (
        <InstituteMessenger className="mt-2" />
      )}

      {/* 15. ANALYTICS & REPORTS */}
      {/* 14. AUDIT TRAIL & SECURE BACKUP (F1) */}
      {!isStaff && currentModule === 'audit' && <AuditTrailModule />}

      {/* 16. ADMISSION LEADS PIPELINE (F2) — staff + admin desk function */}
      {currentModule === 'inquiries' && <InquiriesModule onConvert={handleConvertInquiry} />}

      {/* 17. LEAVE REQUESTS & ABSENCES (F3) — staff + admin desk function */}
      {currentModule === 'leaves' && <LeavesModule />}

      {/* 18. STAFF OPS (F4) — faculty self-attendance grid + salary slips (admin only) */}
      {!isStaff && currentModule === 'staffops' && <StaffOpsModule />}

      {/* 19. PROFIT & LOSS (F5) — expense ledger + cash-basis P&L (admin only) */}
      {!isStaff && currentModule === 'finance' && <FinanceModule />}

      {/* 15. ANALYTICS & REPORTS — verified, tenant-scoped visualizations */}
      {!isStaff && (currentModule === 'analytics' || currentModule === 'reports') && (
        <Suspense
          fallback={
            <div className="py-12 text-center text-xs text-[var(--fb-text-secondary)]">
              Loading analytics charts…
            </div>
          }
        >
          <AnalyticsDashboard
            mode={currentModule === 'reports' ? 'reports' : 'analytics'}
            onNavigate={setCurrentModule}
          />
        </Suspense>
      )}

      {/* 16. SETTINGS & UPI BANKING CONFIGURATION */}
      {!isStaff && currentModule === 'settings' && (
        <div className="space-y-6 max-w-4xl">
          {/* Card 1: Direct Fee Counter UPI & Banking Gateway */}
          <ConsoleCard
            title="Institute Fee Counter UPI & Banking"
            subtitle="Configure your official UPI ID so parents can scan and pay course fees directly into your bank account"
            action={
              <div className="flex items-center space-x-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/50">
                  <CheckCircle className="w-3 h-3 mr-1 text-emerald-600 dark:text-emerald-400" />
                  Direct UPI Active
                </span>
              </div>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left 2 Cols: Form to edit and save UPI settings */}
              <form onSubmit={handleSaveUpiSettings} className="md:col-span-2 space-y-4 text-xs">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                    Institute Fee Counter UPI ID <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={upiSettingsId}
                      onChange={e => setUpiSettingsId(e.target.value)}
                      placeholder="e.g. apexacademy@okhdfcbank or 9876543210@paytm"
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                    />
                    <QrCode className="w-4 h-4 text-[#188038] dark:text-[#81C995] absolute left-2.5 top-3" />
                  </div>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-1">
                    This UPI ID is embedded into parent fee invoices, WhatsApp reminders, and counter receipt modals.
                  </p>
                </div>

                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                    Beneficiary / Merchant Name (Shown on Google Pay / PhonePe)
                  </label>
                  <input
                    type="text"
                    value={upiMerchantName}
                    onChange={e => setUpiMerchantName(e.target.value)}
                    placeholder="e.g. APEX IIT ACADEMY FEE COUNTER"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] font-medium focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                  />
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-1">
                    Parents will see this verified name inside their banking app when scanning the fee payment QR code.
                  </p>
                </div>

                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40 text-[11px] text-emerald-800 dark:text-emerald-200 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>0% Commission · Direct Bank Settlement</span>
                  </div>
                  <p className="text-[#5F6368] dark:text-emerald-300/80 leading-relaxed">
                    VidyaOS does not hold or touch your institute's funds. All UPI transactions route directly through NPCI / UPI rails into your registered bank account with zero deduction.
                  </p>
                </div>

                <div className="pt-1 flex items-center gap-3">
                  <ConsoleButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={isSavingUpi}
                    icon={<Check className="w-4 h-4" />}
                  >
                    Save UPI Settings
                  </ConsoleButton>

                  {upiSaveSuccess && (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      Saved & Synchronized to Firestore!
                    </span>
                  )}
                </div>
              </form>

              {/* Right Col: Live Dynamic UPI QR Preview */}
              <div className="bg-[#F8F9FA] dark:bg-[#282A2C] p-4 rounded-2xl border border-[#DADCE0] dark:border-[#3C4043] flex flex-col items-center justify-center text-center space-y-3">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">
                  Live Counter QR Preview
                </span>

                <div className="p-3 bg-white rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`upi://pay?pa=${upiSettingsId || 'coaching@upi'}&pn=${encodeURIComponent(upiMerchantName || currentOrg.name)}&cu=INR`)}`}
                    alt="Institute Fee Counter UPI QR"
                    className="w-32 h-32 object-contain"
                  />
                </div>

                <div className="w-full space-y-1 text-center">
                  <div className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate px-2" title={upiSettingsId}>
                    {upiSettingsId || 'Not configured yet'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate px-2">
                    {upiMerchantName || currentOrg.name}
                  </div>
                </div>

                {/* Supported UPI Apps */}
                <div className="pt-1 border-t border-slate-200 dark:border-slate-700/60 w-full flex items-center justify-center gap-2 text-[10px] text-slate-500 font-bold">
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">GPay</span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">PhonePe</span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300">Paytm</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">BHIM</span>
                </div>
              </div>
            </div>
          </ConsoleCard>

          {/* Card 2: Institute Profile & Campus Details */}
          <ConsoleCard
            title="Institute Profile (Coaching / Exam Prep)"
            subtitle="Campus address, director information, branding, and branch network"
            action={
              isEditingProfile ? (
                <div className="flex items-center gap-2">
                  <ConsoleButton
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleCancelProfileEdit}
                  >
                    Cancel
                  </ConsoleButton>
                  <ConsoleButton
                    type="button"
                    variant="primary"
                    size="xs"
                    loading={isSavingProfile}
                    onClick={handleSaveProfile}
                    icon={<Check className="w-3.5 h-3.5" />}
                  >
                    Save Changes
                  </ConsoleButton>
                </div>
              ) : (
                <ConsoleButton
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => setIsEditingProfile(true)}
                  icon={<Edit2 className="w-3.5 h-3.5" />}
                >
                  Edit Profile
                </ConsoleButton>
              )
            }
          >
            {isEditingProfile ? (
              <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                      Institute Display Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={e => setProfileName(e.target.value)}
                      placeholder="e.g. Apex IIT Academy"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                      Logo Monogram (2-4 Chars)
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={profileLogoText}
                      onChange={e => setProfileLogoText(e.target.value.toUpperCase())}
                      placeholder="e.g. APEX"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] font-mono font-bold tracking-wider focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40 uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                      Tagline & Focus
                    </label>
                    <input
                      type="text"
                      value={profileTagline}
                      onChange={e => setProfileTagline(e.target.value)}
                      placeholder="e.g. Excellence in CBSE & JEE/NEET Foundations"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                      Director / Center Owner <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={profileOwnerName}
                      onChange={e => setProfileOwnerName(e.target.value)}
                      placeholder="e.g. Er. Manoj Verma"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                      Contact Phone / WhatsApp <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={profilePhone}
                      onChange={e => setProfilePhone(e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] font-mono focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                    />
                  </div>

                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                      Official Institute Email
                    </label>
                    <input
                      type="email"
                      value={profileEmail}
                      onChange={e => setProfileEmail(e.target.value)}
                      placeholder="e.g. admissions@apexacademy.in"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                      Campus Physical Address
                    </label>
                    <input
                      type="text"
                      value={profileAddress}
                      onChange={e => setProfileAddress(e.target.value)}
                      placeholder="e.g. Plot 42, Knowledge Park III"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        value={profileCity}
                        onChange={e => setProfileCity(e.target.value)}
                        placeholder="e.g. Kota"
                        className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                      />
                    </div>

                    <div>
                      <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-semibold mb-1">
                        State
                      </label>
                      <input
                        type="text"
                        value={profileState}
                        onChange={e => setProfileState(e.target.value)}
                        placeholder="e.g. Rajasthan"
                        className="w-full px-3 py-2.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#DADCE0]/60 dark:border-[#3C4043]">
                  <ConsoleButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelProfileEdit}
                  >
                    Cancel
                  </ConsoleButton>
                  <ConsoleButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={isSavingProfile}
                    icon={<Check className="w-4 h-4" />}
                  >
                    Save Profile Changes
                  </ConsoleButton>
                </div>
              </form>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Visual Identity Header Card */}
                <div className="p-3.5 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent rounded-2xl border border-amber-200/60 dark:border-amber-900/30 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#FFA000] to-[#E65100] text-white font-bold font-mono text-base flex items-center justify-center shadow-md">
                      {currentOrg.logoText || (currentOrg.name || 'V').slice(0, 4).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-[#202124] dark:text-white font-google-sans">
                        {currentOrg.name}
                      </div>
                      <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                        {currentOrg.tagline || 'Premier Coaching Institute'}
                      </div>
                    </div>
                  </div>

                  <StatusChip
                    label={currentOrg.planId === 'starter' ? 'STARTER BATCH' : currentOrg.planId === 'growth' ? 'GROWTH ACADEMY' : 'MULTI-BRANCH PRO'}
                    variant="warning"
                    size="xs"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                      Director / Center Owner
                    </label>
                    <div className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-semibold">
                      {currentOrg.ownerName || 'Not configured'}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                      Contact Phone / WhatsApp
                    </label>
                    <div className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-mono">
                      {currentOrg.phone || 'Not configured'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                      Official Institute Email
                    </label>
                    <div className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5">
                      {currentOrg.email || 'Not configured'}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                      Registered Location
                    </label>
                    <div className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5">
                      {currentOrg.city}, {currentOrg.state}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                    Campus Physical Address
                  </label>
                  <div className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5">
                    {currentOrg.address || 'Civil Lines'}
                  </div>
                </div>

                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                    Active Branches & Campuses ({currentOrg.branches?.length || 1} / {currentOrg.maxBranches})
                  </label>
                  <div className="p-3 bg-[#F8F9FA] dark:bg-[#282A2C] rounded-lg border border-[#DADCE0] dark:border-[#3C4043] space-y-1.5">
                    {(currentOrg.branches || []).map(b => (
                      <div key={b.id} className="text-[#202124] dark:text-[#E8EAED] font-medium flex items-center justify-between">
                        <div>
                          <strong>{b.name}</strong> — <span className="text-[#5F6368] dark:text-[#9AA0A6]">{b.address || `${currentOrg.city}, ${currentOrg.state}`}</span>
                        </div>
                        {b.isMain && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                            Main Branch
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </ConsoleCard>

          {/* Card 3: Dedicated Front Desk Staff Account */}
          <ConsoleCard
            title="Front Desk & Reception Staff Login"
            subtitle="Give these credentials to your reception counter staff for daily student admissions, fee receipts, and attendance tracking"
            action={
              <StatusChip label="1 STAFF LOGIN INCLUDED" variant="success" size="xs" />
            }
          >
            <div className="space-y-4 text-xs">
              <div className="p-3.5 bg-amber-500/10 dark:bg-amber-500/15 rounded-xl border border-amber-500/25 dark:border-amber-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm text-amber-950 dark:text-amber-200 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Front Desk Counter Executive</span>
                  </div>
                  <StatusChip label="LIMITED ACCESS" variant="info" size="xs" />
                </div>
                <p className="text-amber-900/80 dark:text-amber-300/80 leading-relaxed text-[11px]">
                  Do not share a default password. Create each staff member&apos;s account with a unique password before granting front desk access. Financial profit/loss, faculty management, and system settings remain strictly protected.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-white dark:bg-[#282A2C] rounded-xl border border-[#DADCE0] dark:border-[#3C4043] space-y-1">
                  <span className="text-[10px] uppercase font-bold text-[#5F6368] dark:text-[#9AA0A6]">Staff Mobile / Login</span>
                  <div className="font-mono font-bold text-sm text-[#202124] dark:text-[#E8EAED]">
                    {currentOrg.id === 'org-apex' ? '+91 98765 43299' : `+91 ${currentOrg.phone.replace(/[^0-9]/g, '').slice(0, 9)}9`}
                  </div>
                </div>

                <div className="p-3 bg-white dark:bg-[#282A2C] rounded-xl border border-[#DADCE0] dark:border-[#3C4043] space-y-1">
                  <span className="text-[10px] uppercase font-bold text-[#5F6368] dark:text-[#9AA0A6]">Counter Route</span>
                  <div className="font-mono font-semibold text-xs text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] truncate">
                    /admin/{currentOrg.id}
                  </div>
                </div>
              </div>
            </div>
          </ConsoleCard>
        </div>
      )}

      {/* 17. SUBSCRIPTION */}
      {!isStaff && currentModule === 'subscription' && (
        <AdminSubscriptionModule paymentLinks={paymentLinks} />
      )}

      </motion.div>

      {/* MODAL 1: Add Student */}
      <AnimatePresence>
      {showAddStudentModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-lg rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4 max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
              Admit New Student
            </h3>
            <form onSubmit={handleCreateStudent} className="space-y-3 text-xs">
              <PhotoUploadInput
                value={stAvatar}
                onChange={setStAvatar}
                name={stName}
                label="Student Photograph (Optional)"
                helperText="Upload official student passport photo (<25 KB compressed)"
              />
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Student Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ananya Pandey"
                  value={stName}
                  onChange={e => setStName(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Program / Track</label>
                  <ProgramTrackSelect
                    value={stBoard}
                    onChange={setStBoard}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Class / Exam Level</label>
                  <ProgramLevelSelect
                    value={stClass}
                    onChange={setStClass}
                    track={stBoard}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Gender</label>
                  <select
                    required
                    value={stGender}
                    onChange={e => setStGender(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Student Mobile (+91)</label>
                  <input
                    type="text"
                    placeholder="Own number — required for a login"
                    value={stStudentPhone}
                    onChange={e => setStStudentPhone(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Student Gmail / Email (Optional — enables Google Sign-In)
                </label>
                <input
                  type="email"
                  placeholder="student@gmail.com"
                  value={stEmail}
                  onChange={e => setStEmail(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Father / Guardian Name (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Suresh Pandey (can add later)"
                    value={stFather}
                    onChange={e => setStFather(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Parent Mobile (+91, Optional)</label>
                  <input
                    type="text"
                    placeholder="+91 98371 00000 (can add later)"
                    value={stPhone}
                    onChange={e => setStPhone(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div className="border border-dashed border-[#DADCE0] dark:border-[#3C4043] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[#5F6368] dark:text-[#9AA0A6] font-medium">Login credentials (optional)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Student Login Password</label>
                    <div className="relative">
                      <input
                        type={showStudentPassword ? 'text' : 'password'}
                        minLength={8}
                        placeholder="Blank = no student login"
                        value={stStudentPassword}
                        onChange={e => setStStudentPassword(e.target.value)}
                        className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 pr-9 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStudentPassword(v => !v)}
                        aria-label={showStudentPassword ? 'Hide student password' : 'Show student password'}
                        title={showStudentPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F6368] hover:text-[#202124] dark:text-[#9AA0A6] dark:hover:text-white cursor-pointer"
                      >
                        {showStudentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Parent Login Password</label>
                    <div className="relative">
                      <input
                        type={showParentPassword ? 'text' : 'password'}
                        minLength={8}
                        placeholder="Blank = no parent login"
                        value={stParentPassword}
                        onChange={e => setStParentPassword(e.target.value)}
                        className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 pr-9 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowParentPassword(v => !v)}
                        aria-label={showParentPassword ? 'Hide parent password' : 'Show parent password'}
                        title={showParentPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5F6368] hover:text-[#202124] dark:text-[#9AA0A6] dark:hover:text-white cursor-pointer"
                      >
                        {showParentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    // Clear the typed passwords along with the rest of the form so a
                    // dismissed dialog does not keep credentials in memory.
                    resetStudentForm();
                    setShowAddStudentModal(false);
                  }}
                >
                  Cancel
                </ConsoleButton>
                <ConsoleButton
                  type="submit"
                  variant="primary"
                  disabled={isAdmitting}
                >
                  {isAdmitting ? 'Creating logins…' : 'Admit Student'}
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 2: Create Batch */}
      <AnimatePresence>
      {showAddBatchModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
              Create New Batch
            </h3>
            <form onSubmit={handleCreateBatch} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Batch Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Class 11 Chemistry - Target NEET, SSC CGL Batch A"
                  value={batchName}
                  onChange={e => setBatchName(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Class / Exam Level</label>
                <input
                  type="text"
                  required
                  list="vidyaos-level-options"
                  value={batchClassGrade}
                  onChange={e => setBatchClassGrade(e.target.value)}
                  placeholder="e.g. Class 10, SSC CGL, IBPS PO, UPSC CSE Prelims"
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
                <datalist id="vidyaos-level-options">
                  {allLevels().map(level => (
                    <option key={level} value={level} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={batchSubject}
                    onChange={e => setBatchSubject(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Monthly Fee (₹)</label>
                  <input
                    type="number"
                    required
                    value={batchFee}
                    onChange={e => setBatchFee(Number(e.target.value))}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Assigned Teachers (select 1 or more)
                </label>
                {teachers.length === 0 ? (
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">No faculty added yet.</p>
                ) : (
                  <div className="max-h-32 overflow-y-auto rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] p-2 space-y-1">
                    {teachers.map(t => {
                      const activeIds = batchTeacherIds.length > 0 ? batchTeacherIds : (batchTeacherId ? [batchTeacherId] : []);
                      const checked = activeIds.includes(t.id);
                      return (
                        <label key={t.id} className="flex items-center gap-2 text-xs text-[#202124] dark:text-[#E8EAED] cursor-pointer py-0.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? activeIds.filter(id => id !== t.id)
                                : [...activeIds, t.id];
                              setBatchTeacherIds(next);
                              setBatchTeacherId(next[0] || '');
                            }}
                            className="rounded border-slate-300"
                          />
                          <span className="font-medium">{t.name}</span>
                          <span className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] truncate">({t.subjects?.slice(0, 2).join(', ') || t.qualification})</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Classroom</label>
                  <input
                    type="text"
                    value={batchRoom}
                    onChange={e => setBatchRoom(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Time Slot</label>
                  <input
                    type="text"
                    value={batchTime}
                    onChange={e => setBatchTime(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton
                  type="button"
                  variant="ghost"
                  onClick={() => setShowAddBatchModal(false)}
                >
                  Cancel
                </ConsoleButton>
                <ConsoleButton
                  type="submit"
                  variant="primary"
                >
                  Create Batch
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 2.5: Add Faculty / Teacher */}
      <AnimatePresence>
      {showAddTeacherModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4 max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
              Add Faculty Member
            </h3>
            <form onSubmit={handleCreateTeacher} className="space-y-3 text-xs">
              <PhotoUploadInput
                value={teacherAvatar}
                onChange={setTeacherAvatar}
                name={teacherName}
                label="Faculty Photograph (Optional)"
                helperText="Upload official faculty portrait (<25 KB compressed)"
              />
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Teacher Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Prof. Ankit Verma"
                  value={teacherName}
                  onChange={e => setTeacherName(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-[#FFA000]/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Mobile Contact (+91) *</label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98765 43210"
                    value={teacherPhone}
                    onChange={e => setTeacherPhone(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Gmail / Email Address</label>
                  <input
                    type="email"
                    placeholder="teacher@gmail.com (enables Google Sign-In)"
                    value={teacherEmail}
                    onChange={e => setTeacherEmail(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              {/* Faculty Login Password */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[#B06000] dark:text-[#FFCA28] font-bold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Faculty Login Password {teacherEmail.trim().includes('@') ? '(Optional with Gmail)' : '*'}</span>
                  </label>
                  <span className="text-[10px] text-amber-700 dark:text-amber-300 font-mono font-semibold">
                    No default password
                  </span>
                </div>
                <div className="relative">
                  <input
                    type={showTeacherPassword ? 'text' : 'password'}
                    required={!teacherEmail.trim().includes('@')}
                    value={teacherPassword}
                    onChange={e => setTeacherPassword(e.target.value)}
                    minLength={8}
                    placeholder={teacherEmail.trim().includes('@') ? 'Optional (can sign in with Gmail)' : 'Enter a unique password (min 8 characters)'}
                    className="w-full border border-amber-500/40 bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2 font-mono pr-9 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTeacherPassword(!showTeacherPassword)}
                    className="absolute right-2.5 top-2.5 text-[#5F6368] hover:text-[#202124] dark:hover:text-white cursor-pointer"
                  >
                    {showTeacherPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] leading-tight">
                  The teacher will use their mobile number and this password to log into their Faculty Portal.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Primary Subject(s)</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mathematics, Physics"
                    value={teacherSubject}
                    onChange={e => setTeacherSubject(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Qualification</label>
                  <input
                    type="text"
                    placeholder="e.g. M.Sc, B.Ed (Gold Medalist)"
                    value={teacherQualification}
                    onChange={e => setTeacherQualification(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Monthly Remuneration / Salary (₹)</label>
                <input
                  type="number"
                  placeholder="35000"
                  value={teacherSalary}
                  onChange={e => setTeacherSalary(Number(e.target.value))}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-mono"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton
                  type="button"
                  variant="ghost"
                  onClick={() => setShowAddTeacherModal(false)}
                >
                  Cancel
                </ConsoleButton>
                <ConsoleButton
                  type="submit"
                  variant="primary"
                >
                  Save Faculty Profile
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 3: Collect Fee */}
      <AnimatePresence>
      {showCollectFeeModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
              Record Fee Collection
            </h3>
            <form onSubmit={handleConfirmFeeCollection} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Select Pending Invoice</label>
                <select
                  value={selectedInvoiceToCollect}
                  onChange={e => setSelectedInvoiceToCollect(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-medium"
                >
                  {invoices.map(inv => {
                    const st = students.find(s => s.id === inv.studentId);
                    return (
                      <option key={inv.id} value={inv.id}>
                        {st?.name} · {inv.monthYear} (Due: ₹{inv.netAmount - inv.paidAmount})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* G5 — Razorpay payment link (auto-reconcile) */}
              <div className="rounded-xl border border-[var(--fb-primary)]/30 bg-[var(--fb-primary)]/5 dark:bg-[var(--fb-primary)]/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#202124] dark:text-[#E8EAED] flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[var(--fb-primary)]" />
                    Razorpay auto-reconcile
                  </span>
                  <span className="text-[10px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
                    {activePaymentLink?.status === 'paid'
                      ? 'Paid ✓ — auto-reconciled'
                      : activePaymentLink?.url
                      ? 'Ready to pay'
                      : 'UPI/UTR works too (0% fee)'}
                  </span>
                </div>
                {activePaymentLink?.url ? (
                  <a
                    href={activePaymentLink.url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2 bg-[var(--fb-primary)] hover:bg-[var(--fb-primary-hover)] text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-md shadow-indigo-700/20 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>
                      Open payment link · ₹{(activePaymentLink.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </a>
                ) : activePaymentLink ? (
                  <p className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
                    Link queued — it goes live once Cloud Billing is enabled. When Razorpay confirms the
                    payment it is auto-verified (no UTR check needed).
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleRequestPaymentLink()}
                    disabled={rzpBusy}
                    className="w-full py-2 border border-[var(--fb-primary)]/40 text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] rounded-xl text-xs font-bold transition hover:bg-[var(--fb-primary)]/10 disabled:opacity-50 flex items-center justify-center space-x-1.5 cursor-pointer"
                  >
                    {rzpBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Zap className="w-3.5 h-3.5" />
                    )}
                    <span>Generate Razorpay payment link</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    value={collectAmount}
                    onChange={e => setCollectAmount(Number(e.target.value))}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Payment Method</label>
                  <select
                    value={collectMethod}
                    onChange={e => setCollectMethod(e.target.value as any)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-medium"
                  >
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Cash">Cash at Center</option>
                    <option value="NetBanking">Net Banking / NEFT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Transaction Ref / UTR / Note</label>
                <input
                  type="text"
                  placeholder="e.g. 428198273619 or Receipt Slip No"
                  value={collectUtr}
                  onChange={e => setCollectUtr(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton
                  type="button"
                  variant="ghost"
                  onClick={() => setShowCollectFeeModal(false)}
                >
                  Cancel
                </ConsoleButton>
                <ConsoleButton
                  type="submit"
                  variant="primary"
                >
                  Confirm & Generate Receipt
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 3b: Generate Invoice (F11 — optional instalment plan) */}
      <AnimatePresence>
      {showGenerateInvoiceModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-lg rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4 max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <h3 className="font-display font-bold text-base text-[var(--fb-text-primary)]">
              Generate Fee Invoice
            </h3>
            <form onSubmit={handleGenerateInvoice} className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">Student</label>
                <select
                  required
                  value={genStudentId}
                  onChange={e => {
                    const selectedId = e.target.value;
                    setGenStudentId(selectedId);
                    const selectedStudent = students.find(s => s.id === selectedId);
                    if (selectedStudent) {
                      const studentBatches = batches.filter(b => selectedStudent.batchIds?.includes(b.id));
                      const batchFeeSum = studentBatches.reduce((sum, b) => sum + (b.feeAmountMonthly || 0), 0);
                      if (batchFeeSum > 0) {
                        setGenAmount(batchFeeSum);
                        setGenTitle(`Monthly Coaching Fee — ${selectedStudent.classGrade}`);
                      }
                    }
                  }}
                  className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 font-medium focus:ring-1 focus:ring-[var(--fb-primary)]"
                >
                  <option value="">Select student…</option>
                  {students.filter(s => s.status !== 'inactive').map(s => (
                    <option key={s.id} value={s.id}>{s.name} · {s.classGrade}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">Invoice Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Term Fee — Class 10"
                    value={genTitle}
                    onChange={e => setGenTitle(e.target.value)}
                    className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 focus:ring-1 focus:ring-[var(--fb-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">Month / Period</label>
                  <input
                    type="text"
                    value={genMonthYear}
                    onChange={e => setGenMonthYear(e.target.value)}
                    className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 focus:ring-1 focus:ring-[var(--fb-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">Gross (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={genAmount}
                    onChange={e => setGenAmount(Number(e.target.value))}
                    className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 font-bold focus:ring-1 focus:ring-[var(--fb-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">Discount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={genDiscount}
                    onChange={e => setGenDiscount(Number(e.target.value))}
                    className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 focus:ring-1 focus:ring-[var(--fb-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">First Due</label>
                  <input
                    type="date"
                    value={genDueDate}
                    onChange={e => setGenDueDate(e.target.value)}
                    className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 focus:ring-1 focus:ring-[var(--fb-primary)]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-bg-app)] p-3 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="font-semibold text-[var(--fb-text-primary)]">Split into instalments</span>
                  <input
                    type="checkbox"
                    checked={genSplit}
                    onChange={e => setGenSplit(e.target.checked)}
                    className="w-4 h-4 accent-[var(--fb-primary)]"
                  />
                </label>
                {genSplit && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">No. of instalments</label>
                        <input
                          type="number"
                          min={MIN_INSTALLMENTS}
                          max={MAX_INSTALLMENTS}
                          value={genCount}
                          onChange={e => setGenCount(Math.min(MAX_INSTALLMENTS, Math.max(MIN_INSTALLMENTS, Number(e.target.value) || MIN_INSTALLMENTS)))}
                          className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 font-bold focus:ring-1 focus:ring-[var(--fb-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--fb-text-secondary)] font-medium mb-1">Spacing</label>
                        <select
                          value={genIntervalDays}
                          onChange={e => setGenIntervalDays(Number(e.target.value))}
                          className="w-full border border-[var(--fb-border)] bg-[var(--fb-bg-surface)] text-[var(--fb-text-primary)] rounded-lg p-2.5 font-medium focus:ring-1 focus:ring-[var(--fb-primary)]"
                        >
                          {INSTALLMENT_INTERVAL_PRESETS.map(preset => (
                            <option key={preset.days} value={preset.days}>{preset.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--fb-text-muted)]">Plan preview</div>
                      {buildInstallments(
                        Math.max(0, Math.round(((Number(genAmount) || 0) - (Number(genDiscount) || 0)) * 100) / 100),
                        genCount,
                        genDueDate || getIndiaDateString(),
                        genIntervalDays
                      ).map(inst => (
                        <div key={inst.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] px-3 py-2">
                          <span className="font-semibold text-[var(--fb-text-primary)]">{inst.label}</span>
                          <span className="font-mono font-bold text-[var(--fb-text-primary)]">₹{inst.amount.toLocaleString('en-IN')}</span>
                          <span className="text-[var(--fb-text-secondary)]">Due {inst.dueDate}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[var(--fb-border)]">
                <ConsoleButton type="button" variant="ghost" onClick={() => setShowGenerateInvoiceModal(false)}>
                  Cancel
                </ConsoleButton>
                <ConsoleButton type="submit" variant="primary">
                  Create Invoice
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 3c: Instalment timeline (F11) */}
      <AnimatePresence>
      {showInstallmentsModal && installmentInvoice && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-lg rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4 max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <div>
              <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
                Instalment Plan
              </h3>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                {students.find(s => s.id === installmentInvoice.studentId)?.name || 'Student'} · {installmentInvoice.invoiceNo}
              </p>
            </div>
            {(() => {
              const list = installmentInvoice.installments || [];
              const summary = installmentsSummary(list);
              const today = getIndiaDateString();
              return (
                <>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-[#F8F9FA] dark:bg-[#282A2C] border border-[#DADCE0] dark:border-[#3C4043] p-2">
                      <div className="font-mono font-bold text-[#202124] dark:text-[#E8EAED]">₹{summary.total.toLocaleString('en-IN')}</div>
                      <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">Total</div>
                    </div>
                    <div className="rounded-xl bg-[#F8F9FA] dark:bg-[#282A2C] border border-[#DADCE0] dark:border-[#3C4043] p-2">
                      <div className="font-mono font-bold text-[#188038] dark:text-[#81C995]">₹{summary.paid.toLocaleString('en-IN')}</div>
                      <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">{summary.paidCount}/{summary.count} paid</div>
                    </div>
                    <div className="rounded-xl bg-[#F8F9FA] dark:bg-[#282A2C] border border-[#DADCE0] dark:border-[#3C4043] p-2">
                      <div className="font-mono font-bold text-[#D93025] dark:text-[#F28B82]">₹{summary.due.toLocaleString('en-IN')}</div>
                      <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">Balance</div>
                    </div>
                  </div>

                  {list.length === 0 ? (
                    <p className="text-xs text-center text-[#5F6368] dark:text-[#9AA0A6] py-6">
                      This invoice has no instalments — it is a single-due fee.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {list.map(inst => {
                        const overdue = isInstallmentOverdue(inst, today);
                        return (
                          <div
                            key={inst.id}
                            className="rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[#202124] dark:text-[#E8EAED]">{inst.label}</div>
                              <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
                                Due {inst.dueDate}{overdue ? ' · overdue' : ''}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono font-bold text-[#202124] dark:text-[#E8EAED]">₹{inst.amount.toLocaleString('en-IN')}</div>
                              <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">Paid ₹{inst.paidAmount.toLocaleString('en-IN')}</div>
                            </div>
                            <StatusChip
                              label={overdue ? 'Overdue' : formatInstallmentStatus(inst.status)}
                              variant={inst.status === 'paid' ? 'success' : overdue ? 'error' : inst.status === 'partially_paid' ? 'info' : 'warning'}
                              size="xs"
                            />
                            {inst.status !== 'paid' && (
                              <ConsoleButton
                                variant="primary"
                                size="xs"
                                onClick={() => openCollectForInstallment(installmentInvoice, inst.id)}
                              >
                                Collect ₹{installmentBalance(inst).toLocaleString('en-IN')}
                              </ConsoleButton>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
            <div className="flex justify-end pt-2 border-t border-[#DADCE0] dark:border-[#3C4043]">
              <ConsoleButton
                variant="ghost"
                onClick={() => {
                  setShowInstallmentsModal(false);
                  setInstallmentInvoiceId(null);
                }}
              >
                Close
              </ConsoleButton>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 4: Broadcast Notice */}
      <AnimatePresence>
      {showNewNoticeModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4 max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
              Broadcast Notice
            </h3>
            <form onSubmit={handleCreateNotice} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Notice Heading</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Diwali Holiday Announcement & Practice Schedule"
                  value={noticeTitle}
                  onChange={e => setNoticeTitle(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Target Audience</label>
                <select
                  value={noticeAudience}
                  onChange={e => setNoticeAudience(e.target.value as any)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                >
                  <option value="parents">Parents Only</option>
                  <option value="students">Students Only</option>
                  <option value="all">Everyone (Parents, Students & Teachers)</option>
                </select>
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Notice Content</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Details of the announcement..."
                  value={noticeContent}
                  onChange={e => setNoticeContent(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Cover Photo / Event Banner (Optional)
                </label>
                {noticeImageUrl ? (
                  <div className="relative rounded-lg overflow-hidden border border-[#DADCE0] dark:border-[#3C4043] group">
                    <img
                      src={noticeImageUrl}
                      alt="Banner preview"
                      className="w-full h-28 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setNoticeImageUrl('')}
                      className="absolute top-2 right-2 p-1 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
                      title="Remove banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="flex items-center justify-center gap-2 p-2.5 rounded-lg border border-dashed border-[#DADCE0] dark:border-[#3C4043] hover:border-[var(--fb-primary)] cursor-pointer text-xs text-[#5F6368] dark:text-[#9AA0A6] transition-colors">
                      <Camera className="w-4 h-4 text-[var(--fb-primary)]" />
                      <span>Upload Banner Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (evt) => {
                            const raw = evt.target?.result as string;
                            const img = new Image();
                            img.onload = () => {
                              try {
                                const canvas = document.createElement('canvas');
                                const targetW = 640;
                                const targetH = 280;
                                canvas.width = targetW;
                                canvas.height = targetH;
                                const ctx = canvas.getContext('2d');
                                if (ctx) {
                                  ctx.imageSmoothingEnabled = true;
                                  ctx.imageSmoothingQuality = 'high';
                                  const aspect = targetW / targetH;
                                  let sW = img.width;
                                  let sH = img.height;
                                  let sX = 0;
                                  let sY = 0;
                                  if (img.width / img.height > aspect) {
                                    sW = img.height * aspect;
                                    sX = (img.width - sW) / 2;
                                  } else {
                                    sH = img.width / aspect;
                                    sY = (img.height - sH) / 2;
                                  }
                                  ctx.drawImage(img, sX, sY, sW, sH, 0, 0, targetW, targetH);
                                  setNoticeImageUrl(canvas.toDataURL('image/jpeg', 0.82));
                                  return;
                                }
                              } catch (_) {}
                              setNoticeImageUrl(raw);
                            };
                            img.src = raw;
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                      <span>Or preset:</span>
                      <button
                        type="button"
                        onClick={() => setNoticeImageUrl('https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=800&q=80')}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10px] font-medium transition-colors"
                      >
                        📝 Exam Test
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoticeImageUrl('https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=800&q=80')}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10px] font-medium transition-colors"
                      >
                        🏫 Classroom
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoticeImageUrl('https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80')}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10px] font-medium transition-colors"
                      >
                        🏆 Achievement
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton
                  type="button"
                  variant="ghost"
                  onClick={() => setShowNewNoticeModal(false)}
                >
                  Cancel
                </ConsoleButton>
                <ConsoleButton
                  type="submit"
                  variant="primary"
                >
                  Publish Announcement
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 5: Upload Study Material (Firebase Cloud Storage) */}
      <AnimatePresence>
      {showUploadMaterialModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED] flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#FFA000]" />
                Upload Study Resource
              </h3>
              <StatusChip label="Firebase Storage" variant="success" size="xs" />
            </div>

            <form onSubmit={handleUploadMaterial} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Resource Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Chapter 4 Quadratic Equations Formulas & Notes"
                  value={materialTitle}
                  onChange={e => setMaterialTitle(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-[#FFA000]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                    Subject *
                  </label>
                  <select
                    value={materialSubject}
                    onChange={e => setMaterialSubject(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  >
                    <option value="Mathematics">Mathematics</option>
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Biology">Biology</option>
                    <option value="English">English</option>
                    <option value="General Science">General Science</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                    Format *
                  </label>
                  <select
                    value={materialType}
                    onChange={e => setMaterialType(e.target.value as any)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  >
                    <option value="pdf">PDF Document</option>
                    <option value="notes">Lecture Notes</option>
                    <option value="practice_sheet">Practice Paper / DPP</option>
                    <option value="video">Video Lecture</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Chapter / Topic
                </label>
                <input
                  type="text"
                  placeholder="e.g. Thermodynamics, Coordinate Geometry"
                  value={materialChapter}
                  onChange={e => setMaterialChapter(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Target Batch (Optional)
                </label>
                <select
                  value={materialBatchId}
                  onChange={e => setMaterialBatchId(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                >
                  <option value="">All Batches (Public)</option>
                  {batches.map(b => (
                    <option key={b.id} value={b.id}>{b.name} ({b.standard})</option>
                  ))}
                </select>
              </div>

              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30, delay: 0.05 }}
              >
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Choose File (PDF, DOCX, ZIP, MP4)
                </label>
                <input
                  type="file"
                  onChange={e => {
                    if (e.target.files && e.target.files[0]) {
                      setMaterialFile(e.target.files[0]);
                    }
                  }}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2 file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#FFA000] file:text-black hover:file:opacity-90 cursor-pointer"
                />
                <p className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] mt-1">
                  Uploaded securely to Google Firebase Cloud Storage bucket. Max recommended: 25MB.
                </p>
              </motion.div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton
                  type="button"
                  variant="ghost"
                  disabled={uploadingMaterial}
                  onClick={() => setShowUploadMaterialModal(false)}
                >
                  Cancel
                </ConsoleButton>
                <ConsoleButton
                  type="submit"
                  variant="primary"
                  loading={uploadingMaterial}
                  disabled={uploadingMaterial}
                  icon={<Upload className="w-3.5 h-3.5" />}
                >
                  {uploadingMaterial ? 'Uploading to Firebase...' : 'Upload Resource'}
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL: Vacate Faculty Confirmation */}
      <AnimatePresence>
      {teacherToVacate && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <div className="flex items-center space-x-3 text-[#D93025]">
              <div className="p-2.5 rounded-full bg-red-50 dark:bg-red-950/40">
                <Trash2 className="w-6 h-6 text-[#D93025]" />
              </div>
              <div>
                <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
                  Vacate Faculty Member
                </h3>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  Immediate role termination & removal
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8F9FA] dark:bg-[#282A2C] border border-[#DADCE0] dark:border-[#3C4043] text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Faculty Name:</span>
                <strong className="text-[#202124] dark:text-[#E8EAED]">{teacherToVacate.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Mobile / Phone:</span>
                <span className="font-mono text-[#202124] dark:text-[#E8EAED]">{teacherToVacate.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">User ID (UID):</span>
                <span className="font-mono text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)]">{teacherToVacate.userId || teacherToVacate.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Active Batches:</span>
                <span className="font-semibold text-[#D93025]">{teacherToVacate.assignedBatchIds.length} batch(es) to be unassigned</span>
              </div>
            </div>

            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
              Are you sure you want to vacate <strong>{teacherToVacate.name}</strong>? This action will permanently remove this faculty record, release them from active classroom batches, and mark their institute profile as vacated.
            </p>

            <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
              <ConsoleButton
                type="button"
                variant="ghost"
                onClick={() => setTeacherToVacate(null)}
              >
                Cancel
              </ConsoleButton>
              <ConsoleButton
                type="button"
                variant="danger"
                onClick={handleConfirmVacateTeacher}
                icon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Confirm & Vacate Faculty
              </ConsoleButton>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL: Vacate Student Confirmation */}
      <AnimatePresence>
      {studentToVacate && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <div className="flex items-center space-x-3 text-[#D93025]">
              <div className="p-2.5 rounded-full bg-red-50 dark:bg-red-950/40">
                <Trash2 className="w-6 h-6 text-[#D93025]" />
              </div>
              <div>
                <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
                  Vacate Student
                </h3>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  Disenroll student from center
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8F9FA] dark:bg-[#282A2C] border border-[#DADCE0] dark:border-[#3C4043] text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Student Name:</span>
                <strong className="text-[#202124] dark:text-[#E8EAED]">{studentToVacate.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Enrollment No:</span>
                <span className="font-mono text-[#202124] dark:text-[#E8EAED]">{studentToVacate.enrollmentNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">User ID (UID):</span>
                <span className="font-mono text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)]">{studentToVacate.userId || studentToVacate.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Class / Grade:</span>
                <span className="font-medium text-[#202124] dark:text-[#E8EAED]">{studentToVacate.classGrade} ({studentToVacate.board})</span>
              </div>
            </div>

            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
              Are you sure you want to vacate <strong>{studentToVacate.name}</strong>? This action will remove the student from active rosters and unenroll them from assigned batches.
            </p>

            <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
              <ConsoleButton
                type="button"
                variant="ghost"
                onClick={() => setStudentToVacate(null)}
              >
                Cancel
              </ConsoleButton>
              <ConsoleButton
                type="button"
                variant="danger"
                onClick={handleConfirmVacateStudent}
                icon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Confirm & Vacate Student
              </ConsoleButton>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* STUDENT BATCH ENROLLMENT MODAL — toggles keep both mirrors in sync */}
      <AnimatePresence>
      {enrollingStudentId && (() => {
        const rosterStudent = students.find(s => s.id === enrollingStudentId);
        return (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-1"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <div className="flex items-start justify-between pb-3">
              <div>
                <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
                  Manage Batch Enrollment
                </h3>
                <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                  {rosterStudent
                    ? `${rosterStudent.name} · ${rosterStudent.classGrade} · Roll ${rosterStudent.rollNo}`
                    : 'Loading student…'}
                </p>
              </div>
              <button
                onClick={() => setEnrollingStudentId(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-[#5F6368] dark:text-[#9AA0A6] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {batches.length === 0 && (
              <p className="text-center text-xs text-[#5F6368] dark:text-[#9AA0A6] py-10">
                No batches exist in this centre yet. Create a batch first, then come back here to
                enrol students into it.
              </p>
            )}

            {rosterStudent && batches.map(b => {
              const isEnrolled = rosterStudent.batchIds.includes(b.id);
              const saving = enrollingBatchId === b.id;
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 py-2.5 border-b border-[#DADCE0]/60 dark:border-[#3C4043]/60 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#202124] dark:text-[#E8EAED] text-sm truncate">
                      {b.name}
                    </div>
                    <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] font-medium">
                      {b.subject} · Class {b.classGrade} · {b.studentIds.length}/{b.capacity} enrolled
                    </div>
                  </div>
                  <ConsoleButton
                    variant={isEnrolled ? 'danger' : 'primary'}
                    size="xs"
                    disabled={!!enrollingBatchId}
                    onClick={() => handleToggleStudentBatch(rosterStudent.id, b.id)}
                    icon={saving ? <Loader2 className="w-3 h-3 animate-spin" /> : undefined}
                  >
                    {saving ? 'Saving…' : isEnrolled ? 'Remove' : 'Enroll'}
                  </ConsoleButton>
                </div>
              );
            })}
          </motion.div>
        </motion.div>
        );
      })()}
      </AnimatePresence>

      {/* Bulk Student CSV / Excel Import Modal */}
      <BulkStudentImportModal
        isOpen={showBulkImportModal}
        onClose={() => setShowBulkImportModal(false)}
      />

      {/* Edit Person Profile Modal */}
      {editingPerson && (
        <EditProfileModal
          isOpen={!!editingPerson}
          targetUser={editingPerson}
          onClose={() => setEditingPerson(null)}
          onSaved={() => setEditingPerson(null)}
        />
      )}

      {/* F10 — Schedule Test (mock series + all-India flag) */}
      <AnimatePresence>
      {showNewExamModal && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-md rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4 max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#FFA000]" />
              Schedule Test
            </h3>
            <form onSubmit={handleCreateExam} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Test Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. All-India Mock Test Series — Test 4"
                  value={examTitle}
                  onChange={e => setExamTitle(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Batch *</label>
                  <select
                    required
                    value={examBatchId}
                    onChange={e => setExamBatchId(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  >
                    {batches.length === 0 && <option value="">No batches yet</option>}
                    {batches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Subject</label>
                  <input
                    type="text"
                    value={examSubject}
                    onChange={e => setExamSubject(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Exam Date</label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={e => setExamDate(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Time Slot</label>
                  <input
                    type="text"
                    value={examTimeSlot}
                    onChange={e => setExamTimeSlot(e.target.value)}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Max Marks</label>
                  <input
                    type="number"
                    min={1}
                    value={examMaxMarks}
                    onChange={e => setExamMaxMarks(Number(e.target.value))}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Passing Marks</label>
                  <input
                    type="number"
                    min={0}
                    value={examPassingMarks}
                    onChange={e => setExamPassingMarks(Number(e.target.value))}
                    className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">Test Type</label>
                <select
                  value={examKind}
                  onChange={e => setExamKind(e.target.value as ExamKind)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5"
                >
                  {EXAM_KINDS.map(k => (
                    <option key={k} value={k}>{EXAM_KIND_LABEL[k]}</option>
                  ))}
                </select>
              </div>

              {examKind !== 'unit' && (
                <label className="flex items-center gap-2.5 p-3 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={examIsAllIndia}
                    onChange={e => setExamIsAllIndia(e.target.checked)}
                    className="w-4 h-4 accent-[#FFA000]"
                  />
                  <span className="text-[#202124] dark:text-[#E8EAED]">
                    Mock series with All-India Rank — I will paste the external ranking sheet after the test.
                  </span>
                </label>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton type="button" variant="ghost" onClick={() => setShowNewExamModal(false)}>
                  Cancel
                </ConsoleButton>
                <ConsoleButton type="submit" variant="primary" disabled={batches.length === 0}>
                  Schedule Test
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* F10 — Import All-India Rank sheet for one exam */}
      <AnimatePresence>
      {showImportAirModal && (() => {
        const targetExam = exams.find(e => e.id === airExamId);
        return (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-lg rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <div>
              <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#FFA000]" />
                Import All-India Ranks
              </h3>
              <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                {targetExam ? `${targetExam.title} · ${targetExam.subject}` : 'Select an exam'}
              </p>
            </div>

            <form onSubmit={handleImportAir} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#5F6368] dark:text-[#9AA0A6] font-medium mb-1">
                  Paste ranking sheet (one student per line)
                </label>
                <textarea
                  rows={7}
                  required
                  placeholder={'Roll / Enrollment / Name, rank[, total[, percentile]]\ne.g.\nAPX10-0042, 247, 4500, 94.5\nAarav Sharma, 12, 4500'}
                  value={airSheet}
                  onChange={e => setAirSheet(e.target.value)}
                  className="w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 font-mono text-[11px]"
                />
              </div>

              {airSheet.trim() && (
                <div className="rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C] p-3 space-y-1.5">
                  <div className="font-semibold text-[#202124] dark:text-[#E8EAED]">
                    {parsedAirSheet.rows.length} row(s) ready
                    {parsedAirSheet.errors.length ? ` · ${parsedAirSheet.errors.length} skipped` : ''}
                  </div>
                  {parsedAirSheet.rows.slice(0, 3).map(r => {
                    const s = students.find(x => x.id === r.studentId);
                    return (
                      <div key={r.studentId} className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                        {s?.name || r.studentId} → AIR {r.externalRank}
                        {r.externalTotalStudents ? ` of ${r.externalTotalStudents}` : ''}
                        {r.externalPercentile != null ? ` (${r.externalPercentile}th)` : ''}
                      </div>
                    );
                  })}
                  {parsedAirSheet.errors.slice(0, 2).map(err => (
                    <div key={err} className="text-[11px] text-[#D93025] dark:text-[#F28B82]">{err}</div>
                  ))}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
                <ConsoleButton
                  type="button"
                  variant="ghost"
                  onClick={() => { setShowImportAirModal(false); setAirExamId(null); setAirSheet(''); }}
                >
                  Cancel
                </ConsoleButton>
                <ConsoleButton type="submit" variant="primary" disabled={parsedAirSheet.rows.length === 0}>
                  Publish AIR
                </ConsoleButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
        );
      })()}
      </AnimatePresence>

      {/* MODAL: Allot Batches to Faculty */}
      <AnimatePresence>
      {allottingTeacher && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="bg-[var(--fb-bg-surface)] border border-[var(--fb-border)] w-full max-w-lg rounded-[var(--ui-radius-card)] p-6 shadow-[var(--fb-shadow-lg)] space-y-4 max-h-[88vh] flex flex-col"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.7 }}
          >
            <div>
              <h3 className="font-google-sans font-bold text-base text-[#202124] dark:text-[#E8EAED]">
                Allot Batches · {allottingTeacher.name}
              </h3>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                Select which batches this faculty member teaches. They will immediately see these batches for attendance, homework, marks, and timetable.
              </p>
            </div>

            {batches.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                No batches created yet. Create a batch first from the Batches tab.
              </div>
            ) : (
              <div className="space-y-2 overflow-y-auto pr-1 custom-scrollbar flex-1">
                {batches.map(b => {
                  const checked = allottedBatchIds.includes(b.id);
                  const currentHolder = b.teacherId && b.teacherId !== allottingTeacher.id
                    ? teachers.find(x => x.id === b.teacherId)
                    : null;
                  return (
                    <label
                      key={b.id}
                      className={`flex items-start justify-between gap-3 p-3 rounded-xl border cursor-pointer transition text-xs ${
                        checked
                          ? 'border-[var(--fb-primary)] bg-[var(--fb-primary-subtle)]'
                          : 'border-[var(--fb-border)] bg-[var(--fb-bg-app)] hover:border-[var(--fb-border-strong)]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setAllottedBatchIds(prev =>
                              prev.includes(b.id)
                                ? prev.filter(id => id !== b.id)
                                : [...prev, b.id]
                            )
                          }
                          className="mt-0.5 w-4 h-4 accent-[var(--fb-primary)]"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#202124] dark:text-[#E8EAED] truncate">
                            {b.name}
                          </div>
                          <div className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                            {b.subject} · {b.classGrade} · {b.timeSlot}
                          </div>
                          {currentHolder && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                              Currently assigned to {currentHolder.name} (will reassign)
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[#5F6368] dark:text-[#9AA0A6] flex-shrink-0">
                        {b.studentIds?.length || 0} students
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end space-x-2 pt-3 border-t border-[#DADCE0] dark:border-[#3C4043]">
              <ConsoleButton
                type="button"
                variant="ghost"
                onClick={() => setAllottingTeacher(null)}
              >
                Cancel
              </ConsoleButton>
              <ConsoleButton
                type="button"
                variant="primary"
                onClick={() => {
                  const target = allottingTeacher;
                  updateTeacher(target.id, { assignedBatchIds: allottedBatchIds });
                  batches.forEach(b => {
                    if (allottedBatchIds.includes(b.id) && b.teacherId !== target.id) {
                      updateBatch(b.id, { teacherId: target.id });
                    } else if (!allottedBatchIds.includes(b.id) && b.teacherId === target.id) {
                      updateBatch(b.id, { teacherId: '' });
                    }
                  });
                  recordAudit({
                    action: 'update',
                    targetType: 'teacher',
                    targetId: target.id,
                    summary: `Allotted ${allottedBatchIds.length} batch(es) to ${target.name}.`
                  });
                  showToast(`✓ Allotted ${allottedBatchIds.length} batch(es) to ${target.name}.`, 'success');
                  setAllottingTeacher(null);
                }}
              >
                Save Batch Allotment ({allottedBatchIds.length})
              </ConsoleButton>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* F9 — print-ready student ID card + Transfer Certificate */}
      <StudentIdCardModal student={idCardStudent} onClose={() => setIdCardStudent(null)} />
      <TransferCertificateModal student={tcStudent} onClose={() => setTcStudent(null)} />
    </div>
  );
};
