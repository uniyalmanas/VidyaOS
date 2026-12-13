import {
  auth,
  db,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  collection,
  onSnapshot,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  orderBy,
  writeBatch,
  runTransaction,
  handleFirestoreError,
  OperationType,
  cleanFirestoreData
} from './firebase';
import {
  Organization,
  PublicCenterProfile,
  User,
  UserRole,
  Student,
  Batch,
  Teacher,
  FeeInvoice,
  PaymentSubmission,
  PaymentRecord,
  RazorpayPaymentLink,
  CloudSkuId,
  AttendanceRecord,
  Exam,
  ExamResult,
  Assignment,
  StudyMaterial,
  QuestionItem,
  TestPaper,
  TestAttempt,
  Announcement,
  ChatChannel,
  ChatMessage,
  AuditLogEntry,
  Inquiry,
  LeaveRequest,
  TeacherAttendance,
  SalarySlip,
  Expense,
  TimetableSlot,
  SyllabusTopic,
  PtmEvent,
  PtmSlot,
  IssuedDocument,
  ExamFolder,
  ExamDocument,
  DocumentChunk,
  TestSeries,
  ExamSession
} from '../types';
import {
  MOCK_ORGANIZATIONS,
  MOCK_USERS,
  MOCK_STUDENTS,
  MOCK_BATCHES,
  MOCK_TEACHERS,
  MOCK_INVOICES,
  MOCK_ATTENDANCE,
  MOCK_EXAMS,
  MOCK_EXAM_RESULTS,
  MOCK_ASSIGNMENTS,
  MOCK_STUDY_MATERIALS,
  MOCK_ANNOUNCEMENTS,
  MOCK_AUDIT_LOGS,
  MOCK_INQUIRIES,
  MOCK_LEAVE_REQUESTS,
  MOCK_TEACHER_ATTENDANCE,
  MOCK_SALARY_SLIPS,
  MOCK_EXPENSES,
  MOCK_TIMETABLE,
  MOCK_SYLLABUS_TOPICS,
  MOCK_PTM_EVENTS,
  MOCK_PTM_SLOTS,
  MOCK_ISSUED_DOCUMENTS,
  MOCK_PAYMENT_LINKS
} from '../data/mockData';
import { applyBooking, applyCancel, BookingActor } from './ptm';
import { allocatePayment, invoiceStatusFromInstallments } from './installments';
import { rzpAmountToPaise } from './rzp';
import { getCloudSku } from './entitlements';
import { subscribePaginated, PaginationMeta, PaginatedLoadHandle } from './pagination';

function developmentFallback<T extends object>(items: T[], orgId?: string): T[] {
  if (!import.meta.env.DEV) return [];
  if (!orgId) return items;
  return items.filter((item): item is T & { orgId: string } =>
    'orgId' in item && item.orgId === orgId
  );
}

function isExpectedFirestoreFallbackError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /permission|permissions|denied|unauthenticated|insufficient|offline|unavailable|network/i.test(message);
}

function logListenerFallback(scope: string, error: unknown) {
  if (import.meta.env.DEV && !isExpectedFirestoreFallbackError(error)) {
    console.warn(`${scope} listener notice:`, error);
  }
}

function subscribeToStudentScopedCollection<T extends { id: string; studentId: string; orgId?: string }>(
  collectionName: string,
  orgId: string,
  studentIds: string[],
  mockRecords: T[],
  onData: (records: T[]) => void
): () => void {
  const ids = [...new Set(studentIds.filter(Boolean))];
  if (!orgId || ids.length === 0) {
    onData([]);
    return () => {};
  }

  if (shouldUseMockFallbackOnly()) {
    onData(
      mockRecords.filter(record => record.orgId === orgId && ids.includes(record.studentId))
    );
    return () => {};
  }

  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));

  const resultsByQuery = new Map<number, Map<string, T>>();
  const emit = () => {
    const records = new Map<string, T>();
    resultsByQuery.forEach(queryResults => {
      queryResults.forEach((record, id) => records.set(id, record));
    });
    onData([...records.values()]);
  };

  const unsubscribers = chunks.map((chunk, index) =>
    onSnapshot(
      query(
        collection(db, collectionName),
        where('orgId', '==', orgId),
        where('studentId', 'in', chunk)
      ),
      snapshot => {
        resultsByQuery.set(
          index,
          new Map(snapshot.docs.map(document => {
            const record = document.data() as T;
            return [record.id, record];
          }))
        );
        emit();
      },
      error => {
        logListenerFallback(`Real-time ${collectionName} for linked students`, error);
        resultsByQuery.set(index, new Map());
        emit();
      }
    )
  );

  return () => unsubscribers.forEach(unsubscribe => unsubscribe());
}

function isDemoPresetSession(): boolean {
  try {
    const stored = localStorage.getItem('vidyaos_auth_session');
    if (!stored) return false;
    const session = JSON.parse(stored);
    return !!session?.user && session.loginMethod === 'demo_preset';
  } catch (_error) {
    return false;
  }
}

function shouldUseMockFallbackOnly(): boolean {
  return import.meta.env.DEV && isDemoPresetSession();
}

function readLocalDemoRecords<T extends { orgId?: string }>(storageKey: string, orgId?: string): T[] {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      console.error(`Invalid local demo data in ${storageKey}; expected an array.`);
      return [];
    }
    return (parsed as T[]).filter(item => !orgId || item.orgId === orgId);
  } catch (error) {
    console.error(`Could not read local demo data from ${storageKey}:`, error);
    return [];
  }
}

function updateLocalDemoRecord<T extends { id: string }>(storageKey: string, record: T): void {
  const raw = localStorage.getItem(storageKey);
  const parsed: unknown = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(parsed)) {
    throw new Error(`Invalid local demo data in ${storageKey}; expected an array.`);
  }
  const records = (parsed as T[]).filter(item => item.id !== record.id);
  localStorage.setItem(storageKey, JSON.stringify([...records, record]));
}

function removeLocalDemoRecord(storageKey: string, recordId: string): void {
  const raw = localStorage.getItem(storageKey);
  const parsed: unknown = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(parsed)) {
    throw new Error(`Invalid local demo data in ${storageKey}; expected an array.`);
  }
  const records = parsed as { id: string }[];
  localStorage.setItem(storageKey, JSON.stringify(records.filter(item => item.id !== recordId)));
}

function readDeletedIds(storageKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((value): value is string => typeof value === 'string' && value.length > 0));
  } catch {
    return new Set();
  }
}

function filterDeletedItems<T extends { id: string }>(items: T[], storageKey: string): T[] {
  const deleted = readDeletedIds(storageKey);
  if (deleted.size === 0) return items;
  return items.filter(item => !deleted.has(item.id));
}

// Track if initial seeding has already been attempted in this session
let isSeedingInProgress = false;
let seedingAlreadyCompleted = false;

/**
 * Initializes Firestore collections with baseline coaching data once in development if empty.
 */
export async function seedInitialFirestoreDataIfEmpty() {
  if (!import.meta.env.DEV || isDemoPresetSession() || isSeedingInProgress || seedingAlreadyCompleted || !auth.currentUser) return;
  isSeedingInProgress = true;

  try {
    const orgsSnap = await getDocs(query(collection(db, 'organizations'), limit(1)));
    if (orgsSnap.empty) {
      console.log('Seeding initial coaching & education center data to Firestore via atomic batches...');

      const batch = writeBatch(db);

      // Seed Organizations
      for (const org of MOCK_ORGANIZATIONS) {
        batch.set(doc(db, 'organizations', org.id), org);
      }

      // Seed Users without passwords in public collections
      for (const user of MOCK_USERS) {
        const safeUser = { ...user } as any;
        delete safeUser.password;
        batch.set(doc(db, 'users', user.id), safeUser);
      }

      // Seed Batches
      for (const b of MOCK_BATCHES) {
        batch.set(doc(db, 'batches', b.id), b);
      }

      // Seed Teachers
      for (const teacher of MOCK_TEACHERS) {
        batch.set(doc(db, 'teachers', teacher.id), teacher);
      }

      await batch.commit();

      // Seed second batch for students and invoices
      const batch2 = writeBatch(db);
      for (const stud of MOCK_STUDENTS) {
        batch2.set(doc(db, 'students', stud.id), stud);
      }
      for (const inv of MOCK_INVOICES) {
        batch2.set(doc(db, 'invoices', inv.id), inv);
      }
      for (const att of MOCK_ATTENDANCE) {
        batch2.set(doc(db, 'attendance', att.id), att);
      }
      for (const exam of MOCK_EXAMS) {
        batch2.set(doc(db, 'exams', exam.id), exam);
      }
      for (const res of MOCK_EXAM_RESULTS) {
        batch2.set(doc(db, 'examResults', res.id), res);
      }
      for (const ann of MOCK_ANNOUNCEMENTS) {
        batch2.set(doc(db, 'announcements', ann.id), ann);
      }
      await batch2.commit();

      console.log('Initial Firestore seeding completed successfully with zero credentials leaks.');
    }
    seedingAlreadyCompleted = true;
  } catch (error) {
    console.warn('Firestore seeding skipped or restricted by rules/offline:', error);
  } finally {
    isSeedingInProgress = false;
  }
}

// ----------------------------------------------------
// REAL-TIME SCOPED LISTENERS (Bounded reads & query performance)
// ----------------------------------------------------

export function subscribeToOrganizations(
  onData: (orgs: Organization[]) => void,
  orgId?: string,
  isPlatformOwner = false
) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(isPlatformOwner || !orgId
        ? MOCK_ORGANIZATIONS
        : MOCK_ORGANIZATIONS.filter(org => org.id === orgId));
      return () => {};
    }
    if (isPlatformOwner) {
      return onSnapshot(
        query(collection(db, 'organizations'), limit(50)),
        snapshot => onData(snapshot.docs.map(document => document.data() as Organization)),
        error => {
          logListenerFallback('Real-time organizations', error);
          onData(developmentFallback(MOCK_ORGANIZATIONS));
        }
      );
    }
    if (!orgId) {
      onData(developmentFallback(MOCK_ORGANIZATIONS));
      return () => {};
    }
    return onSnapshot(
      doc(db, 'organizations', orgId),
      (snapshot) => {
        onData(snapshot.exists()
          ? [snapshot.data() as Organization]
          : developmentFallback(MOCK_ORGANIZATIONS, orgId));
        if (!snapshot.exists() && import.meta.env.DEV) seedInitialFirestoreDataIfEmpty();
      },
      (error) => {
        logListenerFallback('Real-time organizations', error);
        onData(developmentFallback(MOCK_ORGANIZATIONS, orgId));
      }
    );
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start organizations listener:', e);
    onData(developmentFallback(MOCK_ORGANIZATIONS, orgId));
    return () => {};
  }
}

/**
 * Backward-compatible wrapper used by pre-G1 callers: streams the live first
 * page. Prefer `subscribeUsersPaginated` for anything that needs "Load more".
 */
export function subscribeToUsers(onData: (users: User[]) => void, orgId?: string) {
  return subscribeUsersPaginated(users => onData(users), orgId).unsubscribe;
}

// G2 — device push tokens, mirrored to the signed-in user's own doc
// (self-update is already allowed by the security rules; role/orgId stay unchanged).
export async function persistFcmTokenToFirestore(uid: string, token: string): Promise<void> {
  if (!uid || !token) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fcmTokens: arrayUnion(token),
      updatedAt: Date.now()
    });
  } catch (error) {
    if (import.meta.env.DEV) console.warn('Could not mirror FCM token to Firestore:', error);
  }
}

