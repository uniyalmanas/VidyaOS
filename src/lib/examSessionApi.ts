import { auth } from './firebase';
import { ExamSession, TestAttempt } from '../types';

async function authHeaders() {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('You are not signed in. Please sign in again.');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseJson(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error((data as any)?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as any;
}

export async function startExamSession(params: { paperId: string; orgId: string; studentId: string }) {
  const res = await fetch('/api/exams/start', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res) as Promise<{ session: ExamSession; resumed: boolean }>;
}

export async function saveExamSession(params: {
  sessionId: string;
  answers: Record<string, string>;
  markedForReview: string[];
}) {
  const res = await fetch('/api/exams/save', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res) as Promise<{ ok: true; savedAt: string; expiresAt: string }>;
}

export async function submitExamSession(params: {
  sessionId: string;
  answers: Record<string, string>;
  markedForReview: string[];
}) {
  const res = await fetch('/api/exams/submit', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res) as Promise<{ ok: true; attempt: TestAttempt; session: ExamSession; alreadySubmitted?: boolean }>;
}


export async function extendExamSession(params: { sessionId: string; extraMinutes: number }) {
  const res = await fetch('/api/exams/extend', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res) as Promise<{ ok: true; session: ExamSession }>;
}


export async function reviewExamSession(params: { sessionId: string }) {
  const res = await fetch('/api/exams/review', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res) as Promise<{ ok: true; session: ExamSession; attempt: any; questions: any[] }>;
}


export async function bumpExamUsage(params: { orgId: string; metric: 'papersCreated'|'exports'|'aiQuestionsGenerated'|'docScans'|'onlineAttempts'; amount?: number }) {
  const res = await fetch('/api/usage/check-bump', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res) as Promise<{ ok: true; metric: string; current: number; limit: number; yearMonth: string }>;
}
