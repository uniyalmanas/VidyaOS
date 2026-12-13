/**
 * Server API harness — exercises the security-critical Express routes with a
 * stubbed outbound `fetch` (Firebase token lookup + Firestore REST). Covers
 * authentication, org/role authorization, fail-closed quota checks, quota
 * limits and learner answer-key sanitization without touching a real project.
 *
 * Run with `npm run test:api` (also part of `npm test`).
 */

import type { Server } from 'node:http';
import { createApp } from './server';

const realFetch = globalThis.fetch;

const PROJECT_ID = 'test-project';
const ORG = 'org-a';
const OTHER_ORG = 'org-b';
const FIRESTORE_DOCS = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/`;

let passed = 0;
let failed = 0;

function check(name: string, ok: boolean, detail = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✓ PASS: ${name}`);
  } else {
    failed++;
    console.log(`  ✗ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// ---------------------------------------------------------------------------
// Firestore value encoding (mirrors server.ts)
// ---------------------------------------------------------------------------
function toFsValue(value: any): any {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toFsValue) } };
  if (typeof value === 'object') {
    const fields: Record<string, any> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) fields[key] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

function fromFsValue(value: any): any {
  if (!value || typeof value !== 'object') return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return value.booleanValue;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(fromFsValue);
  if ('mapValue' in value) {
    const out: Record<string, any> = {};
    for (const [key, val] of Object.entries(value.mapValue.fields || {})) out[key] = fromFsValue(val);
    return out;
  }
  return undefined;
}

function toFields(data: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [key, val] of Object.entries(data)) {
    if (val !== undefined) fields[key] = toFsValue(val);
  }
  return fields;
}

function fromFields(fields: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(fields || {})) out[key] = fromFsValue(val);
  return out;
}

// ---------------------------------------------------------------------------
// In-memory Firestore + token table
// ---------------------------------------------------------------------------
const docs = new Map<string, Record<string, any>>();
const failing = new Set<string>();
const tokens = new Map<string, string>([
  ['tok-admin', 'uid-admin'],
  ['tok-teacher', 'uid-teacher'],
  ['tok-student', 'uid-student'],
  ['tok-other-admin', 'uid-other-admin'],
]);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function seed(path: string, data: Record<string, any>): void {
  docs.set(path, data);
}

function monthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function seedBaseUsers(): void {
  seed('users/uid-admin', { id: 'uid-admin', orgId: ORG, role: 'CENTER_ADMIN' });
  seed('users/uid-teacher', { id: 'uid-teacher', orgId: ORG, role: 'TEACHER' });
  seed('users/uid-student', { id: 'uid-student', orgId: ORG, role: 'STUDENT' });
  seed('users/uid-other-admin', { id: 'uid-other-admin', orgId: OTHER_ORG, role: 'CENTER_ADMIN' });
}

function resetWorld(): void {
  docs.clear();
  failing.clear();
  seedBaseUsers();
}

/**
 * Wraps the real fetch. Local loopback calls (this harness hitting the app) pass
 * through; everything else is a mocked Google endpoint.
 */
const mockedFetch = async (input: any, init?: any): Promise<Response> => {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(rawUrl);
  const method = String(
    init?.method || (typeof input === 'object' && input && 'method' in input ? input.method : 'GET')
  ).toUpperCase();

  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
    return realFetch(input, init);
  }

  if (url.hostname === 'identitytoolkit.googleapis.com') {
    let idToken = '';
    try {
      idToken = JSON.parse(String(init?.body || '{}')).idToken || '';
    } catch {
      idToken = '';
    }
    const uid = tokens.get(idToken);
    if (!uid) return json({ error: { message: 'INVALID_ID_TOKEN' } }, 400);
    return json({ users: [{ localId: uid }] });
  }

  // Service-account metadata is unavailable locally, forcing the caller-token
  // fallback inside fsGetTrusted (the same path used in local development).
  if (url.hostname === 'metadata.google.internal') {
    return new Response('metadata unavailable', { status: 500 });
  }

  if (url.hostname === 'firestore.googleapis.com') {
    const docPath = decodeURIComponent(url.pathname.split('/documents/')[1] || '');

    if (url.pathname.endsWith(':runQuery')) return json([]);
    if (!docPath) return json({ error: 'Missing document path' }, 400);

    if (method === 'GET') {
      if (failing.has(docPath)) return new Response('firestore unavailable', { status: 500 });
      const data = docs.get(docPath);
      if (!data) return new Response('', { status: 404 });
      return json({ name: `projects/${PROJECT_ID}${FIRESTORE_DOCS}${docPath}`, fields: toFields(data) });
    }

    if (method === 'PATCH') {
      if (failing.has(docPath)) return new Response('firestore unavailable', { status: 500 });
      let incoming: Record<string, any> = {};
      try {
        const body = JSON.parse(String(init?.body || '{}'));
        incoming = fromFields(body.fields || {});
      } catch {
        incoming = {};
      }
      const merged = { ...(docs.get(docPath) || {}), ...incoming };
      docs.set(docPath, merged);
      return json({ name: `projects/${PROJECT_ID}${FIRESTORE_DOCS}${docPath}`, fields: toFields(merged) });
    }

    return new Response('unsupported method', { status: 405 });
  }

  throw new Error(`Unexpected outbound request: ${method} ${rawUrl}`);
};

// ---------------------------------------------------------------------------
// Test harness
// ---------------------------------------------------------------------------
let baseUrl = '';
let server: Server | null = null;

async function api(
  path: string,
  opts: { token?: string; body?: unknown; method?: string } = {}
): Promise<{ status: number; body: any }> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  const response = await realFetch(`${baseUrl}${path}`, {
    method: opts.method || 'POST',
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  let body: any = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

function seedStarterOrg(): void {
  seed(`organizations/${ORG}`, { id: ORG, planId: 'starter', subscriptionStatus: 'active' });
}

function seedUsage(overrides: Record<string, number> = {}): string {
  const id = `${ORG}_${monthKey()}`;
  seed(`usageCounters/${id}`, {
    id,
    orgId: ORG,
    yearMonth: monthKey(),
    aiQuestionsGenerated: 0,
    docScans: 0,
    papersCreated: 0,
    onlineAttempts: 0,
    exports: 0,
    ...overrides,
  });
  return id;
}

function seedPaper(overrides: Record<string, any> = {}): void {
  seed('testPapers/paper-a', {
    id: 'paper-a',
    orgId: ORG,
    title: 'Unit Test',
    subject: 'Mathematics',
    status: 'published',
    mode: 'online',
    durationMinutes: 60,
    totalMarks: 4,
    questionIds: ['q1'],
    showSolutionsAfterSubmit: false,
    ...overrides,
  });
}

function seedQuestion(overrides: Record<string, any> = {}): void {
  seed('questions/q1', {
    id: 'q1',
    orgId: ORG,
    subject: 'Mathematics',
    chapter: 'Algebra',
    topic: 'Linear equations',
    difficulty: 'easy',
    type: 'mcq',
    prompt: 'What is 2 + 2?',
    options: ['3', '4'],
    correctAnswer: '4',
    solution: 'Two plus two is four.',
    marks: 4,
    negativeMarks: 1,
    ...overrides,
  });
}

async function main(): Promise<void> {
  // Keep the test hermetic even when a local .env sets a real project key.
  process.env.VITE_FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.VITE_FIREBASE_API_KEY = 'test-api-key';
  delete process.env.GOOGLE_OAUTH_ACCESS_TOKEN;

  globalThis.fetch = mockedFetch as typeof fetch;

  const app = await createApp({ withFrontend: false });
  const httpServer = app.listen(0, '127.0.0.1');
  server = httpServer;
  await new Promise<void>((resolve, reject) => {
    httpServer.once('listening', () => resolve());
    httpServer.once('error', reject);
  });
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  baseUrl = `http://127.0.0.1:${port}`;

  console.log('\n========================================');
  console.log('VidyaOS API authorization & quota tests');
  console.log('========================================');

  // --- 1. Authentication -----------------------------------------------------
  console.log('\nSuite 1: Authentication is required on every guarded route');
  resetWorld();
  const noTokenAi = await api('/api/ai/generate-questions', { body: { orgId: ORG } });
  check('AI question generation rejects an anonymous caller', noTokenAi.status === 401, `got ${noTokenAi.status}`);

  const noTokenDoc = await api('/api/doc/parse', { body: { orgId: ORG } });
  check('document parsing rejects an anonymous caller', noTokenDoc.status === 401, `got ${noTokenDoc.status}`);

  const noTokenUsage = await api('/api/usage/check-bump', {
    body: { orgId: ORG, metric: 'papersCreated', amount: 1 },
  });
  check('usage bump rejects an anonymous caller', noTokenUsage.status === 401, `got ${noTokenUsage.status}`);

  const noTokenReview = await api('/api/exams/review', { body: { sessionId: 'ses-1' } });
  check('exam review rejects an anonymous caller', noTokenReview.status === 401, `got ${noTokenReview.status}`);

  const badToken = await api('/api/usage/check-bump', {
    token: 'tok-bogus',
    body: { orgId: ORG, metric: 'papersCreated', amount: 1 },
  });
  check('an unknown ID token is rejected', badToken.status === 401, `got ${badToken.status}`);

  // --- 2. Org + role authorization ------------------------------------------
  console.log('\nSuite 2: Callers must be staff in the requested org');
  resetWorld();
  seedStarterOrg();
  const studentBump = await api('/api/usage/check-bump', {
    token: 'tok-student',
    body: { orgId: ORG, metric: 'papersCreated', amount: 1 },
  });
  check('a learner cannot bump org usage', studentBump.status === 403, `got ${studentBump.status}`);

  const foreignBump = await api('/api/usage/check-bump', {
    token: 'tok-other-admin',
    body: { orgId: ORG, metric: 'papersCreated', amount: 1 },
  });
  check('an admin of another org cannot bump this org', foreignBump.status === 403, `got ${foreignBump.status}`);

  const studentAi = await api('/api/ai/generate-questions', {
    token: 'tok-student',
    body: { orgId: ORG, subject: 'Maths', topic: 'Algebra' },
  });
  check('a learner cannot spend AI question credits', studentAi.status === 403, `got ${studentAi.status}`);

  const foreignAi = await api('/api/ai/generate-questions', {
    token: 'tok-other-admin',
    body: { orgId: ORG, subject: 'Maths', topic: 'Algebra' },
  });
  check('a foreign admin cannot spend this org\'s AI credits', foreignAi.status === 403, `got ${foreignAi.status}`);

  const invalidMetric = await api('/api/usage/check-bump', {
    token: 'tok-admin',
    body: { orgId: ORG, metric: 'notARealMetric', amount: 1 },
  });
  check('an unknown usage metric is rejected', invalidMetric.status === 400, `got ${invalidMetric.status}`);

  // --- 3. Quota lookups fail CLOSED -----------------------------------------
  console.log('\nSuite 3: Quota lookups fail closed when Firestore is unavailable');
  resetWorld();
  seedStarterOrg();
  failing.add(`organizations/${ORG}`);
  const aiDown = await api('/api/ai/generate-questions', {
    token: 'tok-admin',
    body: { orgId: ORG, subject: 'Maths', topic: 'Algebra' },
  });
  check('AI generation returns 503 when the plan cannot be read', aiDown.status === 503, `got ${aiDown.status}`);

  resetWorld();
  seedStarterOrg();
  failing.add(`usageCounters/${ORG}_${monthKey()}`);
  const docDown = await api('/api/doc/parse', {
    token: 'tok-admin',
    body: { orgId: ORG, fileUrl: 'https://firebasestorage.googleapis.com/v0/b/x/o/doc.pdf' },
  });
  check('document parsing returns 503 when usage cannot be read', docDown.status === 503, `got ${docDown.status}`);

  resetWorld();
  seedStarterOrg();
  seedPaper();
  failing.add(`organizations/${ORG}`);
  const startDown = await api('/api/exams/start', {
    token: 'tok-student',
    body: { orgId: ORG, paperId: 'paper-a' },
  });
  check('exam start returns 503 when the plan cannot be read', startDown.status === 503, `got ${startDown.status}`);

  // --- 4. Quota limits -------------------------------------------------------
  console.log('\nSuite 4: Quota limits are enforced before spending resources');
  resetWorld();
  seedStarterOrg();
  seedUsage({ aiQuestionsGenerated: 100 });
  const aiOver = await api('/api/ai/generate-questions', {
    token: 'tok-admin',
    body: { orgId: ORG, subject: 'Maths', topic: 'Algebra' },
  });
  check('AI generation stops at the monthly question quota', aiOver.status === 429, `got ${aiOver.status}`);

  resetWorld();
  seedStarterOrg();
  seedUsage({ docScans: 50 });
  const docOver = await api('/api/doc/parse', {
    token: 'tok-admin',
    body: { orgId: ORG, fileUrl: 'https://firebasestorage.googleapis.com/v0/b/x/o/doc.pdf' },
  });
  check('document parsing stops at the monthly scan quota', docOver.status === 429, `got ${docOver.status}`);

  resetWorld();
  seedStarterOrg();
  seedPaper();
  seedUsage({ onlineAttempts: 300 });
  const startOver = await api('/api/exams/start', {
    token: 'tok-student',
    body: { orgId: ORG, paperId: 'paper-a' },
  });
  check('exam start stops at the monthly attempt quota', startOver.status === 429, `got ${startOver.status}`);

  resetWorld();
  seedStarterOrg();
  seedPaper();
  seedUsage({ papersCreated: 3 });
  const bumpOk = await api('/api/usage/check-bump', {
    token: 'tok-admin',
    body: { orgId: ORG, metric: 'papersCreated', amount: 2 },
  });
  check('a staff caller can bump usage below the limit', bumpOk.status === 200, `got ${bumpOk.status}`);
  check('the bump response reports the new counter', bumpOk.body?.current === 5, JSON.stringify(bumpOk.body));
  check('the bump response reports the plan limit', bumpOk.body?.limit === 30, JSON.stringify(bumpOk.body));

  // --- 5. Learner payloads never include answer keys -------------------------
  console.log('\nSuite 5: Exam payloads are sanitized for learners');
  resetWorld();
  seedStarterOrg();
  seedPaper();
  seedQuestion();
  const startOk = await api('/api/exams/start', {
    token: 'tok-student',
    body: { orgId: ORG, paperId: 'paper-a' },
  });
  check('a learner can start a published online paper', startOk.status === 200, `got ${startOk.status}`);
  check('the started session is active', startOk.body?.session?.status === 'active', JSON.stringify(startOk.body?.session));
  check('the learner payload includes the question prompt', startOk.body?.questions?.[0]?.prompt === 'What is 2 + 2?');
  check(
    'the learner payload omits the correct answer',
    startOk.body?.questions?.[0]?.correctAnswer === undefined,
    JSON.stringify(startOk.body?.questions?.[0])
  );
  check(
    'the learner payload omits the solution',
    startOk.body?.questions?.[0]?.solution === undefined,
    JSON.stringify(startOk.body?.questions?.[0])
  );

  resetWorld();
  seedStarterOrg();
  seedPaper();
  seed('students/stu-other', { id: 'stu-other', orgId: ORG, userId: 'uid-someone-else' });
  const startForeign = await api('/api/exams/start', {
    token: 'tok-student',
    body: { orgId: ORG, paperId: 'paper-a', studentId: 'stu-other' },
  });
  check('a learner cannot start another student\'s exam', startForeign.status === 403, `got ${startForeign.status}`);

  // --- 6. Review visibility --------------------------------------------------
  console.log('\nSuite 6: Review hides solutions from learners when the paper says so');
  function seedReviewSession(): void {
    seed('examSessions/ses-review', {
      id: 'ses-review',
      orgId: ORG,
      testPaperId: 'paper-a',
      studentId: 'uid-student',
      status: 'submitted',
      answers: {},
      markedForReview: [],
      startedAt: '2026-12-14T09:00:00.000Z',
      submittedAt: '2026-12-14T09:30:00.000Z',
      expiresAt: '2026-12-14T10:00:00.000Z',
    });
    seed('testAttempts/att-paper-a-uid-student', {
      id: 'att-paper-a-uid-student',
      orgId: ORG,
      testPaperId: 'paper-a',
      studentId: 'uid-student',
      score: 4,
      status: 'graded',
    });
  }

  resetWorld();
  seedStarterOrg();
  seedPaper();
  seedQuestion();
  seedReviewSession();
  const reviewStudent = await api('/api/exams/review', {
    token: 'tok-student',
    body: { sessionId: 'ses-review' },
  });
  check('the learner can review their submitted attempt', reviewStudent.status === 200, `got ${reviewStudent.status}`);
  check(
    'review without solutions omits the correct answer',
    reviewStudent.body?.questions?.[0]?.correctAnswer === undefined,
    JSON.stringify(reviewStudent.body?.questions?.[0])
  );

  resetWorld();
  seedStarterOrg();
  seedPaper();
  seedQuestion();
  seedReviewSession();
  const reviewTeacher = await api('/api/exams/review', {
    token: 'tok-teacher',
    body: { sessionId: 'ses-review' },
  });
  check('faculty review includes the answer key', reviewTeacher.status === 200, `got ${reviewTeacher.status}`);
  check(
    'faculty see the correct answer',
    reviewTeacher.body?.questions?.[0]?.correctAnswer === '4',
    JSON.stringify(reviewTeacher.body?.questions?.[0])
  );

  resetWorld();
  seedStarterOrg();
  seedPaper();
  seedQuestion();
  seedReviewSession();
  const reviewForeign = await api('/api/exams/review', {
    token: 'tok-other-admin',
    body: { sessionId: 'ses-review' },
  });
  check('an admin from another org cannot read the attempt', reviewForeign.status === 403, `got ${reviewForeign.status}`);

  // --- 7. Server-side grading ------------------------------------------------
  console.log('\nSuite 7: Submission is graded from trusted answer keys, not client input');
  resetWorld();
  seedStarterOrg();
  seedPaper();
  seedQuestion();
  seed('examSessions/ses-submit', {
    id: 'ses-submit',
    orgId: ORG,
    testPaperId: 'paper-a',
    studentId: 'uid-student',
    status: 'active',
    answers: {},
    markedForReview: [],
    startedAt: '2026-12-14T09:00:00.000Z',
    lastSavedAt: '2026-12-14T09:05:00.000Z',
    expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  });
  const submitted = await api('/api/exams/submit', {
    token: 'tok-student',
    body: {
      sessionId: 'ses-submit',
      answers: { q1: '4' },
      // A tampered score must be ignored in favour of server grading.
      score: 999,
    },
  });
  check('the learner can submit an active session', submitted.status === 200, `got ${submitted.status}`);
  check('the attempt is auto-graded from the answer key', submitted.body?.attempt?.score === 4, JSON.stringify(submitted.body?.attempt));
  check('the attempt is marked graded', submitted.body?.attempt?.status === 'graded', JSON.stringify(submitted.body?.attempt));
  check('the session is marked submitted', submitted.body?.session?.status === 'submitted', JSON.stringify(submitted.body?.session));

  const savedAttempt = docs.get('testAttempts/att-paper-a-uid-student');
  check('the persisted attempt stores the server score', savedAttempt?.score === 4, JSON.stringify(savedAttempt));
}

try {
  await main();
} catch (error) {
  failed++;
  console.error('\nAPI harness crashed:', error);
} finally {
  if (server) {
    await new Promise<void>(resolve => server!.close(() => resolve()));
  }
  globalThis.fetch = realFetch;
  console.log('\n----------------------------------------');
  console.log(`Results: ${passed} passed, ${failed} failed.`);
  console.log('----------------------------------------\n');
  if (failed > 0) process.exit(1);
}