export async function removeFcmTokenFromFirestore(uid: string, token: string): Promise<void> {
  if (!uid || !token) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fcmTokens: arrayRemove(token)
    });
  } catch (error) {
    if (import.meta.env.DEV) console.warn('Could not remove FCM token from Firestore:', error);
  }
}

export interface UsersSubscriptionHandle extends PaginatedLoadHandle<User> {}

/**
 * G1 — paginated realtime users. The first page stays live (adds/edits/deletes
 * stream through); `loadMore()` fetches the next cursor page so institutes with
 * more than `pageSize` login accounts stop silently losing records.
 */
export function subscribeUsersPaginated(
  onData: (users: User[], meta: PaginationMeta) => void,
  orgId?: string,
  pageSize = 100
): UsersSubscriptionHandle {
  const fallbackHandle: UsersSubscriptionHandle = {
    unsubscribe: () => {},
    loadMore: () => Promise.resolve(0),
    hasMore: () => false
  };
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_USERS, orgId);
      onData(fallback, { hasMore: false, totalLoaded: fallback.length });
      return fallbackHandle;
    }
    const handle = subscribePaginated<User>({
      collectionPath: 'users',
      orgField: 'orgId',
      orgId,
      pageSize,
      mapDoc: d => d.data() as User,
      getId: u => u.id,
      onData: (items, meta) => {
        // DEV/offline fallback keeps the demo populated; production never mocks.
        onData(items.length > 0 ? items : developmentFallback(MOCK_USERS, orgId), meta);
      },
      onError: error => {
        logListenerFallback('Real-time users', error);
        onData(developmentFallback(MOCK_USERS, orgId), { hasMore: false, totalLoaded: 0 });
      }
    });
    return handle;
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start users paginated listener:', e);
    const fallback = developmentFallback(MOCK_USERS, orgId);
    onData(fallback, { hasMore: false, totalLoaded: fallback.length });
    return fallbackHandle;
  }
}

export function subscribeToStudents(onData: (students: Student[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = filterDeletedItems(developmentFallback(MOCK_STUDENTS, orgId), 'vidyaos_deleted_student_ids');
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'students'), where('orgId', '==', orgId), limit(250))
      : query(collection(db, 'students'), limit(250));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = filterDeletedItems(snapshot.docs.map(d => d.data() as Student), 'vidyaos_deleted_student_ids');
          onData(list);
        } else {
          const fallback = filterDeletedItems(developmentFallback(MOCK_STUDENTS, orgId), 'vidyaos_deleted_student_ids');
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time students', error);
        const fallback = filterDeletedItems(developmentFallback(MOCK_STUDENTS, orgId), 'vidyaos_deleted_student_ids');
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_STUDENTS, orgId);
    if (import.meta.env.DEV) console.error('Could not start students listener:', e);
    onData(fallback);
    return () => {};
  }
}

export type StudentsSubscriptionHandle = PaginatedLoadHandle<Student>;

/**
 * G1 — paginated realtime students. Same guarantees as the legacy listener
 * (deleted-item filtering, mock/DEV fallback) but the first page stays live
 * and `loadMore()` fetches the next cursor page, so an institute with more
 * than `pageSize` students stops silently losing records.
 */
export function subscribeStudentsPaginated(
  onData: (students: Student[], meta: PaginationMeta) => void,
  orgId?: string,
  pageSize = 250
): StudentsSubscriptionHandle {
  const fallbackHandle: StudentsSubscriptionHandle = {
    unsubscribe: () => {},
    loadMore: () => Promise.resolve(0),
    hasMore: () => false
  };
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = filterDeletedItems(developmentFallback(MOCK_STUDENTS, orgId), 'vidyaos_deleted_student_ids');
      onData(fallback, { hasMore: false, totalLoaded: fallback.length });
      return fallbackHandle;
    }
    const handle = subscribePaginated<Student>({
      collectionPath: 'students',
      orgField: 'orgId',
      orgId,
      pageSize,
      mapDoc: d => d.data() as Student,
      getId: s => s.id,
      onData: (items, meta) => {
        onData(items.length > 0
          ? filterDeletedItems(items, 'vidyaos_deleted_student_ids')
          : filterDeletedItems(developmentFallback(MOCK_STUDENTS, orgId), 'vidyaos_deleted_student_ids'), meta);
      },
      onError: error => {
        logListenerFallback('Real-time students', error);
        onData(filterDeletedItems(developmentFallback(MOCK_STUDENTS, orgId), 'vidyaos_deleted_student_ids'), { hasMore: false, totalLoaded: 0 });
      }
    });
    return handle;
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start students paginated listener:', e);
    const fallback = developmentFallback(MOCK_STUDENTS, orgId);
    onData(fallback, { hasMore: false, totalLoaded: fallback.length });
    return fallbackHandle;
  }
}

export function subscribeStudentRecordsForAccount(
  onData: (students: Student[], meta: PaginationMeta) => void,
  orgId: string,
  userId: string,
  role: User['role'],
  linkedStudentIds: string[]
): StudentsSubscriptionHandle {
  const fallbackHandle: StudentsSubscriptionHandle = {
    unsubscribe: () => {},
    loadMore: () => Promise.resolve(0),
    hasMore: () => false
  };

  if (shouldUseMockFallbackOnly()) {
    const visibleIds = new Set(linkedStudentIds);
    const records = developmentFallback(MOCK_STUDENTS, orgId).filter(student =>
      role === 'STUDENT'
        ? student.userId === userId
        : visibleIds.has(student.id)
    );
    onData(records, { hasMore: false, totalLoaded: records.length });
    return fallbackHandle;
  }

  if (!orgId) {
    onData([], { hasMore: false, totalLoaded: 0 });
    return fallbackHandle;
  }

  if (role === 'STUDENT') {
    const unsubscribe = onSnapshot(
      query(
        collection(db, 'students'),
        where('orgId', '==', orgId),
        where('userId', '==', userId)
      ),
      snapshot => {
        const records = snapshot.docs.map(document => document.data() as Student);
        onData(records, { hasMore: false, totalLoaded: records.length });
      },
      error => {
        logListenerFallback('Real-time student-owned record', error);
        onData([], { hasMore: false, totalLoaded: 0 });
      }
    );
    return { ...fallbackHandle, unsubscribe };
  }

  const linkedIds = [...new Set(linkedStudentIds.filter(Boolean))];
  if (role !== 'PARENT' || linkedIds.length === 0) {
    onData([], { hasMore: false, totalLoaded: 0 });
    return fallbackHandle;
  }

  const records = new Map<string, Student>();
  const emit = () => onData([...records.values()], { hasMore: false, totalLoaded: records.size });
  const unsubscribers = linkedIds.map(studentId =>
    onSnapshot(
      doc(db, 'students', studentId),
      snapshot => {
        if (snapshot.exists()) {
          const student = snapshot.data() as Student;
          if (student.orgId === orgId && student.id === studentId) records.set(studentId, student);
          else records.delete(studentId);
        } else {
          records.delete(studentId);
        }
        emit();
      },
      error => {
        logListenerFallback('Real-time parent-linked student record', error);
        records.delete(studentId);
        emit();
      }
    )
  );
  return {
    ...fallbackHandle,
    unsubscribe: () => unsubscribers.forEach(unsubscribe => unsubscribe())
  };
}

export function subscribeToBatches(onData: (batches: Batch[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = filterDeletedItems(developmentFallback(MOCK_BATCHES, orgId), 'vidyaos_deleted_batch_ids');
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'batches'), where('orgId', '==', orgId), limit(100))
      : query(collection(db, 'batches'), limit(100));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = filterDeletedItems(snapshot.docs.map(d => d.data() as Batch), 'vidyaos_deleted_batch_ids');
          onData(list);
        } else {
          const fallback = filterDeletedItems(developmentFallback(MOCK_BATCHES, orgId), 'vidyaos_deleted_batch_ids');
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time batches', error);
        const fallback = filterDeletedItems(developmentFallback(MOCK_BATCHES, orgId), 'vidyaos_deleted_batch_ids');
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_BATCHES, orgId);
    if (import.meta.env.DEV) console.error('Could not start batches listener:', e);
    onData(fallback);
    return () => {};
  }
}

export function subscribeToTeachers(onData: (teachers: Teacher[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_TEACHERS, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'teachers'), where('orgId', '==', orgId), limit(100))
      : query(collection(db, 'teachers'), limit(100));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as Teacher);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_TEACHERS, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time teachers', error);
        const fallback = developmentFallback(MOCK_TEACHERS, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_TEACHERS, orgId);
    if (import.meta.env.DEV) console.error('Could not start teachers listener:', e);
    onData(fallback);
    return () => {};
  }
}

export function subscribeToInvoices(onData: (invoices: FeeInvoice[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_INVOICES, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'invoices'), where('orgId', '==', orgId), limit(250))
      : query(collection(db, 'invoices'), limit(250));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as FeeInvoice);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_INVOICES, orgId);
          onData(fallback);
        }

      },
      (error) => {
        logListenerFallback('Real-time invoices', error);
        const fallback = developmentFallback(MOCK_INVOICES, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_INVOICES, orgId);
    if (import.meta.env.DEV) console.error('Could not start invoices listener:', e);
    onData(fallback);
    return () => {};
  }
}

export type InvoicesSubscriptionHandle = PaginatedLoadHandle<FeeInvoice>;

/**
 * G1 — paginated realtime invoices. First page live, `loadMore()` fetches the
 * next cursor page so institutes with more than `pageSize` invoices stop
 * silently losing records off the fee ledger.
 */
export function subscribeInvoicesPaginated(
  onData: (invoices: FeeInvoice[], meta: PaginationMeta) => void,
  orgId?: string,
  pageSize = 250
): InvoicesSubscriptionHandle {
  const fallbackHandle: InvoicesSubscriptionHandle = {
    unsubscribe: () => {},
    loadMore: () => Promise.resolve(0),
    hasMore: () => false
  };
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_INVOICES, orgId);
      onData(fallback, { hasMore: false, totalLoaded: fallback.length });
      return fallbackHandle;
    }
    const handle = subscribePaginated<FeeInvoice>({
      collectionPath: 'invoices',
      orgField: 'orgId',
      orgId,
      pageSize,
      mapDoc: d => d.data() as FeeInvoice,
      getId: inv => inv.id,
      onData: (items, meta) => {
        onData(items.length > 0 ? items : developmentFallback(MOCK_INVOICES, orgId), meta);
      },
      onError: error => {
        logListenerFallback('Real-time invoices', error);
        onData(developmentFallback(MOCK_INVOICES, orgId), { hasMore: false, totalLoaded: 0 });
      }
    });
    return handle;
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start invoices paginated listener:', e);
    const fallback = developmentFallback(MOCK_INVOICES, orgId);
    onData(fallback, { hasMore: false, totalLoaded: fallback.length });
    return fallbackHandle;
  }
}

export function subscribeInvoicesForStudents(
  onData: (invoices: FeeInvoice[]) => void,
  orgId: string,
  studentIds: string[]
): () => void {
  return subscribeToStudentScopedCollection(
    'invoices',
    orgId,
    studentIds,
    MOCK_INVOICES,
    onData
  );
}

