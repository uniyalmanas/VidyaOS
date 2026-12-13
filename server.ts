import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

function parseJsonSafe<T = any>(raw: string, fallback: T): T {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startArr = cleaned.indexOf('[');
    const startObj = cleaned.indexOf('{');
    const start =
      startArr === -1 ? startObj : startObj === -1 ? startArr : Math.min(startArr, startObj);
    if (start > 0) {
      try {
        return JSON.parse(cleaned.slice(start)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

async function fetchFirebaseStorageFile(
  fileUrl: string,
  allowedMimeTypes: string[],
  maxBytes = 15 * 1024 * 1024
): Promise<{ mimeType: string; buffer: Buffer }> {
  const parsedUrl = new URL(fileUrl);
  if (
    parsedUrl.protocol !== 'https:' ||
    !['firebasestorage.googleapis.com', 'storage.googleapis.com'].includes(parsedUrl.hostname)
  ) {
    throw Object.assign(new Error('Files must be stored in Firebase Storage.'), { statusCode: 400 });
  }
  const fileResponse = await fetch(parsedUrl, {
    redirect: 'error',
    signal: AbortSignal.timeout(25_000),
  });
  if (!fileResponse.ok) {
    throw Object.assign(new Error('Could not retrieve the file from Firebase Storage.'), { statusCode: 502 });
  }
  const mimeType = (fileResponse.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!allowedMimeTypes.includes(mimeType)) {
    throw Object.assign(new Error(`Unsupported file type (${mimeType || 'unknown'}).`), { statusCode: 415 });
  }
  const contentLength = Number(fileResponse.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    throw Object.assign(new Error('File must be 15 MB or smaller.'), { statusCode: 413 });
  }
  const reader = fileResponse.body?.getReader();
  if (!reader) {
    throw Object.assign(new Error('Could not read the file stream.'), { statusCode: 502 });
  }
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw Object.assign(new Error('File must be 15 MB or smaller.'), { statusCode: 413 });
    }
    chunks.push(value);
  }
  return { mimeType, buffer: Buffer.concat(chunks) };
}

async function generateAiText(options: {
  prompt: string;
  jsonMode?: boolean;
  inlineData?: { mimeType: string; data: string };
}): Promise<{ text: string; provider: 'gemini' | 'groq' }> {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  if (!geminiKey && !groqKey) {
    throw Object.assign(new Error('AI service is not configured (missing GEMINI_API_KEY / GROQ_API_KEY).'), {
      statusCode: 503,
    });
  }

  let geminiError: any = null;
  if (geminiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const contents = options.inlineData
        ? [{ role: 'user', parts: [{ text: options.prompt }, { inlineData: options.inlineData }] }]
        : options.prompt;
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: options.jsonMode ? { responseMimeType: 'application/json' } : undefined,
      });
      if (response.text && response.text.trim()) {
        return { text: response.text, provider: 'gemini' };
      }
      geminiError = new Error('Gemini returned an empty response.');
    } catch (err: any) {
      geminiError = err;
      console.warn('Gemini generation failed, checking Groq fallback:', err?.message || err);
    }
  }

  if (groqKey && !options.inlineData) {
    const groqResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          ...(options.jsonMode
            ? [{ role: 'system', content: 'Return ONLY valid JSON with no markdown fences or extra commentary.' }]
            : []),
          { role: 'user', content: options.prompt },
        ],
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const groqJson = (await groqResp.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    if (!groqResp.ok) {
      throw new Error(groqJson?.error?.message || `Groq API failed (${groqResp.status}).`);
    }
    const text = groqJson?.choices?.[0]?.message?.content || '';
    if (text.trim()) {
      return { text, provider: 'groq' };
    }
  }

  throw geminiError || new Error('AI generation failed.');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const searchRateLimits = new Map<string, { count: number; windowStartedAt: number }>();
const SEARCH_RATE_LIMIT = 20;
const SEARCH_RATE_WINDOW_MS = 60_000;

function allowSearchRequest(key: string): boolean {
  const now = Date.now();
  const current = searchRateLimits.get(key);
  if (!current || now - current.windowStartedAt >= SEARCH_RATE_WINDOW_MS) {
    searchRateLimits.set(key, { count: 1, windowStartedAt: now });
    return true;
  }
  if (current.count >= SEARCH_RATE_LIMIT) return false;
  current.count += 1;
  return true;
}

async function verifyFirebaseIdToken(idToken: string): Promise<string | null> {
  const apiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY;
  if (!apiKey) throw new Error('Firebase API key is not configured for server-side token verification.');

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(5000)
    }
  );
  if (!response.ok) return null;
  const result = await response.json() as { users?: Array<{ localId?: string }> };
  return result.users?.[0]?.localId || null;
}

/**
 * Service-account access token for Firestore reads that must bypass the
 * caller-scoped rules (grading an online test needs the answer key, which
 * students must never be able to read directly).
 *
 * On Cloud Run the default service account token comes from the metadata
 * server. For local/staging runs an explicit `GOOGLE_OAUTH_ACCESS_TOKEN`
 * (e.g. `gcloud auth application-default print-access-token`) can be supplied.
 * When neither is available callers fall back to the signed-in user's token, so
 * staff flows keep working without admin credentials.
 */
let serverAccessTokenCache: { token: string; expiresAt: number } | null = null;
async function getServerAccessToken(): Promise<string | null> {
  const staticToken = (process.env.GOOGLE_OAUTH_ACCESS_TOKEN || '').trim();
  if (staticToken) return staticToken;
  if (serverAccessTokenCache && Date.now() < serverAccessTokenCache.expiresAt - 60_000) {
    return serverAccessTokenCache.token;
  }
  try {
    const response = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-account/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(1500) }
    );
    if (!response.ok) return null;
    const payload = await response.json() as { access_token?: string; expires_in?: number };
    if (!payload.access_token) return null;
    serverAccessTokenCache = {
      token: payload.access_token,
      expiresAt: Date.now() + (Number(payload.expires_in) || 3600) * 1000,
    };
    return payload.access_token;
  } catch {
    return null;
  }
}

/**
 * Builds the Express application without binding a port. Tests import this so
 * the auth/quota/exam routes can be exercised with a stubbed `fetch`; the
 * `startServer` wrapper below is what the process actually boots.
 */
