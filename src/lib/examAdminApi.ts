import { auth } from './firebase';
import { QuestionItem, TestAttempt, TestPaper } from '../types';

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

export async function saveExamPaperRemote(paper: TestPaper): Promise<{ ok: true; paper: TestPaper; warnings: string[] }> {
  const res = await fetch('/api/exams/papers/save', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ paper }),
  });
  return parseJson(res);
}

export async function publishExamPaperRemote(params: {
  paperId: string;
  publish: boolean;
}): Promise<{ ok: true; paper: TestPaper; warnings: string[] }> {
  const res = await fetch('/api/exams/papers/publish', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res);
}

export async function exportExamAnswerKeyRemote(params: {
  paperId: string;
}): Promise<{ ok: true; paper: TestPaper; questions: QuestionItem[]; generatedAt: string }> {
  const res = await fetch('/api/exams/papers/answer-key', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res);
}

export async function finalizeExamAttemptRemote(params: {
  attemptId: string;
  finalScore: number;
  teacherRemarks?: string;
}): Promise<{ ok: true; attempt: TestAttempt }> {
  const res = await fetch('/api/exams/attempts/finalize', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(params),
  });
  return parseJson(res);
}