export function subscribeToPaymentSubmissions(
  onData: (submissions: PaymentSubmission[]) => void,
  orgId: string
) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData([]);
      return () => {};
    }
    const targetRef = query(
      collection(db, 'paymentSubmissions'),
      where('orgId', '==', orgId),
      limit(250)
    );
    return onSnapshot(
      targetRef,
      snapshot => onData(snapshot.docs.map(document => document.data() as PaymentSubmission)),
      error => {
        logListenerFallback('Payment submissions', error);
        onData([]);
      }
    );
  } catch (error) {
    if (import.meta.env.DEV) console.error('Could not start payment submissions listener:', error);
    onData([]);
    return () => {};
  }
}

export function subscribeToAttendance(onData: (records: AttendanceRecord[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_ATTENDANCE, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'attendance'), where('orgId', '==', orgId), limit(500))
      : query(collection(db, 'attendance'), limit(500));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as AttendanceRecord);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_ATTENDANCE, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time attendance', error);
        const fallback = developmentFallback(MOCK_ATTENDANCE, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_ATTENDANCE, orgId);
    if (import.meta.env.DEV) console.error('Could not start attendance listener:', e);
    onData(fallback);
    return () => {};
  }
}

export type AttendanceSubscriptionHandle = PaginatedLoadHandle<AttendanceRecord>;

/**
 * G1 — paginated realtime attendance. First page live, `loadMore()` fetches
 * the next cursor page so centres with more than `pageSize` attendance records
 * stop silently dropping older marks (a daily register grows fast).
 */
export function subscribeAttendancePaginated(
  onData: (records: AttendanceRecord[], meta: PaginationMeta) => void,
  orgId?: string,
  pageSize = 500
): AttendanceSubscriptionHandle {
  const fallbackHandle: AttendanceSubscriptionHandle = {
    unsubscribe: () => {},
    loadMore: () => Promise.resolve(0),
    hasMore: () => false
  };
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_ATTENDANCE, orgId);
      onData(fallback, { hasMore: false, totalLoaded: fallback.length });
      return fallbackHandle;
    }
    const handle = subscribePaginated<AttendanceRecord>({
      collectionPath: 'attendance',
      orgField: 'orgId',
      orgId,
      pageSize,
      mapDoc: d => d.data() as AttendanceRecord,
      getId: rec => rec.id,
      onData: (items, meta) => {
        onData(items.length > 0 ? items : developmentFallback(MOCK_ATTENDANCE, orgId), meta);
      },
      onError: error => {
        logListenerFallback('Real-time attendance', error);
        onData(developmentFallback(MOCK_ATTENDANCE, orgId), { hasMore: false, totalLoaded: 0 });
      }
    });
    return handle;
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start attendance paginated listener:', e);
    const fallback = developmentFallback(MOCK_ATTENDANCE, orgId);
    onData(fallback, { hasMore: false, totalLoaded: fallback.length });
    return fallbackHandle;
  }
}

export function subscribeAttendanceForStudents(
  onData: (records: AttendanceRecord[]) => void,
  orgId: string,
  studentIds: string[]
): () => void {
  return subscribeToStudentScopedCollection(
    'attendance',
    orgId,
    studentIds,
    MOCK_ATTENDANCE,
    onData
  );
}

export function subscribeToExams(onData: (exams: Exam[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_EXAMS, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'exams'), where('orgId', '==', orgId), limit(100))
      : query(collection(db, 'exams'), limit(100));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as Exam);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_EXAMS, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time exams', error);
        const fallback = developmentFallback(MOCK_EXAMS, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_EXAMS, orgId);
    if (import.meta.env.DEV) console.error('Could not start exams listener:', e);
    onData(fallback);
    return () => {};
  }
}

export function subscribeToAnnouncements(onData: (announcements: Announcement[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_ANNOUNCEMENTS, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'announcements'), where('orgId', '==', orgId), limit(100))
      : query(collection(db, 'announcements'), limit(100));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as Announcement);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_ANNOUNCEMENTS, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time announcements', error);
        const fallback = developmentFallback(MOCK_ANNOUNCEMENTS, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_ANNOUNCEMENTS, orgId);
    if (import.meta.env.DEV) console.error('Could not start announcements listener:', e);
    onData(fallback);
    return () => {};
  }
}

export function subscribeToStudyMaterials(onData: (materials: StudyMaterial[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_STUDY_MATERIALS, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'studyMaterials'), where('orgId', '==', orgId), limit(150))
      : query(collection(db, 'studyMaterials'), limit(150));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as StudyMaterial);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_STUDY_MATERIALS, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time study materials', error);
        const fallback = developmentFallback(MOCK_STUDY_MATERIALS, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_STUDY_MATERIALS, orgId);
    if (import.meta.env.DEV) console.error('Could not start study materials listener:', e);
    onData(fallback);
    return () => {};
  }
}

/**
 * F6 — the weekly class schedule. Org-scoped, read by every tenant member
 * (students/parents need it for the "Join Class" button) and written by the
 * desk (see the `timetableSlots` rules block).
 */
export function subscribeToTimetableSlots(onData: (slots: TimetableSlot[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_TIMETABLE, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'timetableSlots'), where('orgId', '==', orgId), limit(500))
      : query(collection(db, 'timetableSlots'), limit(500));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as TimetableSlot);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_TIMETABLE, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time timetable', error);
        const fallback = developmentFallback(MOCK_TIMETABLE, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_TIMETABLE, orgId);
    if (import.meta.env.DEV) console.error('Could not start timetable listener:', e);
    onData(fallback);
    return () => {};
  }
}

/**
 * F7 — a batch's chapter checklist. Org-scoped; read by every tenant member
 * (students/parents see coverage) and written by instructors/admins (see the
 * `syllabusTopics` rules block). Ordered by `sequence` client-side.
 */
export function subscribeToSyllabusTopics(onData: (topics: SyllabusTopic[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_SYLLABUS_TOPICS, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'syllabusTopics'), where('orgId', '==', orgId), limit(1000))
      : query(collection(db, 'syllabusTopics'), limit(1000));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as SyllabusTopic);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_SYLLABUS_TOPICS, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time syllabus coverage', error);
        const fallback = developmentFallback(MOCK_SYLLABUS_TOPICS, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_SYLLABUS_TOPICS, orgId);
    if (import.meta.env.DEV) console.error('Could not start syllabus listener:', e);
    onData(fallback);
    return () => {};
  }
}

/**
 * F8 — the PTM event windows an admin has opened. Org-scoped; every tenant
 * member reads them (the grid needs the title/date), only the desk writes.
 */
export function subscribeToPtmEvents(onData: (events: PtmEvent[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_PTM_EVENTS, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'ptmEvents'), where('orgId', '==', orgId), limit(200))
      : query(collection(db, 'ptmEvents'), limit(200));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(snapshot.docs.map(d => d.data() as PtmEvent));
        } else {
          onData(developmentFallback(MOCK_PTM_EVENTS, orgId));
        }
      },
      (error) => {
        logListenerFallback('Real-time PTM events', error);
        onData(developmentFallback(MOCK_PTM_EVENTS, orgId));
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_PTM_EVENTS, orgId);
    if (import.meta.env.DEV) console.error('Could not start PTM event listener:', e);
    onData(fallback);
    return () => {};
  }
}

/**
 * F8 — the bookable slots. Booking rows carry a child's name and the family's
 * uid, so `ptmSlots` is no longer org-wide readable:
 *
 *   - desk/admin/platform owner  → whole (org) grid
 *   - faculty                    → only their own diary column
 *   - student/parent             → free slots + only their own bookings
 *
 * Firestore rules are not filters, so each audience gets the constrained
 * listeners its read rule can prove and the results are merged by slot id.
 */
export function subscribeToPtmSlots(
  onData: (slots: PtmSlot[]) => void,
  orgId?: string,
  teacherId?: string,
  bookerUserId?: string,
  canReadAll = false
) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_PTM_SLOTS, orgId);
      onData(fallback);
      return () => {};
    }
    const base = () =>
      orgId
        ? query(collection(db, 'ptmSlots'), where('orgId', '==', orgId), limit(1000))
        : query(collection(db, 'ptmSlots'), limit(1000));

    const targets: ReturnType<typeof base>[] = [];
    if (canReadAll) {
      targets.push(base());
    } else {
      if (teacherId) {
        targets.push(query(base(), where('teacherId', '==', teacherId)));
      }
      if (bookerUserId) {
        targets.push(query(base(), where('status', '==', 'available')));
        targets.push(query(base(), where('bookedByUserId', '==', bookerUserId)));
      }
      // Defensive: an unrecognised role still gets a read attempt (rules decide)
      // rather than an empty calendar caused by a client-side gap.
      if (targets.length === 0) targets.push(base());
    }

    const results: PtmSlot[][] = targets.map(() => []);
    const emit = () => {
      const merged = new Map<string, PtmSlot>();
      results.flat().forEach(slot => merged.set(slot.id, slot));
      onData(
        merged.size > 0
          ? [...merged.values()]
          : developmentFallback(MOCK_PTM_SLOTS, orgId)
      );
    };
    const unsubs = targets.map((target, index) =>
      onSnapshot(
        target,
        (snapshot) => {
          results[index] = snapshot.docs.map(d => d.data() as PtmSlot);
          emit();
        },
        (error) => {
          logListenerFallback('Real-time PTM slots', error);
          results[index] = [];
          emit();
        }
      )
    );
    return () => unsubs.forEach(unsub => unsub());
  } catch (e) {
    const fallback = developmentFallback(MOCK_PTM_SLOTS, orgId);
    if (import.meta.env.DEV) console.error('Could not start PTM slot listener:', e);
    onData(fallback);
    return () => {};
  }
}

/**
 * F9 — the issued-document accession register. Staff/admin read the whole org;
 * a student (or parent) only sees documents for a student they are linked to,
 * so their session pins `studentId` to the child's record — the `issuedDocuments`
 * read rule only lets a non-staff reader through when the query is pinned that
 * way (see firestore.rules).
 */
export function subscribeToIssuedDocuments(
  onData: (documents: IssuedDocument[]) => void,
  orgId?: string,
  studentId?: string
) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_ISSUED_DOCUMENTS, orgId);
      onData(fallback);
      return () => {};
    }
    let targetRef = orgId
      ? query(collection(db, 'issuedDocuments'), where('orgId', '==', orgId), limit(1000))
      : query(collection(db, 'issuedDocuments'), limit(1000));
    if (studentId) {
      targetRef = query(targetRef, where('studentId', '==', studentId));
    }
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(snapshot.docs.map(d => d.data() as IssuedDocument));
        } else {
          onData(developmentFallback(MOCK_ISSUED_DOCUMENTS, orgId));
        }
      },
      (error) => {
        logListenerFallback('Real-time issued documents', error);
        onData(developmentFallback(MOCK_ISSUED_DOCUMENTS, orgId));
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_ISSUED_DOCUMENTS, orgId);
    if (import.meta.env.DEV) console.error('Could not start issued-document listener:', e);
    onData(fallback);
    return () => {};
  }
}

// ----------------------------------------------------
// AUDIT LOG (F1) — append-only change history
// ----------------------------------------------------

/**
 * Newest-first off the wire (requires the auditLogs composite index declared in
 * `firestore.indexes.json`), reversed below so the UI receives chronological
 * order — the exact pattern used by `subscribeToChatMessages`.
 */