export async function createApp(options: { withFrontend?: boolean } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Roles allowed to spend org-scoped AI/exam resources. Keep in sync with the
  // staff checks inside firestore.rules.
  const ORG_STAFF_ROLES = ['CENTER_ADMIN', 'STAFF', 'TEACHER', 'PLATFORM_OWNER'];

  /**
   * Authoritative org + staff check for AI/document/exam endpoints. Verifies
   * the Firebase ID token, then proves the caller's profile belongs to the
   * requested org and holds a staff/faculty role. Sends the error response and
   * returns null when denied, so callers can `if (!actor) return;`.
   */
  async function resolveOrgStaff(req: any, res: any, orgId: string, action: string) {
    const idToken = readBearerToken(req);
    if (!idToken) {
      res.status(401).json({ error: 'Authentication is required.' });
      return null;
    }
    const userId = await verifyFirebaseIdToken(idToken);
    if (!userId) {
      res.status(401).json({ error: 'Your session is invalid or expired. Sign in again.' });
      return null;
    }
    if (typeof orgId !== 'string' || !orgId) {
      res.status(400).json({ error: 'orgId is required.' });
      return null;
    }
    const userDoc = await fsGet(idToken, `users/${encodeURIComponent(userId)}`).catch(() => null);
    if (
      !userDoc ||
      userDoc.orgId !== orgId ||
      !ORG_STAFF_ROLES.includes(String(userDoc.role || ''))
    ) {
      res.status(403).json({ error: `Only institute staff can ${action}.` });
      return null;
    }
    return { idToken, userId, userDoc };
  }

  app.post('/api/search-grounding', async (req, res) => {
    try {
      const clientKey = req.ip || 'unknown-client';
      if (!allowSearchRequest(`ip:${clientKey}`)) {
        return res.status(429).json({ error: 'Search limit reached. Try again shortly.' });
      }

      const authorization = req.header('authorization') || '';
      const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);
      if (!tokenMatch) return res.status(401).json({ error: 'Authentication is required.' });

      const idToken = tokenMatch[1];
      const userId = await verifyFirebaseIdToken(idToken);
      if (!userId) return res.status(401).json({ error: 'Your session is invalid or expired. Sign in again.' });
      if (!allowSearchRequest(`user:${userId}`)) {
        return res.status(429).json({ error: 'Search limit reached. Try again shortly.' });
      }

      const queryText = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      if (!queryText || queryText.length > 500) {
        return res.status(400).json({ error: 'Query must contain between 1 and 500 characters.' });
      }
      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) return res.status(503).json({ error: 'Search service is not configured.' });
      const ai = new GoogleGenAI({ apiKey });

      const prompt = `You are the VidyaOS Academic & Exam Intelligence Assistant for Indian coaching institutes, JEE/NEET exam-prep centers, government-exam institutes (including Uttarakhand UKPSC/UKSSSC and other state exams), teachers, and students.
Provide accurate, up-to-date, and concise information for the following query regarding Indian educational boards (CBSE, CISCE/ICSE, State Boards), competitive exams (JEE Main/Advanced, NEET, CUET, NDA), syllabus updates, or coaching institute guidelines.
Query: "${queryText}"`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const candidate = response.candidates?.[0];
      const text = response.text || '';
      const groundingMetadata = candidate?.groundingMetadata;

      const sources = (groundingMetadata?.groundingChunks || [])
        .map((chunk: any) => ({
          title: chunk.web?.title || 'Web Reference',
          url: chunk.web?.uri || '',
        }))
        .filter((s: any) => s.url);

      const searchQueries = groundingMetadata?.webSearchQueries || [];

      res.json({
        text,
        sources,
        searchQueries,
      });
    } catch (err: any) {
      console.error('Error during search grounding:', err);
      res.status(500).json({ error: 'Search is temporarily unavailable. Please try again.' });
    }
  });

  app.post('/api/usage/check-bump', express.json({ limit: '8kb' }), async (req, res) => {
    try {
      const { orgId, metric, amount } = req.body || {};
      const allowedMetrics = ['papersCreated','exports','aiQuestionsGenerated','docScans','onlineAttempts'] as const;
      if (typeof metric !== 'string' || !allowedMetrics.includes(metric as any)) return res.status(400).json({ error: 'Invalid metric.' });
      const amt = Math.max(1, Math.min(500, Number(amount) || 1));

      const actor = await resolveOrgStaff(req, res, orgId, 'update plan usage');
      if (!actor) return;
      const { idToken } = actor;

      const quota = await getOrgQuota(idToken, orgId);
      const metricToLimit: any = {
        aiQuestionsGenerated: quota.maxAiQuestionsPerMonth,
        docScans: quota.maxDocScansPerMonth,
        papersCreated: quota.maxPapersPerMonth,
        onlineAttempts: quota.maxOnlineAttemptsPerMonth,
        exports: quota.maxExamExportsPerMonth,
      };
      const limit = metricToLimit[metric];
      const currentCounter = await getUsageCounter(idToken, orgId);
      const current = Number((currentCounter as any)[metric] || 0);
      if (quotaExceeded(limit, current + amt)) {
        return res.status(429).json({ error: `Monthly quota exceeded for ${metric}.`, limit, current });
      }
      const next = await bumpUsageCounter(idToken, orgId, metric, amt);
      return res.json({ ok: true, metric, current: Number((next as any)[metric] || 0), limit, yearMonth: (next as any).yearMonth });
    } catch (err: any) {
      console.error('Usage check-bump error:', err);
      return res.status(500).json({ error: 'Could not update usage counter.' });
    }
  });

  app.post('/api/ai/generate-questions', async (req, res) => {
    try {
      const clientKey = req.ip || 'unknown-client';
      if (!allowSearchRequest(`ip:${clientKey}`)) {
        return res.status(429).json({ error: 'Rate limit reached. Try again shortly.' });
      }

      const body = req.body || {};
      const orgId = typeof body.orgId === 'string' ? body.orgId.trim() : '';
      const actor = await resolveOrgStaff(req, res, orgId, 'generate AI questions');
      if (!actor) return;
      const { idToken, userId } = actor;
      if (!allowSearchRequest(`user:${userId}`)) {
        return res.status(429).json({ error: 'Rate limit reached. Try again shortly.' });
      }

      // Quota lookup fails CLOSED: if the plan/usage record cannot be read we
      // refuse to spend AI credits rather than silently skipping the check.
      try {
        const quota = await getOrgQuota(idToken, orgId);
        const usage = await getUsageCounter(idToken, orgId);
        const nextCount = Number(usage.aiQuestionsGenerated || 0) + Math.min(20, Math.max(1, Number(body.count) || 5));
        if (quotaExceeded(quota.maxAiQuestionsPerMonth, nextCount)) {
          return res.status(429).json({ error: 'Monthly AI question quota reached for this plan. Upgrade plan or wait for next month.' });
        }
      } catch (e) {
        console.error('Quota check failed (ai generate):', e);
        return res.status(503).json({ error: 'Could not verify your plan quota. Try again shortly.' });
      }
      const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 80) : '';
      const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 120) : '';
      const chapter = typeof body.chapter === 'string' ? body.chapter.trim().slice(0, 120) : '';
      const board = typeof body.board === 'string' ? body.board.trim().slice(0, 60) : 'CBSE';
      const classGrade = typeof body.classGrade === 'string' ? body.classGrade.trim().slice(0, 40) : 'Class 10';
      const difficulty = ['easy', 'medium', 'hard'].includes(body.difficulty) ? body.difficulty : 'medium';
      const questionType = ['mcq', 'numerical', 'short_answer', 'long_answer'].includes(body.type) ? body.type : 'mcq';
      const outputLanguage = ['English', 'Hindi', 'Bilingual'].includes(body.outputLanguage) ? body.outputLanguage : 'English';
      const count = Math.min(20, Math.max(1, Number(body.count) || 5));
      const instructions = typeof body.instructions === 'string' ? body.instructions.trim().slice(0, 3000) : '';
      const sourceContext = typeof body.sourceContext === 'string' ? body.sourceContext.trim().slice(0, 18000) : '';
      const selectedSourceRefs = Array.isArray(body.selectedSourceRefs)
        ? body.selectedSourceRefs.filter((x: any) => typeof x === 'string').slice(0, 30)
        : [];

      if (!subject || (!topic && !sourceContext)) {
        return res.status(400).json({ error: 'Subject and topic (or selected source context) are required.' });
      }

      const prompt = `Generate ${count} ${difficulty}-level ${questionType} questions for Indian coaching students.
Board/Exam: ${board}
Class/Level: ${classGrade}
Subject: ${subject}
Chapter: ${chapter || topic || 'Use selected source context'}
Topic: ${topic || 'Use selected source context'}
Output language: ${outputLanguage}. For Hindi, write Hindi in the main prompt/options/answer/solution fields only. For Bilingual, write faithful, natural English and Hindi versions in the main fields and Hindi-suffixed fields. Keep formulas, numbers, units, and option order identical across languages.
${instructions ? `Teacher instructions: ${instructions}\n` : ''}
${sourceContext ? `Use ONLY the source context below. Do not invent facts outside it unless unavoidable for basic formatting. If context is insufficient, create simpler questions from what is available and mention limitation in solution.\n\nSOURCE CONTEXT:\n${sourceContext}\n` : ''}

Return ONLY a JSON array of objects, each with:
- "prompt": string (clear question text)
- "options": array of 4 strings (only if type is "mcq", omit otherwise)
- "correctAnswer": string (exact option text for mcq, numeric string for numerical, or concise model answer)
- "solution": string (brief step-by-step explanation)
- "promptHindi": string (required only for Bilingual)
- "optionsHindi": array of strings in the same order (required for Bilingual MCQ)
- "correctAnswerHindi": string corresponding to the correct Hindi option/answer (Bilingual only)
- "solutionHindi": string (Hindi explanation for Bilingual)
- "marks": number (1 for easy mcq, 2-4 for numerical/short, 5 for long)
- "sourceRef": string (short citation like document/chunk name when source context is used, else "")`;

      const { text: rawText } = await generateAiText({
        prompt,
        jsonMode: true,
      });

      const parsed = parseJsonSafe<any[]>(rawText, []);
      const questions = Array.isArray(parsed) ? parsed : [];
      if (orgId) {
        try { await bumpUsageCounter(idToken, orgId, 'aiQuestionsGenerated', questions.length || count); } catch (e) { console.warn('Usage bump failed:', e); }
      }
      res.json({ questions });
    } catch (err: any) {
      console.error('Error generating questions:', err);
      res.status(500).json({ error: 'Question generation failed. Please try again.' });
    }
  });

  app.post('/api/exams/analyze-format', async (req, res) => {
    try {
      const body = req.body || {};
      const orgId = typeof body.orgId === 'string' ? body.orgId.trim() : '';
      const actor = await resolveOrgStaff(req, res, orgId, 'analyze paper formats');
      if (!actor) return;

      const sourceText = typeof body.sourceText === 'string' ? body.sourceText.trim().slice(0, 30000) : '';
      const sourceFileUrl = typeof body.sourceFileUrl === 'string' ? body.sourceFileUrl.trim() : '';
      if (!sourceText && !sourceFileUrl) return res.status(400).json({ error: 'Reference-paper text or PDF/image is required.' });

      let sourceImage: { mimeType: string; data: string } | undefined;
      if (sourceFileUrl) {
        const parsedUrl = new URL(sourceFileUrl);
        if (parsedUrl.protocol !== 'https:' || !['firebasestorage.googleapis.com', 'storage.googleapis.com'].includes(parsedUrl.hostname)) {
          return res.status(400).json({ error: 'Reference files must be stored in Firebase Storage.' });
        }
        const fileResponse = await fetch(parsedUrl, {
          redirect: 'error',
          signal: AbortSignal.timeout(20000),
        });
        if (!fileResponse.ok) return res.status(502).json({ error: 'Could not retrieve the reference paper.' });
        const mimeType = (fileResponse.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
          return res.status(415).json({ error: 'Visual format analysis supports PDF, JPEG, PNG, and WebP files.' });
        }
        const contentLength = Number(fileResponse.headers.get('content-length') || 0);
        if (contentLength > 15 * 1024 * 1024) return res.status(413).json({ error: 'Reference file must be 15 MB or smaller for visual analysis.' });
        const reader = fileResponse.body?.getReader();
        if (!reader) return res.status(502).json({ error: 'Could not read the reference paper.' });
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          totalBytes += value.byteLength;
          if (totalBytes > 15 * 1024 * 1024) {
            await reader.cancel();
            return res.status(413).json({ error: 'Reference file must be 15 MB or smaller for visual analysis.' });
          }
          chunks.push(value);
        }
        sourceImage = { mimeType, data: Buffer.concat(chunks).toString('base64') };
      }

      const prompt = `Analyze this extracted coaching/exam reference paper and return ONLY valid JSON.

Extract a reusable exam format profile. Do not invent values that are not supported by the text.
Use 0 where no negative marking is shown.
Infer questionCount and marks only from explicit section information or clearly visible numbering.
If an exact value is unclear, use the closest defensible value and mark it as draft.

Return this exact JSON shape:
{
  "examName": "string",
  "durationMinutes": number,
  "totalMarks": number,
  "passingMarks": number | null,
  "instructions": ["string"],
  "sections": [{
    "title": "string",
    "instructions": "string",
    "subject": "string",
    "questionCount": number,
    "questionType": "mcq" | "numerical" | "short_answer" | "long_answer" | "mixed",
    "marksPerQuestion": number,
    "negativeMarks": number,
    "easyPercent": number,
    "mediumPercent": number,
    "hardPercent": number
  }],
  "layout": {
    "pageSize": "A4",
    "language": "English" | "Hindi" | "Bilingual",
    "columns": 1 | 2,
    "includeCandidateDetails": boolean,
    "includeAnswerGrid": boolean,
    "instructionsPosition": "top" | "before_sections"
  },
  "visualStyle": {
    "headerAlignment": "left" | "center" | "right",
    "logoPlacement": "left" | "center" | "right",
    "headerText": "string",
    "footerText": "string",
    "watermarkText": "string",
    "layoutNotes": "string"
  }
}

REFERENCE PAPER TEXT (OCR / extracted text):
${sourceText || '(No extracted text provided; inspect the attached source document.)'}

When a PDF/image is attached, inspect its visible page layout as well as the text: logo placement, header/footer, columns, spacing, candidate fields, tables/answer grid, and watermark. Describe these in visualStyle/layout. Do not claim exact colors or logo details if the source cannot be read.`;

      const { text: formatRaw } = await generateAiText({
        prompt,
        jsonMode: true,
        inlineData: sourceImage,
      });

      const parsed = parseJsonSafe<any>(formatRaw, null);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sections)) {
        return res.status(502).json({ error: 'Format analysis returned an invalid profile.' });
      }

      res.json({ profile: parsed });
    } catch (err: any) {
      console.error('Format analysis error:', err);
      res.status(500).json({ error: 'Could not analyze the reference-paper format.' });
    }
  });

  app.post('/api/ai/revise-question', async (req, res) => {
    try {
      const body = req.body || {};
      const orgId = typeof body.orgId === 'string' ? body.orgId.trim() : '';
      const actor = await resolveOrgStaff(req, res, orgId, 'revise question-bank content');
      if (!actor) return;

      const feedback = typeof body.feedback === 'string' ? body.feedback.trim().slice(0, 3000) : '';
      const inputQuestion = body.question;
      if (!feedback || !inputQuestion || typeof inputQuestion !== 'object') {
        return res.status(400).json({ error: 'Question and revision instructions are required.' });
      }

      const question = {
        prompt: String(inputQuestion.prompt || '').slice(0, 10000),
        promptHindi: String(inputQuestion.promptHindi || '').slice(0, 10000),
        options: Array.isArray(inputQuestion.options) ? inputQuestion.options.map((value: unknown) => String(value).slice(0, 2000)).slice(0, 10) : [],
        optionsHindi: Array.isArray(inputQuestion.optionsHindi) ? inputQuestion.optionsHindi.map((value: unknown) => String(value).slice(0, 2000)).slice(0, 10) : [],
        correctAnswer: String(inputQuestion.correctAnswer || '').slice(0, 2000),
        correctAnswerHindi: String(inputQuestion.correctAnswerHindi || '').slice(0, 2000),
        solution: String(inputQuestion.solution || '').slice(0, 10000),
        solutionHindi: String(inputQuestion.solutionHindi || '').slice(0, 10000),
        type: ['mcq', 'numerical', 'short_answer', 'long_answer'].includes(inputQuestion.type) ? inputQuestion.type : 'mcq',
        difficulty: ['easy', 'medium', 'hard'].includes(inputQuestion.difficulty) ? inputQuestion.difficulty : 'medium',
        marks: Math.min(1000, Math.max(0, Number(inputQuestion.marks) || 0)),
        negativeMarks: Math.min(1000, Math.max(0, Number(inputQuestion.negativeMarks) || 0)),
      };
      if (!question.prompt) return res.status(400).json({ error: 'Question prompt is required.' });

      const prompt = `Revise one coaching-exam question using the editor's exact instructions.
Preserve all aspects the editor did not ask to change. Do not silently change the correct answer, marks, difficulty, question type, or meaning.
If the editor requests a bilingual change, keep both language versions semantically equivalent and keep option order aligned.
Return ONLY JSON with fields: prompt, promptHindi, options, optionsHindi, correctAnswer, correctAnswerHindi, solution, solutionHindi, type, difficulty, marks, negativeMarks.

CURRENT QUESTION:
${JSON.stringify(question)}

EDITOR INSTRUCTIONS:
${feedback}`;

      const { text: revisedRaw } = await generateAiText({
        prompt,
        jsonMode: true,
      });
      const revised = parseJsonSafe<any>(revisedRaw, null);
      if (!revised || typeof revised.prompt !== 'string' || !revised.prompt.trim()) {
        return res.status(502).json({ error: 'AI returned an invalid revised question.' });
      }

      res.json({ question: revised });
    } catch (err: any) {
      console.error('Question revision error:', err);
      res.status(500).json({ error: 'Could not revise question.' });
    }
  });

  app.post('/api/doc/parse', async (req, res) => {
    try {
      const clientKey = req.ip || 'unknown-client';
      if (!allowSearchRequest(`ip:${clientKey}`)) {
        return res.status(429).json({ error: 'Rate limit reached. Try again shortly.' });
      }

      const body = req.body || {};
      const orgId = typeof body.orgId === 'string' ? body.orgId.trim() : '';
      const actor = await resolveOrgStaff(req, res, orgId, 'scan documents');
      if (!actor) return;
      const { idToken } = actor;

      const parserBaseUrl = (process.env.DOC_PARSER_URL || '').replace(/\/+$/, '');

      // Quota lookup fails CLOSED — never run paid OCR/AI while the plan state
      // is unknown.
      try {
        const quota = await getOrgQuota(idToken, orgId);
        const usage = await getUsageCounter(idToken, orgId);
        if (quotaExceeded(quota.maxDocScansPerMonth, Number(usage.docScans || 0) + 1)) {
          return res.status(429).json({ error: 'Monthly document scan quota reached for this plan.' });
        }
      } catch (e) {
        console.error('Quota check failed (doc parse):', e);
        return res.status(503).json({ error: 'Could not verify your plan quota. Try again shortly.' });
      }
      const fileUrl = typeof body.fileUrl === 'string' ? body.fileUrl.trim() : '';
      const filename = typeof body.filename === 'string' ? body.filename.trim() : undefined;
      const preferOcr = Boolean(body.preferOcr);
      const extractQuestions = Boolean(body.extractQuestions);

      if (!fileUrl.startsWith('https://') && !fileUrl.startsWith('http://')) {
        return res.status(400).json({ error: 'A valid fileUrl is required.' });
      }

      let markdown = '';
      let engine = 'gemini-native';

      // 1. Optional external Docling/PaddleOCR microservice if configured
      if (parserBaseUrl) {
        try {
          const parseResp = await fetch(`${parserBaseUrl}/parse-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileUrl, filename, preferOcr }),
            signal: AbortSignal.timeout(55_000)
          });
          const parseData = (await parseResp.json()) as { markdown?: string; engine?: string; detail?: string };
          if (parseResp.ok && parseData.markdown?.trim()) {
            markdown = parseData.markdown.trim();
            engine = parseData.engine || 'docling';
          }
        } catch (parserErr) {
          console.warn('External DOC_PARSER_URL failed, falling back to native Gemini parser:', parserErr);
        }
      }

      // 2. Native Gemini multimodal PDF/image/text parser fallback
      if (!markdown) {
        const downloaded = await fetchFirebaseStorageFile(fileUrl, [
          'application/pdf',
          'image/jpeg',
          'image/png',
          'image/webp',
          'text/plain',
        ]);
        if (downloaded.mimeType === 'text/plain') {
          markdown = downloaded.buffer.toString('utf8').trim();
          engine = 'utf8-text';
        } else {
          const extractDocPrompt = `Extract ALL readable text, headings, formulas, tables, and questions from this document (${filename || 'uploaded file'}) into clean, structured Markdown.
Preserve original question numbering, options, and any Hindi/Devanagari or English text faithfully. Do not summarize or skip sections.`;
          const parsedDoc = await generateAiText({
            prompt: extractDocPrompt,
            inlineData: {
              mimeType: downloaded.mimeType,
              data: downloaded.buffer.toString('base64'),
            },
          });
          markdown = parsedDoc.text.trim();
          engine = 'gemini-native';
        }
      }

      let questions: any[] = [];

      if (extractQuestions && markdown.trim().length > 0) {
        const subject = typeof body.subject === 'string' ? body.subject : 'General';
        const chapter = typeof body.chapter === 'string' ? body.chapter : 'Imported';
        const topic = typeof body.topic === 'string' ? body.topic : 'Extracted';
        const extractPrompt = `Extract all questions from the following parsed document text and format them as a JSON array.
Subject: ${subject}, Chapter: ${chapter}, Topic: ${topic}
Each item must have:
- "prompt": string
- "promptHindi": string (when Hindi text is present or the question is bilingual)
- "type": "mcq" | "numerical" | "short_answer" | "long_answer"
- "options": array of strings (for mcq, omit otherwise)
- "optionsHindi": array of strings in the same order when Hindi text is present
- "correctAnswer": string (if present in document, else "")
- "correctAnswerHindi": string when a Hindi answer is present
- "solution": string (if present, else "")
- "solutionHindi": string when a Hindi solution is present
- "marks": number (default 1)

If OCR provided separate English and Hindi text blocks, align the corresponding question and option by numbering and preserve both language versions. Never invent missing Hindi text; omit the Hindi field if the source has none.

Document Markdown:
${markdown.slice(0, 18000)}`;

        const { text: aiExtractRaw } = await generateAiText({
          prompt: extractPrompt,
          jsonMode: true,
        });
        const parsedQs = parseJsonSafe<any[]>(aiExtractRaw, []);
        if (Array.isArray(parsedQs)) questions = parsedQs;
      }

      if (orgId) { try { await bumpUsageCounter(idToken, orgId, 'docScans', 1); } catch (e) { console.warn('Usage bump failed (doc parse):', e); } }
      res.json({
        markdown,
        engine,
        questions
      });
    } catch (err: any) {
      console.error('Error during document parsing:', err);
      res.status(500).json({ error: 'Document parsing failed. Please try again.' });
    }
  });


  // -------------------- Exam session endpoints (server-validated) --------------------
  const FIREBASE_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'vidyut-2bcb6';
  const FIRESTORE_BASE = FIREBASE_PROJECT_ID
    ? `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`
    : '';

  function toFsValue(v: any): any {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'string') return { stringValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
    if (typeof v === 'object') {
      const fields: any = {};
      for (const [k, val] of Object.entries(v)) { if (val !== undefined) fields[k] = toFsValue(val); }
      return { mapValue: { fields } };
    }
    return { stringValue: String(v) };
  }
  function fromFsValue(v: any): any {
    if (!v || typeof v !== 'object') return undefined;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsValue);
    if ('mapValue' in v) {
      const out: any = {};
      for (const [k, val] of Object.entries(v.mapValue.fields || {})) out[k] = fromFsValue(val);
      return out;
    }
    return undefined;
  }
  function fromFsDoc(doc: any): any {
    const out: any = {};
    for (const [k, v] of Object.entries(doc.fields || {})) out[k] = fromFsValue(v);
    return out;
  }
  async function fsGetWithToken(accessToken: string, docPath: string) {
    if (!FIRESTORE_BASE) throw new Error('Firestore project not configured.');
    const resp = await fetch(`${FIRESTORE_BASE}/${docPath}`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10000) });
    if (resp.status === 404) return null;
    if (!resp.ok) throw new Error(`Firestore read failed (${resp.status})`);
    return fromFsDoc(await resp.json());
  }
  async function fsGet(idToken: string, docPath: string) {
    return fsGetWithToken(idToken, docPath);
  }
  // Reads that must not be constrained by the caller's Firestore rules (answer
  // keys during server grading). Uses the service-account token when present,
  // otherwise degrades to the caller's token.
  async function fsGetTrusted(idToken: string, docPath: string) {
    const serverToken = await getServerAccessToken();
    return serverToken ? fsGetWithToken(serverToken, docPath) : fsGet(idToken, docPath);
  }
  async function fsSet(idToken: string, docPath: string, data: any, merge = false) {
    if (!FIRESTORE_BASE) throw new Error('Firestore project not configured.');
    const fields: any = {};
    for (const [k, v] of Object.entries(data || {})) { if (v !== undefined) fields[k] = toFsValue(v); }
    const url = new URL(`${FIRESTORE_BASE}/${docPath}`);
    if (merge) {
      // update mask for all fields
      for (const k of Object.keys(fields)) url.searchParams.append('updateMask.fieldPaths', k);
    }
    const resp = await fetch(url.toString(), {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(10000)
    });
    if (!resp.ok) {
      const t = await resp.text().catch(()=>'');
      throw new Error(`Firestore write failed (${resp.status}): ${t.slice(0,200)}`);
    }
    return fromFsDoc(await resp.json());
  }
  function isObj(v: any) { return v && typeof v === 'object' && !Array.isArray(v); }
  function sanitizeAnswers(input: any): Record<string,string> {
    const out: Record<string,string> = {};
    if (!isObj(input)) return out;
    for (const [k,v] of Object.entries(input).slice(0,300)) {
      if (typeof k === 'string' && k.length <= 120) out[k] = typeof v === 'string' ? v.slice(0, 5000) : String(v ?? '').slice(0,5000);
    }
    return out;
  }
  function sanitizeMarked(input: any): string[] {
    if (!Array.isArray(input)) return [];
    return input.filter(x => typeof x === 'string').slice(0,300);
  }
  function monthKey(d = new Date()) { return d.toISOString().slice(0,7); }
  const EXAM_PLAN_QUOTAS: Record<string, any> = {
    starter: { maxAiQuestionsPerMonth: 100, maxDocScansPerMonth: 50, maxPapersPerMonth: 30, maxActiveOnlineTests: 5, maxOnlineAttemptsPerMonth: 300, maxExamExportsPerMonth: 50 },
    growth:  { maxAiQuestionsPerMonth: 1000, maxDocScansPerMonth: 500, maxPapersPerMonth: 300, maxActiveOnlineTests: 25, maxOnlineAttemptsPerMonth: 5000, maxExamExportsPerMonth: 500 },
    pro:     { maxAiQuestionsPerMonth: 10000, maxDocScansPerMonth: 5000, maxPapersPerMonth: -1, maxActiveOnlineTests: -1, maxOnlineAttemptsPerMonth: 50000, maxExamExportsPerMonth: -1 }
  };
  // Reads deliberately do NOT swallow errors: callers wrap these in a
  // fail-closed try/catch so a Firestore outage returns 503 instead of
  // silently granting the default (starter) quota. A genuinely missing
  // document still resolves to `null` via the 404 path in `fsGet`.
  async function getOrgQuota(idToken: string, orgId: string) {
    const org = await fsGet(idToken, `organizations/${encodeURIComponent(orgId)}`);
    const planId = (org?.planId || 'starter') as string;
    const base = EXAM_PLAN_QUOTAS[planId] || EXAM_PLAN_QUOTAS.starter;
    return { ...(base || {}), ...(org?.entitlements || {}) };
  }
  async function getUsageCounter(idToken: string, orgId: string) {
    const ym = monthKey();
    const id = `${orgId}_${ym}`;
    const existing = await fsGet(idToken, `usageCounters/${encodeURIComponent(id)}`);
    return existing || { id, orgId, yearMonth: ym, aiQuestionsGenerated: 0, docScans: 0, papersCreated: 0, onlineAttempts: 0, exports: 0, updatedAt: new Date().toISOString() };
  }
  async function bumpUsageCounter(idToken: string, orgId: string, field: string, by: number) {
    const counter = await getUsageCounter(idToken, orgId);
    const next = { ...counter, [field]: Math.max(0, Number(counter[field] || 0) + by), updatedAt: new Date().toISOString() };
    await fsSet(idToken, `usageCounters/${encodeURIComponent(next.id)}`, next, true);
    return next;
  }
  function quotaExceeded(limit: any, used: number) { return typeof limit === 'number' && limit >= 0 && used > limit; }

  function gradeAnswersServer(questions: any[], answers: Record<string,string>) {
    let score = 0, correct = 0, wrong = 0, unanswered = 0, maxScore = 0, needsManualReview = false;
    for (const q of questions) {
      maxScore += Number(q.marks || 0);
      const ans = (answers[q.id] || '').trim();
      if (!ans) { unanswered++; continue; }
      if (q.type === 'short_answer' || q.type === 'long_answer') { needsManualReview = true; continue; }
      const correctAns = String(q.correctAnswer || '').trim();
      if (!correctAns) { needsManualReview = true; continue; }
      const ok = q.type === 'numerical'
        ? (Number(ans) === Number(correctAns) && !Number.isNaN(Number(ans)))
        : (ans.toLowerCase() === correctAns.toLowerCase());
      if (ok) { score += Number(q.marks || 0); correct++; }
      else { score -= Number(q.negativeMarks || 0); wrong++; }
    }
    return { score: Math.round(score*100)/100, maxScore, correctCount: correct, wrongCount: wrong, unansweredCount: unanswered, needsManualReview };
  }

  async function writeExamEvent(idToken: string, orgId: string, payload: any) {
    try {
      const id = `evt_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
      await fsSet(idToken, `examEvents/${id}`, { id, orgId, createdAt: new Date().toISOString(), ...payload });
    } catch (e) { console.warn('Exam event write failed:', e); }
  }

  app.post('/api/exams/review', express.json({ limit: '16kb' }), async (req, res) => {
    try {
      const authorization = req.header('authorization') || '';
      const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);
      if (!tokenMatch) return res.status(401).json({ error: 'Authentication is required.' });
      const idToken = tokenMatch[1];
      const userId = await verifyFirebaseIdToken(idToken);
      if (!userId) return res.status(401).json({ error: 'Invalid session.' });
      const { sessionId } = req.body || {};
      if (typeof sessionId !== 'string' || !sessionId) return res.status(400).json({ error: 'sessionId is required.' });
      const session = await fsGet(idToken, `examSessions/${encodeURIComponent(sessionId)}`);
      if (!session) return res.status(404).json({ error: 'Session not found.' });
      const userDoc = await fsGet(idToken, `users/${encodeURIComponent(userId)}`).catch(()=>null);
      const isOwner = session.studentId === userId;
      const isStaff = userDoc?.orgId === session.orgId && ['CENTER_ADMIN','STAFF','TEACHER','PLATFORM_OWNER'].includes(userDoc?.role);
      let ownsStudent = false;
      if (!isOwner && !isStaff) {
        const studentDoc = await fsGet(idToken, `students/${encodeURIComponent(session.studentId)}`).catch(()=>null);
        ownsStudent = !!studentDoc && (studentDoc.userId === userId || studentDoc.authUid === userId);
      }
      if (!isOwner && !isStaff && !ownsStudent) return res.status(403).json({ error: 'Not allowed.' });
      if (session.status !== 'submitted' && !isStaff) return res.status(400).json({ error: 'Review available after submission.' });

      const paper = await fsGet(idToken, `testPapers/${encodeURIComponent(session.testPaperId)}`);
      const attemptId = `att-${session.testPaperId}-${session.studentId}`;
      const attempt = await fsGet(idToken, `testAttempts/${encodeURIComponent(attemptId)}`);
      const qIds: string[] = Array.isArray(paper?.questionIds) ? paper.questionIds.slice(0, 300) : [];
      const questionDocs = await Promise.all(qIds.map(qid => fsGetTrusted(idToken, `questions/${encodeURIComponent(qid)}`).catch(()=>null)));
      const showSolutions = paper?.showSolutionsAfterSubmit !== false || isStaff;
      const questions = questionDocs.filter(Boolean).map((q: any) => ({
        id: q.id, type: q.type, prompt: q.prompt, promptHindi: q.promptHindi || undefined,
        options: Array.isArray(q.options) ? q.options : undefined,
        optionsHindi: Array.isArray(q.optionsHindi) ? q.optionsHindi : undefined,
        marks: Number(q.marks || 0), negativeMarks: Number(q.negativeMarks || 0),
        correctAnswer: showSolutions ? (q.correctAnswer || '') : undefined,
        correctAnswerHindi: showSolutions ? (q.correctAnswerHindi || '') : undefined,
        solution: showSolutions ? (q.solution || '') : undefined,
        solutionHindi: showSolutions ? (q.solutionHindi || '') : undefined,
      }));
      return res.json({ ok: true, session, attempt, questions });
    } catch (err: any) {
      console.error('Exam review error:', err);
      return res.status(500).json({ error: 'Could not load exam review.' });
    }
  });

  app.post('/api/exams/extend', express.json({ limit: '16kb' }), async (req, res) => {
    try {
      const authorization = req.header('authorization') || '';
      const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);
      if (!tokenMatch) return res.status(401).json({ error: 'Authentication is required.' });
      const idToken = tokenMatch[1];
      const userId = await verifyFirebaseIdToken(idToken);
      if (!userId) return res.status(401).json({ error: 'Invalid session.' });
      const { sessionId, extraMinutes } = req.body || {};
      if (typeof sessionId !== 'string' || !sessionId) return res.status(400).json({ error: 'sessionId is required.' });
      const mins = Math.min(120, Math.max(1, Number(extraMinutes) || 5));
      const session = await fsGet(idToken, `examSessions/${encodeURIComponent(sessionId)}`);
      if (!session) return res.status(404).json({ error: 'Session not found.' });
      // actor must be staff/admin/teacher in same org
      const userDoc = await fsGet(idToken, `users/${encodeURIComponent(userId)}`).catch(()=>null);
      const role = userDoc?.role;
      const allowed = userDoc?.orgId === session.orgId && ['CENTER_ADMIN','STAFF','TEACHER','PLATFORM_OWNER'].includes(role);
      if (!allowed) return res.status(403).json({ error: 'Not allowed to extend this session.' });
      if (session.status !== 'active') return res.status(400).json({ error: 'Only active sessions can be extended.' });
      const base = Math.max(Date.now(), new Date(session.expiresAt).getTime());
      const updated = { ...session, expiresAt: new Date(base + mins * 60 * 1000).toISOString(), lastSavedAt: new Date().toISOString() };
      await fsSet(idToken, `examSessions/${encodeURIComponent(sessionId)}`, updated, true);
      await writeExamEvent(idToken, session.orgId, { examSessionId: session.id, testPaperId: session.testPaperId, studentId: session.studentId, actorUserId: userId, type: 'extended', message: `Extended by ${mins} min` });
      return res.json({ ok: true, session: updated });
    } catch (err: any) {
      console.error('Exam extend error:', err);
      return res.status(500).json({ error: 'Could not extend session.' });
    }
  });
  app.post('/api/exams/start', express.json({ limit: '32kb' }), async (req, res) => {
    try {
      const authorization = req.header('authorization') || '';
      const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);
      if (!tokenMatch) return res.status(401).json({ error: 'Authentication is required.' });
      const idToken = tokenMatch[1];
      const userId = await verifyFirebaseIdToken(idToken);
      if (!userId) return res.status(401).json({ error: 'Invalid session.' });
      const { paperId, orgId, studentId } = req.body || {};
      if (typeof paperId !== 'string' || !paperId) return res.status(400).json({ error: 'paperId is required.' });
      if (typeof orgId !== 'string' || !orgId) return res.status(400).json({ error: 'orgId is required.' });
      const effectiveStudentId = typeof studentId === 'string' && studentId ? studentId : userId;
      // Verify the authenticated user owns this student record (or is the same id)
      if (effectiveStudentId !== userId) {
        const studentDoc = await fsGet(idToken, `students/${encodeURIComponent(effectiveStudentId)}`).catch(() => null);
        const ownsStudent = studentDoc && (studentDoc.userId === userId || studentDoc.authUid === userId);
        if (!ownsStudent) return res.status(403).json({ error: 'You can only start your own exam session.' });
      }

      const paper = await fsGet(idToken, `testPapers/${encodeURIComponent(paperId)}`);
      if (!paper || paper.orgId !== orgId) return res.status(404).json({ error: 'Test paper not found.' });
      if (paper.status !== 'published') return res.status(400).json({ error: 'This test is not published.' });
      if (paper.mode === 'offline') return res.status(400).json({ error: 'This is an offline-only paper.' });
      try {
        const quota = await getOrgQuota(idToken, orgId);
        const usage = await getUsageCounter(idToken, orgId);
        if (quotaExceeded(quota.maxOnlineAttemptsPerMonth, Number(usage.onlineAttempts || 0) + 1)) {
          return res.status(429).json({ error: 'Monthly online attempt quota reached for this plan.' });
        }
      } catch (e) {
        console.error('Quota check failed (exam start):', e);
        return res.status(503).json({ error: 'Could not verify your plan quota. Try again shortly.' });
      }

      const now = Date.now();
      const schedStart = paper.scheduledStart ? new Date(paper.scheduledStart).getTime() : NaN;
      const schedEnd = paper.scheduledEnd ? new Date(paper.scheduledEnd).getTime() : NaN;
      if (Number.isFinite(schedStart) && now < schedStart) return res.status(400).json({ error: 'Test has not started yet.' });

      const sessionId = `es_${paperId}_${effectiveStudentId}`.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,200);
      const existing = await fsGet(idToken, `examSessions/${encodeURIComponent(sessionId)}`);
      if (existing && existing.orgId === orgId && existing.studentId === effectiveStudentId) {
        if (existing.status === 'submitted') { await writeExamEvent(idToken, orgId, { examSessionId: existing.id, testPaperId: paperId, studentId: effectiveStudentId, actorUserId: userId, type: 'session_resumed', message: 'Resume requested on submitted session' }); return res.json({ session: existing, resumed: true }); }
        const exp = new Date(existing.expiresAt).getTime();
        if (existing.status === 'active' && Number.isFinite(exp) && now < exp) {
          const qIds: string[] = Array.isArray(paper.questionIds) ? paper.questionIds.slice(0, 300) : [];
          const questionDocs = await Promise.all(qIds.map(qid => fsGetTrusted(idToken, `questions/${encodeURIComponent(qid)}`).catch(()=>null)));
          const safeQuestions = questionDocs.filter(Boolean).map((q: any) => ({
            id: q.id, type: q.type, subject: q.subject, chapter: q.chapter, topic: q.topic,
            difficulty: q.difficulty, prompt: q.prompt, promptHindi: q.promptHindi || undefined,
            options: Array.isArray(q.options) ? q.options : undefined,
            optionsHindi: Array.isArray(q.optionsHindi) ? q.optionsHindi : undefined,
            marks: Number(q.marks || 0), negativeMarks: Number(q.negativeMarks || 0), tags: q.tags || []
          }));
          await writeExamEvent(idToken, orgId, { examSessionId: existing.id, testPaperId: paperId, studentId: effectiveStudentId, actorUserId: userId, type: 'session_resumed' });
          return res.json({ session: existing, resumed: true, questions: safeQuestions });
        }
        if (existing.status === 'active' && Number.isFinite(exp) && now >= exp) {
          const expired = { ...existing, status: 'expired' };
          await fsSet(idToken, `examSessions/${encodeURIComponent(sessionId)}`, expired, true);
          return res.status(400).json({ error: 'Your previous exam session expired.', session: expired });
        }
        if (existing.status === 'expired') {
          return res.status(400).json({ error: 'Your exam session has expired.', session: existing });
        }
      }

      if (Number.isFinite(schedEnd) && now > schedEnd) return res.status(400).json({ error: 'Test window has ended.' });



      const durationMs = Math.max(1, Number(paper.durationMinutes || 60)) * 60 * 1000;
      const expiresAtMs = Math.min(now + durationMs, Number.isFinite(schedEnd) ? schedEnd : now + durationMs);
      const qIds: string[] = Array.isArray(paper.questionIds) ? paper.questionIds.slice(0, 300) : [];
      const questionDocs = await Promise.all(qIds.map(qid => fsGetTrusted(idToken, `questions/${encodeURIComponent(qid)}`).catch(()=>null)));
      const safeQuestions = questionDocs.filter(Boolean).map((q: any) => ({
        id: q.id, type: q.type, subject: q.subject, chapter: q.chapter, topic: q.topic,
        difficulty: q.difficulty, prompt: q.prompt, promptHindi: q.promptHindi || undefined,
        options: Array.isArray(q.options) ? q.options : undefined,
        optionsHindi: Array.isArray(q.optionsHindi) ? q.optionsHindi : undefined,
        marks: Number(q.marks || 0), negativeMarks: Number(q.negativeMarks || 0), tags: q.tags || []
      }));

      const session = {
        id: sessionId,
        orgId,
        testPaperId: paperId,
        studentId: effectiveStudentId,
        startedAt: new Date(now).toISOString(),
        expiresAt: new Date(expiresAtMs).toISOString(),
        lastSavedAt: new Date(now).toISOString(),
        status: 'active',
        answers: {},
        markedForReview: []
      };
      await fsSet(idToken, `examSessions/${encodeURIComponent(sessionId)}`, session);
      await writeExamEvent(idToken, orgId, { examSessionId: session.id, testPaperId: paperId, studentId: effectiveStudentId, actorUserId: userId, type: 'session_started' });
      return res.json({ session, resumed: false, questions: safeQuestions });
    } catch (err: any) {
      console.error('Exam start error:', err);
      return res.status(500).json({ error: 'Could not start exam session.' });
    }
  });

  app.post('/api/exams/save', express.json({ limit: '256kb' }), async (req, res) => {
    try {
      const authorization = req.header('authorization') || '';
      const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);
      if (!tokenMatch) return res.status(401).json({ error: 'Authentication is required.' });
      const idToken = tokenMatch[1];
      const userId = await verifyFirebaseIdToken(idToken);
      if (!userId) return res.status(401).json({ error: 'Invalid session.' });
      const { sessionId, answers, markedForReview } = req.body || {};
      if (typeof sessionId !== 'string' || !sessionId) return res.status(400).json({ error: 'sessionId is required.' });
      const session = await fsGet(idToken, `examSessions/${encodeURIComponent(sessionId)}`);
      if (!session) return res.status(404).json({ error: 'Exam session not found.' });
      if (session.studentId !== userId) return res.status(403).json({ error: 'Not your exam session.' });
      if (session.status !== 'active') return res.status(400).json({ error: 'Exam session is not active.', session });
      const now = Date.now();
      if (new Date(session.expiresAt).getTime() <= now) {
        await fsSet(idToken, `examSessions/${encodeURIComponent(sessionId)}`, { ...session, status: 'expired' }, true);
        return res.status(400).json({ error: 'Exam time has ended.' });
      }
      const updated = {
        ...session,
        answers: sanitizeAnswers(answers),
        markedForReview: sanitizeMarked(markedForReview),
        lastSavedAt: new Date().toISOString(),
      };
      await fsSet(idToken, `examSessions/${encodeURIComponent(sessionId)}`, updated, true);
      return res.json({ ok: true, savedAt: updated.lastSavedAt, expiresAt: updated.expiresAt });
    } catch (err: any) {
      console.error('Exam save error:', err);
      return res.status(500).json({ error: 'Could not save exam progress.' });
    }
  });

  app.post('/api/exams/submit', express.json({ limit: '256kb' }), async (req, res) => {
    try {
      const authorization = req.header('authorization') || '';
      const tokenMatch = authorization.match(/^Bearer\s+(\S+)$/i);
      if (!tokenMatch) return res.status(401).json({ error: 'Authentication is required.' });
      const idToken = tokenMatch[1];
      const userId = await verifyFirebaseIdToken(idToken);
      if (!userId) return res.status(401).json({ error: 'Invalid session.' });
      const { sessionId, answers, markedForReview } = req.body || {};
      if (typeof sessionId !== 'string' || !sessionId) return res.status(400).json({ error: 'sessionId is required.' });
      const session = await fsGet(idToken, `examSessions/${encodeURIComponent(sessionId)}`);
      if (!session) return res.status(404).json({ error: 'Exam session not found.' });
      if (session.studentId !== userId) return res.status(403).json({ error: 'Not your exam session.' });

      // idempotent: if already submitted return existing attempt
      const attemptId = `att-${session.testPaperId}-${session.studentId}`;
      if (session.status === 'submitted') {
        const existingAttempt = await fsGet(idToken, `testAttempts/${encodeURIComponent(attemptId)}`);
        return res.json({ ok: true, alreadySubmitted: true, attempt: existingAttempt, session });
      }

      const now = Date.now();
      const exp = new Date(session.expiresAt).getTime();
      const graceMs = 30_000;
      if (Number.isFinite(exp) && now > exp + graceMs) {
        await fsSet(idToken, `examSessions/${encodeURIComponent(sessionId)}`, { ...session, status: 'expired' }, true);
        return res.status(400).json({ error: 'Exam time has ended. Submission window closed.' });
      }

      const paper = await fsGet(idToken, `testPapers/${encodeURIComponent(session.testPaperId)}`);
      if (!paper) return res.status(404).json({ error: 'Test paper not found.' });
      const qIds: string[] = Array.isArray(paper.questionIds) ? paper.questionIds.slice(0, 300) : [];
      const questionDocs = await Promise.all(qIds.map(qid => fsGetTrusted(idToken, `questions/${encodeURIComponent(qid)}`).catch(()=>null)));
      const questions = questionDocs.filter(Boolean);

      const finalAnswers = sanitizeAnswers(answers ?? session.answers ?? {});
      const finalMarked = sanitizeMarked(markedForReview ?? session.markedForReview ?? []);
      const summary = gradeAnswersServer(questions, finalAnswers);
      const submittedAt = new Date().toISOString();
      const attempt = {
        id: attemptId,
        orgId: session.orgId,
        testPaperId: session.testPaperId,
        examId: paper.examId || null,
        studentId: session.studentId,
        answers: finalAnswers,
        markedForReview: finalMarked,
        startedAt: session.startedAt,
        submittedAt,
        score: summary.score,
        maxScore: summary.maxScore || Number(paper.totalMarks || 0),
        correctCount: summary.correctCount,
        wrongCount: summary.wrongCount,
        unansweredCount: summary.unansweredCount,
        status: summary.needsManualReview ? 'submitted' : 'graded'
      };

      await fsSet(idToken, `testAttempts/${encodeURIComponent(attemptId)}`, attempt);
      const updatedSession = { ...session, answers: finalAnswers, markedForReview: finalMarked, submittedAt, lastSavedAt: submittedAt, status: 'submitted' };
      await fsSet(idToken, `examSessions/${encodeURIComponent(sessionId)}`, updatedSession, true);
      try { await bumpUsageCounter(idToken, session.orgId, 'onlineAttempts', 1); } catch (e) { console.warn('Usage bump failed (attempt):', e); }

      // Also write exam result when auto-graded and paper is linked to exam (best effort)
      if (paper.examId && !summary.needsManualReview) {
        try {
          const resultId = `er_${paper.examId}_${session.studentId}`.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,200);
          const existing = await fsGet(idToken, `examResults/${encodeURIComponent(resultId)}`);
          const exam = await fsGet(idToken, `exams/${encodeURIComponent(paper.examId)}`);
          const resultPayload = {
            id: resultId,
            orgId: session.orgId,
            examId: paper.examId,
            studentId: session.studentId,
            batchId: existing?.batchId || (Array.isArray(paper.batchIds) ? paper.batchIds[0] : '') || '',
            marksObtained: Math.max(0, summary.score),
            totalMarks: Number(exam?.totalMarks || paper.totalMarks || summary.maxScore || 0),
            percentage: 0,
            grade: '',
            rank: null,
            remarks: 'Auto-graded Online Test'
          };
          const total = Number(resultPayload.totalMarks || 0);
          resultPayload.percentage = total > 0 ? Math.round((Number(resultPayload.marksObtained) / total) * 10000) / 100 : 0;
          resultPayload.grade = resultPayload.percentage >= 90 ? 'A+' : resultPayload.percentage >= 80 ? 'A' : resultPayload.percentage >= 70 ? 'B+' : resultPayload.percentage >= 60 ? 'B' : resultPayload.percentage >= 50 ? 'C' : resultPayload.percentage >= 33 ? 'D' : 'F';
          await fsSet(idToken, `examResults/${encodeURIComponent(resultId)}`, resultPayload, true);
        } catch (e) { console.warn('Exam result write skipped:', e); }
      }

      await writeExamEvent(idToken, session.orgId, { examSessionId: session.id, testPaperId: session.testPaperId, studentId: session.studentId, actorUserId: userId, type: 'submitted' });
      return res.json({ ok: true, attempt, session: updatedSession });
    } catch (err: any) {
      console.error('Exam submit error:', err);
      return res.status(500).json({ error: 'Could not submit exam.' });
    }
  });

  // -------------------- Exam admin endpoints (server-authoritative) --------------------
  const EXAM_STAFF_ROLES = ['CENTER_ADMIN', 'STAFF', 'TEACHER', 'PLATFORM_OWNER'];

  function readBearerToken(req: any): string | null {
    const authorization = req.header('authorization') || '';
    const match = authorization.match(/^Bearer\s+(\S+)$/i);
    return match ? match[1] : null;
  }

  async function resolveExamActor(idToken: string) {
    const userId = await verifyFirebaseIdToken(idToken);
    if (!userId) return null;
    const userDoc = await fsGet(idToken, `users/${encodeURIComponent(userId)}`).catch(() => null);
    return { userId, userDoc };
  }

  function actorCanManageExamOrg(actor: any, orgId: string) {
    return !!actor?.userDoc && actor.userDoc.orgId === orgId && EXAM_STAFF_ROLES.includes(String(actor.userDoc.role || ''));
  }

  function uniqueIdList(input: any, max = 300): string[] {
    if (!Array.isArray(input)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of input) {
      if (typeof raw !== 'string') continue;
      const id = raw.trim();
      if (!id || id.length > 150 || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= max) break;
    }
    return out;
  }

  function clampText(value: any, max: number): string {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
  }

  function sanitizePaperSections(input: any, allowedIds: Set<string>) {
    if (!Array.isArray(input)) return [];
    const out: any[] = [];
    for (const raw of input.slice(0, 30)) {
      if (!isObj(raw)) continue;
      const title = clampText(raw.title, 200);
      const questionIds = uniqueIdList(raw.questionIds, 300).filter(id => allowedIds.has(id));
      if (!title || questionIds.length === 0) continue;
      const section: any = { title, questionIds };
      const instructions = clampText(raw.instructions, 2000);
      if (instructions) section.instructions = instructions;
      out.push(section);
    }
    return out;
  }

  async function loadOrgQuestionDocs(idToken: string, orgId: string, ids: string[]) {
    const docs: any[] = [];
    // Fetch in bounded batches so a 300-question paper does not open 300 sockets at once.
    for (let start = 0; start < ids.length; start += 20) {
      const batch = ids.slice(start, start + 20);
      const batchDocs = await Promise.all(batch.map(id => fsGet(idToken, `questions/${encodeURIComponent(id)}`).catch(() => null)));
      docs.push(...batchDocs);
    }
    const found: any[] = [];
    const missing: string[] = [];
    const foreign: string[] = [];
    docs.forEach((doc, index) => {
      if (!doc) missing.push(ids[index]);
      else if (doc.orgId !== orgId) foreign.push(ids[index]);
      else found.push(doc);
    });
    return { found, missing, foreign };
  }

  function validatePaperForPublish(paper: any, questions: any[]) {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (!clampText(paper.title, 200)) errors.push('Paper title is required.');
    if (!clampText(paper.subject, 100)) errors.push('Subject is required.');
    if (questions.length === 0) errors.push('Select at least one question.');
    const duration = Number(paper.durationMinutes || 0);
    if (duration < 5 || duration > 600) errors.push('Duration must be between 5 and 600 minutes.');
    const seen = new Set<string>();
    let totalMarks = 0;
    for (const question of questions) {
      if (seen.has(question.id)) errors.push(`Duplicate question selected: ${question.id}.`);
      seen.add(question.id);
      const marks = Number(question.marks || 0);
      if (marks <= 0) errors.push(`Question "${String(question.id).slice(0, 40)}" must have marks greater than zero.`);
      totalMarks += marks;
      if (Number(question.negativeMarks || 0) < 0) errors.push(`Question "${String(question.id).slice(0, 40)}" has invalid negative marks.`);
      if (question.type === 'mcq') {
        const options = (Array.isArray(question.options) ? question.options : []).map((option: any) => String(option).trim()).filter(Boolean);
        if (options.length < 2) errors.push(`MCQ "${String(question.id).slice(0, 40)}" needs at least two options.`);
        if (question.correctAnswer && !options.includes(String(question.correctAnswer).trim())) {
          warnings.push(`MCQ "${String(question.id).slice(0, 40)}" correct answer is not one of its options.`);
        }
      } else if (!question.correctAnswer && !question.solution) {
        warnings.push(`Subjective question "${String(question.id).slice(0, 40)}" has no model answer or solution.`);
      }
    }
    if (totalMarks > 10000) errors.push('Total marks cannot exceed 10000.');
    const passingMarks = Number(paper.passingMarks || 0);
    if (passingMarks < 0) errors.push('Passing marks cannot be negative.');
    if (passingMarks > totalMarks) errors.push('Passing marks cannot exceed total marks.');
    if (paper.scheduledStart && paper.scheduledEnd) {
      if (new Date(paper.scheduledEnd).getTime() < new Date(paper.scheduledStart).getTime()) {
        errors.push('Schedule end must be after schedule start.');
      }
    }
    return { ok: errors.length === 0, errors, warnings, totalMarks: Math.round(totalMarks * 100) / 100 };
  }

  async function countPublishedOnlinePapers(idToken: string, orgId: string, excludeId: string) {
    const resp = await fetch(`${FIRESTORE_BASE}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'testPapers' }],
          where: { fieldFilter: { field: { fieldPath: 'orgId' }, op: 'EQUAL', value: toFsValue(orgId) } },
          limit: 300,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) throw new Error(`Firestore query failed (${resp.status})`);
    const rows = await resp.json().catch(() => []);
    return (Array.isArray(rows) ? rows : [])
      .filter((row: any) => row?.document)
      .map((row: any) => ({ ...fromFsDoc(row.document), id: fromFsDoc(row.document).id || row.document.name?.split('/').pop() }))
      .filter((paper: any) =>
        paper.id !== excludeId &&
        paper.status === 'published' &&
        (paper.mode === 'online' || paper.mode === 'both')
      ).length;
  }

  function buildPaperWritePayload(
    input: any,
    existing: any,
    actorUserId: string,
    questionIds: string[],
    questions: any[],
    sections: any[]
  ) {
    const totalMarks = Math.round(questions.reduce((sum, question) => sum + Number(question.marks || 0), 0) * 100) / 100;
    if (totalMarks > 10000) {
      throw Object.assign(new Error('Total marks cannot exceed 10000.'), { statusCode: 400 });
    }
    const passingMarks = Math.round(Math.max(0, Math.min(totalMarks, Number(input.passingMarks) || 0)) * 100) / 100;
    const mode = ['online', 'offline', 'both'].includes(input.mode) ? input.mode : (existing?.mode || 'offline');
    const status = ['draft', 'published', 'closed'].includes(input.status) ? input.status : 'draft';
    const payload: any = {
      id: clampText(input.id, 120),
      orgId: clampText(input.orgId, 100),
      branchId: clampText(input.branchId, 100) || clampText(existing?.branchId, 100) || 'main',
      title: clampText(input.title, 200) || clampText(existing?.title, 200) || 'Untitled Test',
      subject: clampText(input.subject, 100) || clampText(existing?.subject, 100) || 'General',
      batchIds: (Array.isArray(input.batchIds) ? input.batchIds : (existing?.batchIds || []))
        .filter((value: any) => typeof value === 'string')
        .slice(0, 50),
      mode,
      durationMinutes: Math.max(1, Math.min(600, Math.round(Number(input.durationMinutes) || Number(existing?.durationMinutes) || 30))),
      totalMarks,
      passingMarks,
      questionIds,
      sections,
      status,
      version: Math.max(1, Math.min(1000, Math.round(Number(input.version) || Number(existing?.version) || 1))),
      createdByTeacherId: clampText(existing?.createdByTeacherId, 128) || clampText(input.createdByTeacherId, 128) || actorUserId,
      createdAt: clampText(existing?.createdAt, 64) || new Date().toISOString(),
      showSolutionsAfterSubmit: input.showSolutionsAfterSubmit !== undefined
        ? !!input.showSolutionsAfterSubmit
        : (existing?.showSolutionsAfterSubmit ?? true),
    };

    const optionalTextFields: Record<string, number> = {
      classGrade: 60,
      examCategory: 80,
      examName: 120,
      instructions: 5000,
      scheduledStart: 64,
      scheduledEnd: 64,
      formatDocumentId: 120,
      approvedAt: 64,
      approvedBy: 128,
    };
    for (const [key, max] of Object.entries(optionalTextFields)) {
      const raw = input[key] !== undefined ? input[key] : existing?.[key];
      if (raw === undefined || raw === null) continue;
      const text = clampText(raw, max);
      if (text) payload[key] = text;
    }

    const examId = input.examId !== undefined ? input.examId : existing?.examId;
    if (typeof examId === 'string' && examId.trim()) payload.examId = clampText(examId, 120);

    const formatProfile = input.formatProfile !== undefined ? input.formatProfile : existing?.formatProfile;
    if (typeof formatProfile === 'string' && formatProfile.trim()) {
      if (formatProfile.length > 8000) {
        throw Object.assign(new Error('Stored format profile is too large (max 8000 characters).'), { statusCode: 400 });
      }
      payload.formatProfile = formatProfile;
    }

    const sourceDocumentIds = input.sourceDocumentIds !== undefined ? input.sourceDocumentIds : existing?.sourceDocumentIds;
    if (Array.isArray(sourceDocumentIds)) {
      payload.sourceDocumentIds = sourceDocumentIds.filter((value: any) => typeof value === 'string').slice(0, 50);
    }

    if (status === 'published') {
      payload.approvedAt = clampText(input.approvedAt, 64) || clampText(existing?.approvedAt, 64) || new Date().toISOString();
      payload.approvedBy = clampText(input.approvedBy, 128) || clampText(existing?.approvedBy, 128) || actorUserId;
    }

    return payload;
  }

  app.post('/api/exams/papers/save', express.json({ limit: '192kb' }), async (req, res) => {
    try {
      const idToken = readBearerToken(req);
      if (!idToken) return res.status(401).json({ error: 'Authentication is required.' });
      const actor = await resolveExamActor(idToken);
      if (!actor) return res.status(401).json({ error: 'Invalid session.' });

      const input = isObj(req.body?.paper) ? req.body.paper : null;
      if (!input) return res.status(400).json({ error: 'paper is required.' });
      const paperId = clampText(input.id, 120);
      const orgId = clampText(input.orgId, 100);
      if (!paperId) return res.status(400).json({ error: 'paper.id is required.' });
      if (!orgId) return res.status(400).json({ error: 'paper.orgId is required.' });
      if (!actorCanManageExamOrg(actor, orgId)) {
        return res.status(403).json({ error: 'Not allowed to manage papers for this institute.' });
      }

      const existing = await fsGet(idToken, `testPapers/${encodeURIComponent(paperId)}`);
      if (existing && existing.orgId !== orgId) {
        return res.status(403).json({ error: 'Paper belongs to another institute.' });
      }

      const questionIds = uniqueIdList(input.questionIds, 300);
      const { found, missing, foreign } = await loadOrgQuestionDocs(idToken, orgId, questionIds);
      if (missing.length || foreign.length) {
        return res.status(400).json({
          error: 'Some selected questions are missing or belong to another institute.',
          missing,
          foreign,
        });
      }

      const sections = sanitizePaperSections(input.sections, new Set(found.map(question => question.id)));
      const payload = buildPaperWritePayload(input, existing, actor.userId, questionIds, found, sections);
      let warnings: string[] = [];
      if (payload.status === 'published') {
        const validation = validatePaperForPublish(payload, found);
        if (!validation.ok) {
          return res.status(400).json({ error: 'Paper is not ready to publish.', errors: validation.errors, warnings: validation.warnings });
        }
        warnings = validation.warnings;
      }

      if (!existing) {
        try {
          const quota = await getOrgQuota(idToken, orgId);
          const usage = await getUsageCounter(idToken, orgId);
          if (quotaExceeded(quota.maxPapersPerMonth, Number(usage.papersCreated || 0) + 1)) {
            return res.status(429).json({ error: 'Monthly paper creation quota reached for this plan.' });
          }
        } catch (error) {
          console.error('Quota check failed (paper save):', error);
          return res.status(503).json({ error: 'Could not verify your plan quota. Try again shortly.' });
        }
      }

      const saved = await fsSet(idToken, `testPapers/${encodeURIComponent(paperId)}`, payload, true);
      if (!existing) {
        try { await bumpUsageCounter(idToken, orgId, 'papersCreated', 1); }
        catch (error) { console.warn('Usage bump failed (paper save):', error); }
      }
      await writeExamEvent(idToken, orgId, {
        testPaperId: paperId,
        actorUserId: actor.userId,
        type: payload.status === 'published' ? 'published' : 'closed',
        message: existing ? 'Paper saved by server' : 'Paper created by server',
      });
      return res.json({ ok: true, paper: { ...payload, ...saved }, warnings });
    } catch (err: any) {
      console.error('Paper save error:', err);
      return res.status(err?.statusCode || 500).json({ error: err?.message || 'Could not save paper.' });
    }
  });

  app.post('/api/exams/papers/publish', express.json({ limit: '8kb' }), async (req, res) => {
    try {
      const idToken = readBearerToken(req);
      if (!idToken) return res.status(401).json({ error: 'Authentication is required.' });
      const actor = await resolveExamActor(idToken);
      if (!actor) return res.status(401).json({ error: 'Invalid session.' });

      const paperId = clampText(req.body?.paperId, 120);
      if (!paperId) return res.status(400).json({ error: 'paperId is required.' });
      const shouldPublish = req.body?.publish !== false;

      const paper = await fsGet(idToken, `testPapers/${encodeURIComponent(paperId)}`);
      if (!paper) return res.status(404).json({ error: 'Test paper not found.' });
      if (!actorCanManageExamOrg(actor, paper.orgId)) {
        return res.status(403).json({ error: 'Not allowed to manage this paper.' });
      }

      const questionIds = uniqueIdList(paper.questionIds, 300);
      const { found, missing, foreign } = await loadOrgQuestionDocs(idToken, paper.orgId, questionIds);
      if (missing.length || foreign.length) {
        return res.status(400).json({
          error: 'This paper references missing or cross-institute questions.',
          missing,
          foreign,
        });
      }
      const sections = sanitizePaperSections(paper.sections, new Set(found.map(question => question.id)));
      const nextPayload = buildPaperWritePayload(
        { ...paper, status: shouldPublish ? 'published' : 'draft' },
        paper,
        actor.userId,
        questionIds,
        found,
        sections
      );

      let warnings: string[] = [];
      if (shouldPublish) {
        const validation = validatePaperForPublish(nextPayload, found);
        if (!validation.ok) {
          return res.status(400).json({ error: 'Paper is not ready to publish.', errors: validation.errors, warnings: validation.warnings });
        }
        warnings = validation.warnings;

        if (nextPayload.mode === 'online' || nextPayload.mode === 'both') {
          try {
            const quota = await getOrgQuota(idToken, paper.orgId);
            const limit = Number(quota.maxActiveOnlineTests);
            if (Number.isFinite(limit) && limit >= 0) {
              const active = await countPublishedOnlinePapers(idToken, paper.orgId, paperId);
              if (active >= limit) {
                return res.status(429).json({
                  error: 'Active online test quota reached for this plan.',
                  limit,
                  active,
                });
              }
            }
          } catch (error) {
            console.error('Quota check failed (paper publish):', error);
            return res.status(503).json({ error: 'Could not verify your plan quota. Try again shortly.' });
          }
        }
      }

      const saved = await fsSet(idToken, `testPapers/${encodeURIComponent(paperId)}`, nextPayload, true);
      await writeExamEvent(idToken, paper.orgId, {
        testPaperId: paperId,
        actorUserId: actor.userId,
        type: shouldPublish ? 'published' : 'closed',
        message: shouldPublish ? 'Paper published' : 'Paper moved back to draft',
      });
      return res.json({ ok: true, paper: { ...nextPayload, ...saved }, warnings });
    } catch (err: any) {
      console.error('Paper publish error:', err);
      return res.status(500).json({ error: 'Could not update paper status.' });
    }
  });

  app.post('/api/exams/papers/answer-key', express.json({ limit: '8kb' }), async (req, res) => {
    try {
      const idToken = readBearerToken(req);
      if (!idToken) return res.status(401).json({ error: 'Authentication is required.' });
      const actor = await resolveExamActor(idToken);
      if (!actor) return res.status(401).json({ error: 'Invalid session.' });

      const paperId = clampText(req.body?.paperId, 120);
      if (!paperId) return res.status(400).json({ error: 'paperId is required.' });

      const paper = await fsGet(idToken, `testPapers/${encodeURIComponent(paperId)}`);
      if (!paper) return res.status(404).json({ error: 'Test paper not found.' });
      if (!actorCanManageExamOrg(actor, paper.orgId)) {
        return res.status(403).json({ error: 'Not allowed to export this paper.' });
      }

      const questionIds = uniqueIdList(paper.questionIds, 300);
      const { found, missing, foreign } = await loadOrgQuestionDocs(idToken, paper.orgId, questionIds);
      if (missing.length || foreign.length) {
        return res.status(400).json({
          error: 'This paper references missing or cross-institute questions.',
          missing,
          foreign,
        });
      }

      try {
        const quota = await getOrgQuota(idToken, paper.orgId);
        const usage = await getUsageCounter(idToken, paper.orgId);
        if (quotaExceeded(quota.maxExamExportsPerMonth, Number(usage.exports || 0) + 1)) {
          return res.status(429).json({ error: 'Monthly exam export quota reached for this plan.' });
        }
      } catch (error) {
        console.error('Quota check failed (answer key):', error);
        return res.status(503).json({ error: 'Could not verify your plan quota. Try again shortly.' });
      }

      const questions = found.map(question => ({
        id: question.id,
        type: question.type,
        subject: question.subject,
        chapter: question.chapter,
        topic: question.topic,
        prompt: question.prompt,
        promptHindi: question.promptHindi || undefined,
        options: Array.isArray(question.options) ? question.options : undefined,
        optionsHindi: Array.isArray(question.optionsHindi) ? question.optionsHindi : undefined,
        marks: Number(question.marks || 0),
        negativeMarks: Number(question.negativeMarks || 0),
        correctAnswer: question.correctAnswer || '',
        correctAnswerHindi: question.correctAnswerHindi || undefined,
        solution: question.solution || undefined,
        solutionHindi: question.solutionHindi || undefined,
      }));

      try { await bumpUsageCounter(idToken, paper.orgId, 'exports', 1); }
      catch (error) { console.warn('Usage bump failed (answer key):', error); }
      await writeExamEvent(idToken, paper.orgId, {
        testPaperId: paperId,
        actorUserId: actor.userId,
        type: 'exported',
        message: 'Answer key exported',
      });
      return res.json({ ok: true, paper, questions, generatedAt: new Date().toISOString() });
    } catch (err: any) {
      console.error('Answer key export error:', err);
      return res.status(500).json({ error: 'Could not export answer key.' });
    }
  });

  app.post('/api/exams/attempts/finalize', express.json({ limit: '8kb' }), async (req, res) => {
    try {
      const idToken = readBearerToken(req);
      if (!idToken) return res.status(401).json({ error: 'Authentication is required.' });
      const actor = await resolveExamActor(idToken);
      if (!actor) return res.status(401).json({ error: 'Invalid session.' });

      const attemptId = clampText(req.body?.attemptId, 200);
      if (!attemptId) return res.status(400).json({ error: 'attemptId is required.' });
      const attempt = await fsGet(idToken, `testAttempts/${encodeURIComponent(attemptId)}`);
      if (!attempt) return res.status(404).json({ error: 'Attempt not found.' });
      if (!actorCanManageExamOrg(actor, attempt.orgId)) {
        return res.status(403).json({ error: 'Not allowed to grade this attempt.' });
      }
      if (attempt.status === 'in_progress') {
        return res.status(400).json({ error: 'Attempt has not been submitted yet.' });
      }

      const paper = await fsGet(idToken, `testPapers/${encodeURIComponent(attempt.testPaperId)}`).catch(() => null);
      const maxScore = Math.max(0, Number(attempt.maxScore) || Number(paper?.totalMarks) || 0);
      const rawScore = Number(req.body?.finalScore);
      if (!Number.isFinite(rawScore)) {
        return res.status(400).json({ error: 'finalScore must be a number.' });
      }
      const score = Math.round(Math.max(0, Math.min(maxScore, rawScore)) * 100) / 100;
      const teacherRemarks = clampText(req.body?.teacherRemarks, 200) || 'Manually reviewed online test';

      const updated = {
        ...attempt,
        score,
        status: 'graded',
        submittedAt: attempt.submittedAt || new Date().toISOString(),
      };
      const saved = await fsSet(idToken, `testAttempts/${encodeURIComponent(attemptId)}`, updated, true);

      if (attempt.examId) {
        try {
          const exam = await fsGet(idToken, `exams/${encodeURIComponent(attempt.examId)}`).catch(() => null);
          const resultId = `er_${attempt.examId}_${attempt.studentId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 200);
          const existingResult = await fsGet(idToken, `examResults/${encodeURIComponent(resultId)}`).catch(() => null);
          const totalMarks = Number(exam?.totalMarks || paper?.totalMarks || maxScore || 0);
          const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 10000) / 100 : 0;
          const grade = percentage >= 90 ? 'A+' : percentage >= 80 ? 'A' : percentage >= 70 ? 'B+' : percentage >= 60 ? 'B' : percentage >= 50 ? 'C' : percentage >= 33 ? 'D' : 'F';
          await fsSet(idToken, `examResults/${encodeURIComponent(resultId)}`, {
            id: resultId,
            orgId: attempt.orgId,
            examId: attempt.examId,
            studentId: attempt.studentId,
            batchId: existingResult?.batchId || (Array.isArray(paper?.batchIds) ? paper.batchIds[0] : '') || '',
            marksObtained: Math.max(0, score),
            totalMarks,
            percentage,
            grade,
            rank: existingResult?.rank ?? null,
            remarks: teacherRemarks,
          }, true);
        } catch (error) {
          console.warn('Exam result sync skipped (finalize):', error);
        }
      }

      await writeExamEvent(idToken, attempt.orgId, {
        testPaperId: attempt.testPaperId,
        studentId: attempt.studentId,
        actorUserId: actor.userId,
        type: 'finalized',
        message: `Marks finalized: ${score}/${maxScore}`,
      });
      return res.json({ ok: true, attempt: { ...updated, ...saved } });
    } catch (err: any) {
      console.error('Attempt finalize error:', err);
      return res.status(500).json({ error: 'Could not finalize attempt.' });
    }
  });

  // Tests build the API-only app; dev/prod also mount the SPA (Vite middleware
  // in development, the built `dist/` in production).
  if (options.withFrontend !== false) {
    const isProduction = process.env.NODE_ENV === 'production';
    if (!isProduction) {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      app.use(express.static(path.resolve(__dirname, 'dist')));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
      });
    }
  }

  return app;
}

export async function startServer() {
  const app = await createApp();
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

// Boot only when this module is the entry point, so importing it from a test
// file does not open a port.
const isDirectRun = !!process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  startServer();
}