export function subscribeToAuditLogs(onData: (entries: AuditLogEntry[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_AUDIT_LOGS, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(
          collection(db, 'auditLogs'),
          where('orgId', '==', orgId),
          orderBy('createdAtMs', 'desc'),
          limit(1000)
        )
      : query(collection(db, 'auditLogs'), orderBy('createdAtMs', 'desc'), limit(1000));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(snapshot.docs.map(d => d.data() as AuditLogEntry).reverse());
        } else {
          onData(developmentFallback(MOCK_AUDIT_LOGS, orgId));
        }
      },
      (error) => {
        logListenerFallback('Real-time audit logs', error);
        onData(developmentFallback(MOCK_AUDIT_LOGS, orgId));
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_AUDIT_LOGS, orgId);
    if (import.meta.env.DEV) console.error('Could not start audit logs listener:', e);
    onData(fallback);
    return () => {};
  }
}

export type AuditLogsSubscriptionHandle = PaginatedLoadHandle<AuditLogEntry>;

/**
 * G1 — paginated realtime audit logs. Audit history is the one collection in
 * the product that grows without bound (every mutation writes a frame), so a
 * fixed `limit` is the worst place to drop records. Newest-first off the wire
 * (same composite index as the legacy listener); `loadMore()` fetches the next
 * older page. Consumers sort for display, so array order is a detail.
 */
export function subscribeAuditLogsPaginated(
  onData: (entries: AuditLogEntry[], meta: PaginationMeta) => void,
  orgId?: string,
  pageSize = 250
): AuditLogsSubscriptionHandle {
  const fallbackHandle: AuditLogsSubscriptionHandle = {
    unsubscribe: () => {},
    loadMore: () => Promise.resolve(0),
    hasMore: () => false
  };
  try {
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_AUDIT_LOGS, orgId);
      onData(fallback, { hasMore: false, totalLoaded: fallback.length });
      return fallbackHandle;
    }
    const handle = subscribePaginated<AuditLogEntry>({
      collectionPath: 'auditLogs',
      orgField: 'orgId',
      orgId,
      pageSize,
      orderField: 'createdAtMs',
      orderDirection: 'desc',
      mapDoc: d => d.data() as AuditLogEntry,
      getId: entry => entry.id,
      onData: (items, meta) => {
        onData(items.length > 0 ? items : developmentFallback(MOCK_AUDIT_LOGS, orgId), meta);
      },
      onError: error => {
        logListenerFallback('Real-time audit logs', error);
        onData(developmentFallback(MOCK_AUDIT_LOGS, orgId), { hasMore: false, totalLoaded: 0 });
      }
    });
    return handle;
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start audit logs paginated listener:', e);
    const fallback = developmentFallback(MOCK_AUDIT_LOGS, orgId);
    onData(fallback, { hasMore: false, totalLoaded: fallback.length });
    return fallbackHandle;
  }
}

/**
 * Best-effort append-only audit write. A failed audit frame must NEVER take
 * down the primary mutation that triggered it, so unlike most persist helpers
 * this never throws — it degrades to a console warning.
 */
export async function persistAuditLogToFirestore(entry: AuditLogEntry): Promise<void> {
  try {
    await setDoc(doc(db, 'auditLogs', entry.id), cleanFirestoreData(entry));
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn(`Audit entry kept locally only (${entry.id}):`, error);
    } else {
      console.warn(`Audit log write failed (${entry.id}).`);
    }
  }
}

// ----------------------------------------------------
// INQUIRIES / LEADS (F2) — admission pipeline CRM
// ----------------------------------------------------

/**
 * Newest-first off the wire (requires the `inquiries` composite index declared
 * in `firestore.indexes.json`), reversed so the UI receives chronological order
 * — the same pattern as `subscribeToChatMessages` / `subscribeToAuditLogs`.
 */
export function subscribeToInquiries(
  onData: (inquiries: Inquiry[]) => void,
  orgId?: string,
  canReadLeads = false
) {
  try {
    if (!canReadLeads) {
      onData([]);
      return () => {};
    }
    if (shouldUseMockFallbackOnly()) {
      const fallback = developmentFallback(MOCK_INQUIRIES, orgId);
      onData(fallback);
      return () => {};
    }
    const targetRef = orgId
      ? query(
          collection(db, 'inquiries'),
          where('orgId', '==', orgId),
          orderBy('createdAtMs', 'desc'),
          limit(500)
        )
      : query(collection(db, 'inquiries'), orderBy('createdAtMs', 'desc'), limit(500));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(snapshot.docs.map(d => d.data() as Inquiry).reverse());
        } else {
          onData(developmentFallback(MOCK_INQUIRIES, orgId));
        }
      },
      (error) => {
        logListenerFallback('Real-time inquiries', error);
        onData(developmentFallback(MOCK_INQUIRIES, orgId));
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_INQUIRIES, orgId);
    if (import.meta.env.DEV) console.error('Could not start inquiries listener:', e);
    onData(fallback);
    return () => {};
  }
}

export async function persistInquiryToFirestore(inquiry: Inquiry): Promise<void> {
  try {
    await setDoc(doc(db, 'inquiries', inquiry.id), cleanFirestoreData(inquiry));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `inquiries/${inquiry.id}`);
  }
}

export async function deleteInquiryFromFirestore(inquiryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'inquiries', inquiryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `inquiries/${inquiryId}`);
  }
}

// ----------------------------------------------------
// LEAVE REQUESTS (F3) — absence asks → review → excused attendance
// ----------------------------------------------------

/**
 * Newest-first off the wire (requires the `leaveRequests` composite index in
 * `firestore.indexes.json`), reversed to chronological — same shape as
 * `subscribeToInquiries`.
 */
export function subscribeToLeaveRequests(
  onData: (requests: LeaveRequest[]) => void,
  orgId: string | undefined,
  role: UserRole,
  userId: string
) {
  try {
    const deskAccess = role === 'PLATFORM_OWNER' || role === 'CENTER_ADMIN' || role === 'STAFF';
    const fullBoardAccess = deskAccess || role === 'TEACHER';
    if (!fullBoardAccess && (!orgId || (role !== 'STUDENT' && role !== 'PARENT'))) {
      onData([]);
      return () => {};
    }
    const ownRequests = (requests: LeaveRequest[]) =>
      fullBoardAccess ? requests : requests.filter(request => request.requestedByUserId === userId);

    if (shouldUseMockFallbackOnly()) {
      const fallback = ownRequests(developmentFallback(MOCK_LEAVE_REQUESTS, orgId));
      onData(fallback);
      return () => {};
    }
    const baseQuery = orgId
      ? [
          where('orgId', '==', orgId),
          ...(!fullBoardAccess ? [where('requestedByUserId', '==', userId)] : []),
          orderBy('createdAtMs', 'desc'),
          limit(500)
        ]
      : [
          ...(!fullBoardAccess ? [where('requestedByUserId', '==', userId)] : []),
          orderBy('createdAtMs', 'desc'),
          limit(500)
        ];
    const targetRef = query(
      collection(db, 'leaveRequests'),
      ...baseQuery
    );
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(ownRequests(snapshot.docs.map(d => d.data() as LeaveRequest).reverse()));
        } else {
          onData(ownRequests(developmentFallback(MOCK_LEAVE_REQUESTS, orgId)));
        }
      },
      (error) => {
        logListenerFallback('Real-time leave requests', error);
        onData(ownRequests(developmentFallback(MOCK_LEAVE_REQUESTS, orgId)));
      }
    );
  } catch (e) {
    const fallback = role === 'PLATFORM_OWNER' || role === 'CENTER_ADMIN' || role === 'STAFF' || role === 'TEACHER'
      ? developmentFallback(MOCK_LEAVE_REQUESTS, orgId)
      : developmentFallback(MOCK_LEAVE_REQUESTS, orgId).filter(request => request.requestedByUserId === userId);
    if (import.meta.env.DEV) console.error('Could not start leaveRequests listener:', e);
    onData(fallback);
    return () => {};
  }
}

export async function persistLeaveRequestToFirestore(request: LeaveRequest): Promise<void> {
  try {
    await setDoc(doc(db, 'leaveRequests', request.id), cleanFirestoreData(request));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaveRequests/${request.id}`);
  }
}

export async function deleteLeaveRequestFromFirestore(requestId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leaveRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leaveRequests/${requestId}`);
  }
}

// ----------------------------------------------------
// STAFF OPS (F4) — faculty self-attendance rows + salary slips
// ----------------------------------------------------

/**
 * Faculty attendance rows, newest day first (requires the `teacherAttendance`
 * composite index: orgId ASC, date DESC). One doc per (teacher, day), so a
 * month grid renders by filtering this list — no per-month re-subscribe.
 */
export function subscribeToTeacherAttendance(
  onData: (records: TeacherAttendance[]) => void,
  orgId: string | undefined,
  role: UserRole,
  teacherId?: string
) {
  try {
    const deskAccess = role === 'PLATFORM_OWNER' || role === 'CENTER_ADMIN' || role === 'STAFF';
    const teacherAccess = role === 'TEACHER' && Boolean(orgId && teacherId);
    if (!deskAccess && !teacherAccess) {
      onData([]);
      return () => {};
    }
    const ownRecords = (records: TeacherAttendance[]) =>
      deskAccess ? records : records.filter(record => record.teacherId === teacherId);

    if (shouldUseMockFallbackOnly()) {
      onData(ownRecords(developmentFallback(MOCK_TEACHER_ATTENDANCE, orgId)));
      return () => {};
    }
    const targetRef = teacherAccess
      ? query(
          collection(db, 'teacherAttendance'),
          where('orgId', '==', orgId),
          where('teacherId', '==', teacherId),
          orderBy('date', 'desc'),
          limit(1000)
        )
      : orgId
        ? query(
            collection(db, 'teacherAttendance'),
            where('orgId', '==', orgId),
            orderBy('date', 'desc'),
            limit(1000)
          )
        : query(collection(db, 'teacherAttendance'), orderBy('date', 'desc'), limit(1000));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(ownRecords(snapshot.docs.map(d => d.data() as TeacherAttendance)));
        } else {
          onData(ownRecords(developmentFallback(MOCK_TEACHER_ATTENDANCE, orgId)));
        }
      },
      (error) => {
        logListenerFallback('Real-time teacher attendance', error);
        onData(ownRecords(developmentFallback(MOCK_TEACHER_ATTENDANCE, orgId)));
      }
    );
  } catch (e) {
    const fallback = (role === 'PLATFORM_OWNER' || role === 'CENTER_ADMIN' || role === 'STAFF')
      ? developmentFallback(MOCK_TEACHER_ATTENDANCE, orgId)
      : developmentFallback(MOCK_TEACHER_ATTENDANCE, orgId).filter(record => record.teacherId === teacherId);
    if (import.meta.env.DEV) console.error('Could not start teacherAttendance listener:', e);
    onData(fallback);
    return () => {};
  }
}

/** Upserts the single (teacher, day) row — `setDoc` overwrites, same doc id. */
export async function persistTeacherAttendanceToFirestore(
  record: TeacherAttendance
): Promise<void> {
  try {
    await setDoc(doc(db, 'teacherAttendance', record.id), cleanFirestoreData(record));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teacherAttendance/${record.id}`);
  }
}

/** Clears one cell on the admin grid (staff/admin only, mirrors the rules). */
export async function deleteTeacherAttendanceFromFirestore(recordId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teacherAttendance', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teacherAttendance/${recordId}`);
  }
}

/**
 * Salary slips, newest issued first (requires the `salarySlips` composite
 * index: orgId ASC, createdAtMs DESC) — same shape as the leave listener.
 */
export function subscribeToSalarySlips(
  onData: (slips: SalarySlip[]) => void,
  orgId: string | undefined,
  role: UserRole,
  teacherId?: string
) {
  try {
    const deskAccess = role === 'PLATFORM_OWNER' || role === 'CENTER_ADMIN' || role === 'STAFF';
    const teacherAccess = role === 'TEACHER' && Boolean(orgId && teacherId);
    if (!deskAccess && !teacherAccess) {
      onData([]);
      return () => {};
    }
    const ownSlips = (slips: SalarySlip[]) =>
      deskAccess ? slips : slips.filter(slip => slip.teacherId === teacherId);

    if (shouldUseMockFallbackOnly()) {
      onData(ownSlips(developmentFallback(MOCK_SALARY_SLIPS, orgId)));
      return () => {};
    }
    const targetRef = teacherAccess
      ? query(
          collection(db, 'salarySlips'),
          where('orgId', '==', orgId),
          where('teacherId', '==', teacherId),
          orderBy('createdAtMs', 'desc'),
          limit(500)
        )
      : orgId
        ? query(
            collection(db, 'salarySlips'),
            where('orgId', '==', orgId),
            orderBy('createdAtMs', 'desc'),
            limit(500)
          )
        : query(collection(db, 'salarySlips'), orderBy('createdAtMs', 'desc'), limit(500));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(ownSlips(snapshot.docs.map(d => d.data() as SalarySlip)));
        } else {
          onData(ownSlips(developmentFallback(MOCK_SALARY_SLIPS, orgId)));
        }
      },
      (error) => {
        logListenerFallback('Real-time salary slips', error);
        onData(ownSlips(developmentFallback(MOCK_SALARY_SLIPS, orgId)));
      }
    );
  } catch (e) {
    const fallback = (role === 'PLATFORM_OWNER' || role === 'CENTER_ADMIN' || role === 'STAFF')
      ? developmentFallback(MOCK_SALARY_SLIPS, orgId)
      : developmentFallback(MOCK_SALARY_SLIPS, orgId).filter(slip => slip.teacherId === teacherId);
    if (import.meta.env.DEV) console.error('Could not start salarySlips listener:', e);
    onData(fallback);
    return () => {};
  }
}

export async function persistSalarySlipToFirestore(slip: SalarySlip): Promise<void> {
  try {
    await setDoc(doc(db, 'salarySlips', slip.id), cleanFirestoreData(slip));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `salarySlips/${slip.id}`);
  }
}

export async function deleteSalarySlipFromFirestore(slipId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'salarySlips', slipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `salarySlips/${slipId}`);
  }
}

// ----------------------------------------------------
// F5 — EXPENSE TRACKING & PROFIT/LOSS
// ----------------------------------------------------

/**
 * Tenant expense ledger, newest expense date first (composite index
 * expenses: orgId ASC, expenseDate DESC). Falls back to demo rows in dev.
 */
export function subscribeToExpenses(onData: (expenses: Expense[]) => void, orgId?: string) {
  try {
    const expensesQuery = orgId
      ? query(
          collection(db, 'expenses'),
          where('orgId', '==', orgId),
          orderBy('expenseDate', 'desc'),
          limit(1000)
        )
      : query(collection(db, 'expenses'), orderBy('expenseDate', 'desc'), limit(1000));

    const unsubscribe = onSnapshot(
      expensesQuery,
      snapshot => {
        onData(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
      },
      error => {
        logListenerFallback('expenses', error);
        onData(developmentFallback(MOCK_EXPENSES, orgId));
      }
    );

    return unsubscribe;
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start expenses listener:', e);
    onData(developmentFallback(MOCK_EXPENSES, orgId));
    return () => {};
  }
}

export async function persistExpenseToFirestore(expense: Expense): Promise<void> {
  try {
    await setDoc(doc(db, 'expenses', expense.id), cleanFirestoreData(expense));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `expenses/${expense.id}`);
  }
}

export async function deleteExpenseFromFirestore(expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `expenses/${expenseId}`);
  }
}

// ----------------------------------------------------
// ATOMIC FIRESTORE MUTATIONS & CONSISTENCY (writeBatch & runTransaction)
// ----------------------------------------------------

/**
 * Atomically enrolls a student and updates the associated batch document's studentIds array.
 */
export async function persistStudentWithBatchAtomically(
  student: Student,
  batchesToUpdate: Batch[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', student.id), student);

    for (const b of batchesToUpdate) {
      batch.set(doc(db, 'batches', b.id), b);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${student.id}`);
  }
}

/**
 * Atomically deletes a student and removes student ID from all batch rosters.
 */
export async function deleteStudentAtomically(
  studentId: string,
  batchesToClean: Batch[],
  userId?: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'students', studentId));

    for (const b of batchesToClean) {
      const cleanedIds = b.studentIds.filter(id => id !== studentId);
      batch.set(doc(db, 'batches', b.id), { ...b, studentIds: cleanedIds });
    }

    if (userId) {
      batch.set(doc(db, 'users', userId), {
        status: 'vacated',
        vacatedAt: new Date().toISOString(),
        orgId: ''
      }, { merge: true });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
  }
}

/**
 * Atomically records a payment and updates the invoice paidAmount and status.
 */
export async function recordPaymentAtomically(
  invoiceId: string,
  payment: PaymentRecord
): Promise<FeeInvoice> {
  try {
    return await runTransaction(db, async transaction => {
      const invoiceRef = doc(db, 'invoices', invoiceId);
      const invoiceSnapshot = await transaction.get(invoiceRef);
      if (!invoiceSnapshot.exists()) {
        throw new Error('Invoice not found.');
      }
      const invoice = invoiceSnapshot.data() as FeeInvoice;
      const balance = invoice.netAmount - invoice.paidAmount;
      if (!Number.isFinite(payment.amount) || payment.amount <= 0 || payment.amount > balance) {
        throw new Error('Payment amount exceeds the current invoice balance.');
      }
      const normalizedReference = payment.transactionRef.trim().toLowerCase();
      if (invoice.payments?.some(existing => existing.transactionRef.trim().toLowerCase() === normalizedReference)) {
        throw new Error('This payment reference has already been recorded.');
      }
      const paidAmount = invoice.paidAmount + payment.amount;
      let installments = invoice.installments;
      let status: FeeInvoice['status'];
      if (installments && installments.length) {
        const allocation = allocatePayment(installments, payment.amount, payment.id);
        installments = allocation.installments;
        status = invoiceStatusFromInstallments(installments);
      } else {
        status = paidAmount >= invoice.netAmount ? 'paid' : 'partially_paid';
      }
      const updatedInvoice: FeeInvoice = {
        ...invoice,
        paidAmount,
        ...(installments ? { installments } : {}),
        status,
        payments: [...(invoice.payments || []), payment]
      };
      transaction.set(invoiceRef, cleanFirestoreData(updatedInvoice));
      return updatedInvoice;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `invoices/${invoiceId}`);
  }
}

export async function createPaymentSubmission(submission: PaymentSubmission): Promise<void> {
    try {
      await setDoc(
        doc(db, 'paymentSubmissions', submission.id),
        cleanFirestoreData(submission)
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `paymentSubmissions/${submission.id}`);
    }
  }

export async function verifyPaymentSubmission(
    submissionId: string,
    reviewerId: string,
    reviewerName: string
  ): Promise<FeeInvoice> {
    try {
      return await runTransaction(db, async transaction => {
        const submissionRef = doc(db, 'paymentSubmissions', submissionId);
        const submissionSnapshot = await transaction.get(submissionRef);
        if (!submissionSnapshot.exists()) {
          throw new Error('Payment submission was not found.');
        }

        const submission = submissionSnapshot.data() as PaymentSubmission;
        if (submission.status !== 'pending_verification') {
          throw new Error('This payment submission has already been reviewed.');
        }

        const invoiceRef = doc(db, 'invoices', submission.invoiceId);
        const invoiceSnapshot = await transaction.get(invoiceRef);
        if (!invoiceSnapshot.exists()) {
          throw new Error('The invoice for this payment could not be found.');
        }

        const invoice = invoiceSnapshot.data() as FeeInvoice;
        const existingPayments = invoice.payments || [];
        const normalizedReference = submission.transactionRef.trim().toLowerCase();
        if (existingPayments.some(payment => payment.transactionRef.trim().toLowerCase() === normalizedReference)) {
          throw new Error('This UPI reference has already been recorded on the invoice.');
        }

        const balance = invoice.netAmount - invoice.paidAmount;
        if (!Number.isFinite(submission.amount) || submission.amount <= 0 || submission.amount > balance) {
          throw new Error('The submitted amount exceeds the current invoice balance.');
        }

        const verifiedAt = new Date().toISOString();
        const payment: PaymentRecord = {
          id: submission.id,
          invoiceId: invoice.id,
          amount: submission.amount,
          paymentDate: verifiedAt.slice(0, 10),
          paymentMethod: 'UPI',
          transactionRef: submission.transactionRef,
          receivedBy: reviewerName,
          receiptNo: `REC-${Date.now()}-${submission.id.slice(-6)}`,
          upiApp: submission.upiApp,
          status: 'verified',
          verifiedBy: reviewerName,
          verifiedAt
        };
        const paidAmount = invoice.paidAmount + submission.amount;
        let installments = invoice.installments;
        let status: FeeInvoice['status'];
        if (installments && installments.length) {
          const allocation = allocatePayment(installments, submission.amount, payment.id);
          installments = allocation.installments;
          status = invoiceStatusFromInstallments(installments);
        } else {
          status = paidAmount >= invoice.netAmount ? 'paid' : 'partially_paid';
        }
        const updatedInvoice: FeeInvoice = {
          ...invoice,
          paidAmount,
          ...(installments ? { installments } : {}),
          status,
          payments: [...existingPayments, payment]
        };

        transaction.set(invoiceRef, cleanFirestoreData(updatedInvoice));
        transaction.update(submissionRef, {
          status: 'verified',
          reviewedBy: reviewerId,
          reviewedAt: verifiedAt
        });
        return updatedInvoice;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `paymentSubmissions/${submissionId}`);
    }
  }

export async function rejectPaymentSubmission(
    submissionId: string,
    reviewerId: string,
    reason: string
  ): Promise<void> {
    try {
      await runTransaction(db, async transaction => {
        const submissionRef = doc(db, 'paymentSubmissions', submissionId);
        const submissionSnapshot = await transaction.get(submissionRef);
        if (!submissionSnapshot.exists()) {
          throw new Error('Payment submission was not found.');
        }
        const submission = submissionSnapshot.data() as PaymentSubmission;
        if (submission.status !== 'pending_verification') {
          throw new Error('This payment submission has already been reviewed.');
        }
        transaction.update(submissionRef, {
          status: 'rejected',
          reviewedBy: reviewerId,
          reviewedAt: new Date().toISOString(),
          rejectionReason: reason.trim().slice(0, 200) || 'Payment could not be verified.'
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `paymentSubmissions/${submissionId}`);
  }
}

// --- G5: Razorpay payment-link requests & the fulfilled-link subscription ---

/**
 * Queue a payment-link request for an invoice. The `createPaymentLink` Cloud
 * Function (Blaze) picks it up, calls Razorpay, and fills in `url` + status
 * `created`. Until then the link stays `requested` — the UPI/UTR flow below is
 * the always-on zero-fee fallback.
 */
export async function requestPaymentLink(
  orgId: string,
  invoiceId: string,
  opts: {
    amountInr: number;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    notes?: Record<string, string>;
  }
): Promise<RazorpayPaymentLink> {
  const id = `link_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const link: RazorpayPaymentLink = {
    id,
    orgId,
    invoiceId,
    amountPaise: rzpAmountToPaise(opts.amountInr),
    amount: Math.round((Number.isFinite(opts.amountInr) ? opts.amountInr : 0) * 100) / 100,
    customerName: opts.customerName,
    customerPhone: opts.customerPhone,
    customerEmail: opts.customerEmail,
    notes: { source: 'vidyaos', orgId, invoiceId, ...opts.notes },
    status: 'requested',
    createdAt: new Date().toISOString()
  };
  try {
    await setDoc(doc(db, 'paymentLinks', id), cleanFirestoreData(link));
    return link;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `paymentLinks/${id}`);
  }
}

/**
 * Queue a cloud-store SKU purchase (no invoice). The `createPaymentLink`
 * Function turns it into a Razorpay link; the webhook grants the entitlement
 * on the org when the payment clears.
 */
export async function requestCloudSkuPurchase(
  orgId: string,
  skuId: CloudSkuId,
  opts: { customerName?: string; customerPhone?: string; customerEmail?: string } = {}
): Promise<RazorpayPaymentLink> {
  const id = `link_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const sku = getCloudSku(skuId);
  const amountInr = sku?.priceMonthly ?? 0;
  const link: RazorpayPaymentLink = {
    id,
    orgId,
    amountPaise: rzpAmountToPaise(amountInr),
    amount: amountInr,
    customerName: opts.customerName,
    customerPhone: opts.customerPhone,
    customerEmail: opts.customerEmail,
    notes: { source: 'vidyaos', orgId, sku: skuId },
    status: 'requested',
    createdAt: new Date().toISOString()
  };
  try {
    await setDoc(doc(db, 'paymentLinks', id), cleanFirestoreData(link));
    return link;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `paymentLinks/${id}`);
  }
}

export function subscribeToPaymentLinks(
  onData: (links: RazorpayPaymentLink[]) => void,
  orgId?: string
) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(developmentFallback(MOCK_PAYMENT_LINKS, orgId));
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'paymentLinks'), where('orgId', '==', orgId), limit(250))
      : query(collection(db, 'paymentLinks'), limit(250));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(snapshot.docs.map(d => d.data() as RazorpayPaymentLink));
        } else {
          onData(developmentFallback(MOCK_PAYMENT_LINKS, orgId));
        }
      },
      (error) => {
        logListenerFallback('Real-time payment links', error);
        onData(developmentFallback(MOCK_PAYMENT_LINKS, orgId));
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_PAYMENT_LINKS, orgId);
    if (import.meta.env.DEV) console.error('Could not start payment-links listener:', e);
    onData(fallback);
    return () => {};
  }
}

export async function persistStudentToFirestore(student: Student): Promise<void> {
  try {
    await setDoc(doc(db, 'students', student.id), cleanFirestoreData(student));
  } catch (error) {
    console.warn(`Firestore student update notice (${student.id}):`, error);
  }
}

export async function deleteStudentFromFirestore(studentId: string, userId?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
  }
  if (userId) {
    try {
      await setDoc(doc(db, 'users', userId), {
        status: 'vacated',
        vacatedAt: new Date().toISOString(),
        orgId: ''
      }, { merge: true });
    } catch (e) {
      console.warn(`Firestore student user profile vacate notice (${userId}):`, e);
    }
  }
}

export async function persistBatchToFirestore(batch: Batch): Promise<void> {
  try {
    await setDoc(doc(db, 'batches', batch.id), cleanFirestoreData(batch));
  } catch (error) {
    console.warn(`Firestore batch update notice (${batch.id}):`, error);
  }
}

export async function persistTeacherToFirestore(teacher: Teacher): Promise<void> {
  try {
    const safeTeacher = { ...teacher } as any;
    delete safeTeacher.password;
    await setDoc(doc(db, 'teachers', teacher.id), cleanFirestoreData(safeTeacher));
  } catch (error) {
    console.warn(`Firestore teacher update notice (${teacher.id}):`, error);
  }
}

export async function deleteTeacherFromFirestore(teacherId: string, userId?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teachers', teacherId));
  } catch (error) {
    console.warn(`Firestore teacher delete notice (${teacherId}):`, error);
  }
  if (userId) {
    try {
      await setDoc(doc(db, 'users', userId), {
        status: 'vacated',
        vacatedAt: new Date().toISOString(),
        orgId: ''
      }, { merge: true });
    } catch (e) {
      console.warn(`Firestore user profile vacate notice (${userId}):`, e);
    }
  }
}

export async function deleteBatchFromFirestore(batchId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'batches', batchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `batches/${batchId}`);
  }
}

export async function persistInvoiceToFirestore(invoice: FeeInvoice): Promise<void> {
  try {
    await setDoc(doc(db, 'invoices', invoice.id), invoice);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `invoices/${invoice.id}`);
  }
}

export async function deleteInvoiceFromFirestore(invoiceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invoices', invoiceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `invoices/${invoiceId}`);
  }
}

export async function persistAttendanceToFirestore(record: AttendanceRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'attendance', record.id), cleanFirestoreData(record));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `attendance/${record.id}`);
  }
}

export async function deleteAttendanceFromFirestore(attId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'attendance', attId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `attendance/${attId}`);
  }
}

export async function persistExamToFirestore(exam: Exam): Promise<void> {
  try {
    await setDoc(doc(db, 'exams', exam.id), exam);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `exams/${exam.id}`);
  }
}

export async function deleteExamFromFirestore(examId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'exams', examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `exams/${examId}`);
  }
}

export function subscribeToExamResults(
  onData: (results: ExamResult[]) => void,
  orgId?: string,
  studentIds?: string[]
) {
  if (studentIds !== undefined) {
    return subscribeToStudentScopedCollection(
      'examResults',
      orgId || '',
      studentIds,
      MOCK_EXAM_RESULTS,
      onData
    );
  }

  try {
    const targetRef = orgId
      ? query(collection(db, 'examResults'), where('orgId', '==', orgId), limit(500))
      : query(collection(db, 'examResults'), limit(500));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as ExamResult);
          onData(list);
        } else {
          onData(developmentFallback(MOCK_EXAM_RESULTS, orgId));
        }
      },
      (error) => {
        logListenerFallback('Real-time exam results', error);
        onData(developmentFallback(MOCK_EXAM_RESULTS, orgId));
      }
    );
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start exam results listener:', e);
    onData(developmentFallback(MOCK_EXAM_RESULTS, orgId));
    return () => {};
  }
}

export async function persistExamResultsToFirestore(examId: string, results: ExamResult[], orgId?: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const r of results) {
      const recordWithOrg = orgId ? { ...r, orgId } : r;
      batch.set(doc(db, 'examResults', r.id), recordWithOrg);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `examResults/${examId}`);
  }
}

export function subscribeToAssignments(onData: (assignments: Assignment[]) => void, orgId?: string) {
  try {
    const targetRef = orgId
      ? query(collection(db, 'assignments'), where('orgId', '==', orgId), limit(150))
      : query(collection(db, 'assignments'), limit(150));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list = snapshot.docs.map(d => d.data() as Assignment);
          onData(list);
        } else {
          const fallback = developmentFallback(MOCK_ASSIGNMENTS, orgId);
          onData(fallback);
        }
      },
      (error) => {
        logListenerFallback('Real-time assignments', error);
        const fallback = developmentFallback(MOCK_ASSIGNMENTS, orgId);
        onData(fallback);
      }
    );
  } catch (e) {
    const fallback = developmentFallback(MOCK_ASSIGNMENTS, orgId);
    if (import.meta.env.DEV) console.error('Could not start assignments listener:', e);
    onData(fallback);
    return () => {};
  }
}

export async function persistAssignmentToFirestore(assign: Assignment): Promise<void> {
  try {
    await setDoc(doc(db, 'assignments', assign.id), assign);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `assignments/${assign.id}`);
  }
}

export async function deleteAssignmentFromFirestore(assignId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'assignments', assignId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `assignments/${assignId}`);
  }
}

export async function persistOrganizationToFirestore(org: Organization): Promise<void> {
  try {
    await setDoc(doc(db, 'organizations', org.id), org);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `organizations/${org.id}`);
  }
}

export async function persistUserRoleToFirestore(user: User): Promise<void> {
  try {
    const safeUser = { ...user } as any;
    delete safeUser.password;
    await setDoc(doc(db, 'users', user.id), safeUser, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.id}`);
  }
}

export async function persistAnnouncementToFirestore(announcement: Announcement): Promise<void> {
  try {
    await setDoc(doc(db, 'announcements', announcement.id), announcement);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `announcements/${announcement.id}`);
  }
}

export async function deleteAnnouncementFromFirestore(annId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', annId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${annId}`);
  }
}

export async function persistStudyMaterialToFirestore(mat: StudyMaterial): Promise<void> {
  try {
    await setDoc(doc(db, 'studyMaterials', mat.id), mat);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `studyMaterials/${mat.id}`);
  }
}

export async function deleteStudyMaterialFromFirestore(matId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'studyMaterials', matId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `studyMaterials/${matId}`);
  }
}

// ----------------------------------------------------
// TIMETABLE (F6) — weekly schedule + optional live class link
// ----------------------------------------------------

export async function persistTimetableSlotToFirestore(slot: TimetableSlot): Promise<void> {
  try {
    await setDoc(doc(db, 'timetableSlots', slot.id), cleanFirestoreData(slot));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `timetableSlots/${slot.id}`);
  }
}

export async function deleteTimetableSlotFromFirestore(slotId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'timetableSlots', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `timetableSlots/${slotId}`);
  }
}

// ----------------------------------------------------
// SYLLABUS COVERAGE (F7) — chapter checklist per batch
// ----------------------------------------------------

export async function persistSyllabusTopicToFirestore(topic: SyllabusTopic): Promise<void> {
  try {
    await setDoc(doc(db, 'syllabusTopics', topic.id), cleanFirestoreData(topic));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `syllabusTopics/${topic.id}`);
  }
}

/**
 * "Generate from template" writes a whole chapter list at once. Firestore's
 * per-document rules still run for every write in the batch, so a teacher or
 * admin authorising the create is checked exactly as with single writes.
 */
export async function persistSyllabusTopicsBatch(topics: SyllabusTopic[]): Promise<void> {
  if (topics.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const topic of topics) {
      batch.set(doc(db, 'syllabusTopics', topic.id), cleanFirestoreData(topic));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `syllabusTopics`);
  }
}

export async function deleteSyllabusTopicFromFirestore(topicId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'syllabusTopics', topicId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `syllabusTopics/${topicId}`);
  }
}

// ----------------------------------------------------
// PTM (F8) — parent–teacher meeting events + slots
// ----------------------------------------------------

export async function persistPtmEventToFirestore(event: PtmEvent): Promise<void> {
  try {
    await setDoc(doc(db, 'ptmEvents', event.id), cleanFirestoreData(event));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ptmEvents/${event.id}`);
  }
}

/** Slot generation writes a whole grid at once (per-doc rules still apply). */
export async function persistPtmSlotsBatch(slots: PtmSlot[]): Promise<void> {
  if (slots.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const slot of slots) {
      batch.set(doc(db, 'ptmSlots', slot.id), cleanFirestoreData(slot));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ptmSlots`);
  }
}

export async function deletePtmEventFromFirestore(eventId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ptmEvents', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ptmEvents/${eventId}`);
  }
}

export async function deletePtmSlotFromFirestore(slotId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ptmSlots', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ptmSlots/${slotId}`);
  }
}

/**
 * F9 — append one row to the issued-document accession register. Writes are
 * append-only (the `issuedDocuments` rules reject update/delete) so a TC serial
 * recorded here can never be edited or reused.
 */
export async function persistIssuedDocumentToFirestore(document: IssuedDocument): Promise<void> {
  try {
    await setDoc(doc(db, 'issuedDocuments', document.id), cleanFirestoreData(document));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `issuedDocuments/${document.id}`);
  }
}

/**
 * F8 — claim a slot without ever double-booking it.
 *
 * The read → validate → write runs inside `runTransaction`, so if two parents
 * tap the same slot the loser's transaction is retried against the winner's
 * commit, re-reads `status: 'booked'`, and `applyBooking` throws the friendly
 * "just taken" error. The `ptmSlots` rules re-check the same invariant server
 * side (a booker may only move 'available' → 'booked' inside the field-lock),
 * so even a hand-rolled client can't grab a taken slot.
 */
export async function bookPtmSlotInTransaction(slotId: string, actor: BookingActor): Promise<PtmSlot> {
  try {
    return await runTransaction(db, async transaction => {
      const slotRef = doc(db, 'ptmSlots', slotId);
      const snapshot = await transaction.get(slotRef);
      if (!snapshot.exists()) {
        throw new Error('That meeting slot no longer exists.');
      }
      const booked = applyBooking(snapshot.data() as PtmSlot, actor);
      transaction.set(slotRef, cleanFirestoreData(booked));
      return booked;
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const friendly =
      raw.includes('just taken') || raw.includes('no longer') || raw.includes('signed in')
        ? raw
        : raw.includes('permission-denied') || raw.includes('insufficient permissions')
        ? 'Your account is not allowed to book meetings at this centre. Please contact the desk.'
        : 'Could not book that slot. Please try again.';
    if (import.meta.env.DEV) console.error('PTM booking failed:', raw);
    throw new Error(friendly);
  }
}

/**
 * F8 — release a booking. The same `applyCancel` guard the unit tests run
 * decides whether the slot goes back to 'available' (fields explicitly nulled
 * so the rules field-lock can still see them), then the write follows.
 */
export async function cancelPtmBookingInFirestore(slot: PtmSlot): Promise<PtmSlot> {
  try {
    const released = applyCancel(slot, slot.bookedByUserId || '');
    await setDoc(doc(db, 'ptmSlots', slot.id), cleanFirestoreData(released));
    return released;
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('not booked') || raw.includes('only cancel')) {
      throw error;
    }
    if (raw.includes('permission-denied') || raw.includes('insufficient permissions')) {
      throw new Error('Your account is not allowed to change this booking. Please contact the desk.');
    }
    handleFirestoreError(error, OperationType.WRITE, `ptmSlots/${slot.id}`);
  }
}

// ---------------------------------------------------------------------------
// CHAT CHANNELS & MESSAGES (VIDYACHAT) — real-time cloud sync
//
// Chat previously lived ONLY in localStorage, which is per-browser: a message a
// student sent could never reach a teacher's device. Firestore is now the single
// source of truth. `fallback` exists purely so the DEV demo personas still have
// something to render when the cloud collection is empty.
// ---------------------------------------------------------------------------

/** Chat is dev-only-mock: never leak mock channels/messages into production. */
function chatFallback<T>(items: T[]): T[] {
  return import.meta.env.DEV ? items : [];
}

/**
 * VidyaChat channels. Firestore rules only let a member read a channel whose
 * `allowedRoles` names their role — and a public channel stores every role in
 * that list — so ONE `array-contains <role>` query is both correct and
 * provable. Rules are not filters: an org-wide query would be denied the moment
 * it touched a restricted channel.
 */
export function subscribeToChatChannels(
  onData: (channels: ChatChannel[]) => void,
  orgId?: string,
  fallback: ChatChannel[] = [],
  role?: UserRole
) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(chatFallback(fallback));
      return () => {};
    }
    const base = () =>
      orgId
        ? query(collection(db, 'chatChannels'), where('orgId', '==', orgId), limit(100))
        : query(collection(db, 'chatChannels'), limit(100));

    // The platform owner is exempt from allowedRoles; a single unconstrained
    // listener is both correct and cheaper for that account.
    if (!role || role === 'PLATFORM_OWNER') {
      return onSnapshot(
        base(),
        (snapshot) => {
          if (!snapshot.empty) {
            onData(snapshot.docs.map(d => d.data() as ChatChannel));
          } else {
            onData(chatFallback(fallback));
          }
        },
        (error) => {
          logListenerFallback('Real-time chat channels', error);
          onData(chatFallback(fallback));
        }
      );
    }

    const target = query(base(), where('allowedRoles', 'array-contains', role));
    return onSnapshot(
      target,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(snapshot.docs.map(d => d.data() as ChatChannel));
        } else {
          onData(chatFallback(fallback));
        }
      },
      (error) => {
        logListenerFallback('Real-time chat channels', error);
        onData(chatFallback(fallback));
      }
    );
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start chat channel listener:', e);
    onData(chatFallback(fallback));
    return () => {};
  }
}

/**
 * Messages for ONE channel. The `chatMessages` read rule reads the parent
 * channel's visibility, so the query must pin `channelId` — an org-wide query
 * would be denied the moment it hit a channel the caller cannot see.
 */
export function subscribeToChatMessages(
  onData: (messages: ChatMessage[]) => void,
  channelId: string,
  orgId?: string,
  fallback: ChatMessage[] = []
) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(chatFallback(fallback));
      return () => {};
    }
    if (!channelId) {
      onData([]);
      return () => {};
    }
    // Newest-first off the wire (requires the chatMessages composite index),
    // reversed below so the UI receives chronological order.
    const targetRef = orgId
      ? query(
          collection(db, 'chatMessages'),
          where('orgId', '==', orgId),
          where('channelId', '==', channelId),
          orderBy('createdAtMs', 'desc'),
          limit(200)
        )
      : query(
          collection(db, 'chatMessages'),
          where('channelId', '==', channelId),
          orderBy('createdAtMs', 'desc'),
          limit(200)
        );
    return onSnapshot(
      targetRef,
      (snapshot) => {
        if (!snapshot.empty) {
          onData(snapshot.docs.map(d => d.data() as ChatMessage).reverse());
        } else {
          onData(chatFallback(fallback));
        }
      },
      (error) => {
        logListenerFallback('Real-time chat messages', error);
        onData(chatFallback(fallback));
      }
    );
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start chat message listener:', e);
    onData(chatFallback(fallback));
    return () => {};
  }
}

export async function persistChatMessageToFirestore(message: ChatMessage): Promise<void> {
  try {
    await setDoc(
      doc(db, 'chatMessages', message.id),
      cleanFirestoreData(message)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chatMessages/${message.id}`);
  }
}

export async function persistChatChannelToFirestore(channel: ChatChannel): Promise<void> {
  try {
    await setDoc(
      doc(db, 'chatChannels', channel.id),
      cleanFirestoreData(channel),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chatChannels/${channel.id}`);
  }
}

export async function deleteChatChannelFromFirestore(channelId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'chatChannels', channelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `chatChannels/${channelId}`);
  }
}

/**
 * Toggle a reaction. Runs in a transaction so two people reacting to the same
 * message at the same time don't clobber each other's entries, and so the emoji
 * key never has to be interpolated into a field path.
 */
export async function toggleChatReactionFirestore(
  messageId: string,
  emoji: string,
  userIdentifier: string
): Promise<void> {
  try {
    const messageRef = doc(db, 'chatMessages', messageId);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(messageRef);
      if (!snap.exists()) return;
      const data = snap.data() as ChatMessage;
      const reactions: { [emoji: string]: string[] } = { ...(data.reactions || {}) };
      const users = reactions[emoji] || [];
      const next = users.includes(userIdentifier)
        ? users.filter(u => u !== userIdentifier)
        : [...users, userIdentifier];
      if (next.length > 0) {
        reactions[emoji] = next;
      } else {
        delete reactions[emoji];
      }
      tx.update(messageRef, { reactions });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `chatMessages/${messageId}`);
  }
}

export interface EmailInvite {
  email: string;
  orgId: string;
  role: 'TEACHER' | 'STUDENT';
  memberId: string;
  name: string;
  phone?: string;
  branchId?: string;
  subjects?: string[];
  createdAt: string;
}

/**
 * Registers an email invite so a Student or Faculty member onboarded with a Gmail
 * address can sign in with Google Sign-In and automatically claim their portal account.
 */
export async function persistEmailInvite(invite: EmailInvite): Promise<void> {
  const cleanEmail = invite.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) return;
  try {
    await setDoc(doc(db, 'email_invites', cleanEmail), cleanFirestoreData({
      ...invite,
      email: cleanEmail
    }));
  } catch (error) {
    console.warn(`Could not persist email invite (${cleanEmail}):`, error);
  }
}

export async function getEmailInvite(email: string): Promise<EmailInvite | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) return null;
  try {
    const snap = await getDoc(doc(db, 'email_invites', cleanEmail));
    if (!snap.exists()) return null;
    return snap.data() as EmailInvite;
  } catch (error) {
    console.warn(`Could not read email invite (${cleanEmail}):`, error);
    return null;
  }
}

export async function deleteEmailInvite(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;
  try {
    await deleteDoc(doc(db, 'email_invites', cleanEmail));
  } catch (error) {
    console.warn(`Could not delete email invite (${cleanEmail}):`, error);
  }
}

// ---------------------------------------------------------------------------
// TEST STUDIO: Question Bank, Test Papers & Online Attempts
// ---------------------------------------------------------------------------

export function subscribeToQuestions(onData: (items: QuestionItem[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(readLocalDemoRecords<QuestionItem>('vidyaos_questions', orgId));
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'questions'), where('orgId', '==', orgId), limit(300))
      : query(collection(db, 'questions'), limit(300));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        onData(snapshot.docs.map(d => d.data() as QuestionItem));
      },
      (error) => {
        logListenerFallback('Real-time questions', error);
        onData([]);
      }
    );
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start questions listener:', e);
    onData([]);
    return () => {};
  }
}

export async function persistQuestionToFirestore(item: QuestionItem): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try {
    await setDoc(doc(db, 'questions', item.id), cleanFirestoreData(item));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `questions/${item.id}`);
  }
}

export async function deleteQuestionFromFirestore(questionId: string): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try {
    await deleteDoc(doc(db, 'questions', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `questions/${questionId}`);
  }
}

export function subscribeToTestPapers(onData: (papers: TestPaper[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(readLocalDemoRecords<TestPaper>('vidyaos_test_papers', orgId));
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'testPapers'), where('orgId', '==', orgId), limit(150))
      : query(collection(db, 'testPapers'), limit(150));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        onData(snapshot.docs.map(d => d.data() as TestPaper));
      },
      (error) => {
        logListenerFallback('Real-time testPapers', error);
        onData([]);
      }
    );
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start testPapers listener:', e);
    onData([]);
    return () => {};
  }
}

export async function persistTestPaperToFirestore(paper: TestPaper): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try {
    await setDoc(doc(db, 'testPapers', paper.id), cleanFirestoreData(paper));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `testPapers/${paper.id}`);
  }
}

export async function deleteTestPaperFromFirestore(paperId: string): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try {
    await deleteDoc(doc(db, 'testPapers', paperId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `testPapers/${paperId}`);
  }
}

export function subscribeToTestAttempts(
  onData: (attempts: TestAttempt[]) => void,
  orgId?: string,
  studentIds?: string[]
) {
  if (studentIds !== undefined) {
    return subscribeToStudentScopedCollection(
      'testAttempts',
      orgId || '',
      studentIds,
      [],
      onData
    );
  }

  try {
    if (shouldUseMockFallbackOnly()) {
      onData([]);
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'testAttempts'), where('orgId', '==', orgId), limit(300))
      : query(collection(db, 'testAttempts'), limit(300));
    return onSnapshot(
      targetRef,
      (snapshot) => {
        onData(snapshot.docs.map(d => d.data() as TestAttempt));
      },
      (error) => {
        logListenerFallback('Real-time testAttempts', error);
        onData([]);
      }
    );
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start testAttempts listener:', e);
    onData([]);
    return () => {};
  }
}

export async function persistTestAttemptToFirestore(attempt: TestAttempt): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try {
    await setDoc(doc(db, 'testAttempts', attempt.id), cleanFirestoreData(attempt));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `testAttempts/${attempt.id}`);
  }
}


export function subscribeToExamFolders(onData: (items: ExamFolder[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(readLocalDemoRecords<ExamFolder>('vidyaos_exam_folders', orgId));
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'examFolders'), where('orgId', '==', orgId), limit(300))
      : query(collection(db, 'examFolders'), limit(300));
    return onSnapshot(targetRef, (snapshot) => {
      onData(snapshot.docs.map(d => d.data() as ExamFolder));
    }, (error) => { logListenerFallback('Real-time examFolders', error); onData([]); });
  } catch (e) { if (import.meta.env.DEV) console.error('Could not start examFolders listener:', e); onData([]); return () => {}; }
}

export async function persistExamFolderToFirestore(item: ExamFolder): Promise<void> {
  if (shouldUseMockFallbackOnly()) {
    updateLocalDemoRecord('vidyaos_exam_folders', item);
    return;
  }
  try { await setDoc(doc(db, 'examFolders', item.id), cleanFirestoreData(item)); }
  catch (error) { handleFirestoreError(error, OperationType.WRITE, `examFolders/${item.id}`); }
}

export async function deleteExamFolderFromFirestore(folderId: string): Promise<void> {
  if (shouldUseMockFallbackOnly()) {
    removeLocalDemoRecord('vidyaos_exam_folders', folderId);
    return;
  }
  try { await deleteDoc(doc(db, 'examFolders', folderId)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `examFolders/${folderId}`); }
}

export function subscribeToExamDocuments(onData: (items: ExamDocument[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(readLocalDemoRecords<ExamDocument>('vidyaos_exam_documents', orgId));
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'examDocuments'), where('orgId', '==', orgId), limit(500))
      : query(collection(db, 'examDocuments'), limit(500));
    return onSnapshot(targetRef, (snapshot) => {
      onData(snapshot.docs.map(d => d.data() as ExamDocument));
    }, (error) => { logListenerFallback('Real-time examDocuments', error); onData([]); });
  } catch (e) { if (import.meta.env.DEV) console.error('Could not start examDocuments listener:', e); onData([]); return () => {}; }
}

export async function persistExamDocumentToFirestore(item: ExamDocument): Promise<void> {
  try { await setDoc(doc(db, 'examDocuments', item.id), cleanFirestoreData(item)); }
  catch (error) { handleFirestoreError(error, OperationType.WRITE, `examDocuments/${item.id}`); }
}

export async function deleteExamDocumentFromFirestore(docId: string): Promise<void> {
  try { await deleteDoc(doc(db, 'examDocuments', docId)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `examDocuments/${docId}`); }
}


export function subscribeToDocumentChunks(onData: (items: DocumentChunk[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) { onData([]); return () => {}; }
    const targetRef = orgId
      ? query(collection(db, 'documentChunks'), where('orgId', '==', orgId), limit(1000))
      : query(collection(db, 'documentChunks'), limit(1000));
    return onSnapshot(targetRef, (snapshot) => {
      onData(snapshot.docs.map(d => d.data() as DocumentChunk));
    }, (error) => { logListenerFallback('Real-time documentChunks', error); onData([]); });
  } catch (e) { if (import.meta.env.DEV) console.error('Could not start documentChunks listener:', e); onData([]); return () => {}; }
}

export async function persistDocumentChunkToFirestore(item: DocumentChunk): Promise<void> {
  try { await setDoc(doc(db, 'documentChunks', item.id), cleanFirestoreData(item)); }
  catch (error) { handleFirestoreError(error, OperationType.WRITE, `documentChunks/${item.id}`); }
}

export async function deleteDocumentChunkFromFirestore(chunkId: string): Promise<void> {
  try { await deleteDoc(doc(db, 'documentChunks', chunkId)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `documentChunks/${chunkId}`); }
}


export async function fetchDocumentChunksByOrg(orgId: string): Promise<DocumentChunk[]> {
  try {
    const q = query(collection(db, 'documentChunks'), where('orgId', '==', orgId), limit(1000));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as DocumentChunk);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'documentChunks');
    return [];
  }
}


export function subscribeToTestSeries(onData: (items: TestSeries[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) {
      onData(readLocalDemoRecords<TestSeries>('vidyaos_test_series', orgId));
      return () => {};
    }
    const targetRef = orgId
      ? query(collection(db, 'testSeries'), where('orgId', '==', orgId), limit(300))
      : query(collection(db, 'testSeries'), limit(300));
    return onSnapshot(targetRef, (snapshot) => { onData(snapshot.docs.map(d => d.data() as TestSeries)); },
      (error) => { logListenerFallback('Real-time testSeries', error); onData([]); });
  } catch (e) { if (import.meta.env.DEV) console.error('Could not start testSeries listener:', e); onData([]); return () => {}; }
}
export async function persistTestSeriesToFirestore(item: TestSeries): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try { await setDoc(doc(db, 'testSeries', item.id), cleanFirestoreData(item)); }
  catch (error) { handleFirestoreError(error, OperationType.WRITE, `testSeries/${item.id}`); }
}
export async function deleteTestSeriesFromFirestore(id: string): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try { await deleteDoc(doc(db, 'testSeries', id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `testSeries/${id}`); }
}


export async function persistExamEventToFirestore(event: any): Promise<boolean> {
  if (shouldUseMockFallbackOnly()) return false;
  try { await setDoc(doc(db, 'examEvents', event.id), event); return true; }
  catch (error) { handleFirestoreError(error, OperationType.WRITE, `examEvents/${event.id}`); return false; }
}

export async function persistExamSessionToFirestore(item: ExamSession): Promise<void> {
  if (shouldUseMockFallbackOnly()) return;
  try { await setDoc(doc(db, 'examSessions', item.id), cleanFirestoreData(item), { merge: true }); }
  catch (error) { handleFirestoreError(error, OperationType.WRITE, `examSessions/${item.id}`); }
}

export async function fetchExamSessionById(sessionId: string): Promise<ExamSession | null> {
  try {
    const snap = await getDoc(doc(db, 'examSessions', sessionId));
    return snap.exists() ? (snap.data() as ExamSession) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `examSessions/${sessionId}`);
    return null;
  }
}

export function subscribeToExamSessions(onData: (items: ExamSession[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) { onData([]); return () => {}; }
    const targetRef = orgId
      ? query(collection(db, 'examSessions'), where('orgId', '==', orgId), limit(300))
      : query(collection(db, 'examSessions'), limit(300));
    return onSnapshot(targetRef, (snapshot) => {
      onData(snapshot.docs.map(d => d.data() as ExamSession));
    }, (error) => { logListenerFallback('Real-time examSessions', error); onData([]); });
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start examSessions listener:', e);
    onData([]);
    return () => {};
  }
}


export async function deleteDocumentChunksByDocumentId(documentId: string, orgId: string): Promise<void> {
  try {
    const q = query(collection(db, 'documentChunks'), where('orgId', '==', orgId), where('documentId', '==', documentId), limit(200));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `documentChunks/documentId=${documentId}`);
  }
}


export function subscribeToExamUsageCounters(onData: (items: any[]) => void, orgId?: string) {
  try {
    if (shouldUseMockFallbackOnly()) { onData([]); return () => {}; }
    const targetRef = orgId
      ? query(collection(db, 'usageCounters'), where('orgId', '==', orgId), limit(24))
      : query(collection(db, 'usageCounters'), limit(24));
    return onSnapshot(targetRef, (snapshot) => {
      onData(snapshot.docs.map(d => d.data()));
    }, (error) => { logListenerFallback('Real-time usageCounters', error); onData([]); });
  } catch (e) {
    if (import.meta.env.DEV) console.error('Could not start usageCounters listener:', e);
    onData([]);
    return () => {};
  }
}

export async function persistPublicCenterProfile(profile: PublicCenterProfile): Promise<void> {
  try {
    const clean = cleanFirestoreData(profile);
    await setDoc(doc(db, 'publicCenters', profile.slug), clean, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicCenters/${profile.slug}`);
  }
}

export async function fetchPublicCenterBySlug(slug: string): Promise<PublicCenterProfile | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  try {
    const snap = await getDoc(doc(db, 'publicCenters', cleanSlug));
    if (snap.exists()) {
      return snap.data() as PublicCenterProfile;
    }
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn(`Could not fetch publicCenters/${cleanSlug}:`, error);
    }
  }
  if (import.meta.env.DEV) {
    const mockOrg = MOCK_ORGANIZATIONS.find(o => o.slug.toLowerCase() === cleanSlug);
    if (mockOrg) {
      const orgTeachers = MOCK_TEACHERS.filter(t => t.orgId === mockOrg.id);
      const orgBatches = MOCK_BATCHES.filter(b => b.orgId === mockOrg.id && b.status === 'active');
      return {
        slug: mockOrg.slug,
        orgId: mockOrg.id,
        name: mockOrg.name,
        tagline: mockOrg.tagline,
        logoText: mockOrg.logoText,
        logoUrl: mockOrg.logoUrl,
        city: mockOrg.city,
        state: mockOrg.state,
        phone: mockOrg.phone,
        batches: orgBatches.map(b => {
          const tIds = Array.from(new Set([b.teacherId, ...(b.teacherIds || [])].filter(Boolean)));
          const teacherNames = tIds
            .map(id => orgTeachers.find(t => t.id === id)?.name)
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
        teachers: orgTeachers.map(t => ({
          id: t.id,
          name: t.name,
          qualification: t.qualification,
          subjects: t.subjects
        })),
        updatedAt: new Date().toISOString()
      };
    }
  }
  return null;
}
