import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, CheckCircle2, Flag, ArrowLeft, ArrowRight, X, Award } from 'lucide-react';
import { ConsoleButton } from '../ui';
import { ExamSession, QuestionItem, TestAttempt, TestPaper } from '../../types';
import { useAcademics, useApp } from '../../context/AppContext';
import { startExamSession, saveExamSession, submitExamSession, reviewExamSession } from '../../lib/examSessionApi';

interface OnlineTestRunnerModalProps {
  paper: TestPaper;
  studentId: string;
  orgId: string;
  existingAttempt?: TestAttempt;
  onClose: () => void;
}

export const OnlineTestRunnerModal: React.FC<OnlineTestRunnerModalProps> = ({
  paper,
  studentId,
  orgId,
  existingAttempt,
  onClose
}) => {
  const { questions, submitTestAttempt } = useAcademics();
  const { saveExamResults } = useApp();

  const [serverQuestions, setServerQuestions] = useState<QuestionItem[] | null>(null);

  const storageKey = `vidyaos_test_${paper.id}_${studentId}`;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { return null; } })();
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>(existingAttempt?.answers || saved?.answers || {});
  const [marked, setMarked] = useState<string[]>(existingAttempt?.markedForReview || saved?.marked || []);
  const [session, setSession] = useState<ExamSession | null>(null);
  const [startedAt, setStartedAt] = useState<string>(existingAttempt?.startedAt || saved?.startedAt || new Date().toISOString());
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (existingAttempt) return 0;
    if (saved?.expiresAt) {
      return Math.max(0, Math.floor((new Date(saved.expiresAt).getTime() - Date.now()) / 1000));
    }
    if (saved?.startedAt) {
      const elapsed = Math.floor((Date.now() - new Date(saved.startedAt).getTime()) / 1000);
      return Math.max(0, paper.durationMinutes * 60 - elapsed);
    }
    return paper.durationMinutes * 60;
  });
  const [submittedAttempt, setSubmittedAttempt] = useState<TestAttempt | null>(existingAttempt || null);
  const paperQuestions = useMemo(
    () => {
      const fromContext = paper.questionIds
        .map(id => questions.find(q => q.id === id))
        .filter((q): q is QuestionItem => Boolean(q));
      if (serverQuestions && serverQuestions.length > 0) {
        if (submittedAttempt) {
          return serverQuestions.map(sq => {
            const full = fromContext.find(q => q.id === sq.id);
            return full ? {
              ...sq,
              correctAnswer: full.correctAnswer,
              correctAnswerHindi: full.correctAnswerHindi,
              solution: full.solution,
              solutionHindi: full.solutionHindi,
            } : sq;
          });
        }
        return serverQuestions;
      }
      return fromContext;
    },
    [paper.questionIds, questions, serverQuestions, submittedAttempt]
  );
  const [loadingSession, setLoadingSession] = useState(!existingAttempt);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const submittingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const lastSavedPayloadRef = useRef<string>('');

  const nowMs = Date.now();
  const startMs = paper.scheduledStart ? new Date(paper.scheduledStart).getTime() : NaN;
  const endMs = paper.scheduledEnd ? new Date(paper.scheduledEnd).getTime() : NaN;
  const beforeStart = Number.isFinite(startMs) && nowMs < startMs;
  const afterEnd = Number.isFinite(endMs) && nowMs > endMs;

  // Start/resume server-authoritative session
  useEffect(() => {
    if (existingAttempt) return;
    let cancelled = false;
    (async () => {
      try {
        setLoadingSession(true);
        const res = await startExamSession({ paperId: paper.id, orgId, studentId });
        if (cancelled) return;
        const sess = res.session;
        if ((res as any).questions) setServerQuestions((res as any).questions as QuestionItem[]);
        setSession(sess);
        setStartedAt(sess.startedAt);
        if (sess.answers && Object.keys(sess.answers).length > 0) setAnswers(sess.answers);
        if (sess.markedForReview && sess.markedForReview.length > 0) setMarked(sess.markedForReview);
        const left = Math.max(0, Math.floor((new Date(sess.expiresAt).getTime() - Date.now()) / 1000));
        setSecondsLeft(left);
        try { localStorage.setItem(storageKey, JSON.stringify({ answers: sess.answers || {}, marked: sess.markedForReview || [], startedAt: sess.startedAt, expiresAt: sess.expiresAt, sessionId: sess.id })); } catch {}

        // If session was already submitted, fetch attempt via submit (idempotent)
        if (sess.status === 'submitted') {
          const sub = await submitExamSession({ sessionId: sess.id, answers: sess.answers || {}, markedForReview: sess.markedForReview || [] });
          if (!cancelled && sub.attempt) setSubmittedAttempt(sub.attempt);
        } else if (sess.status === 'expired') {
          setSessionError('Your exam session has expired.');
        }
      } catch (e: any) {
        if (!cancelled) {
          // fallback to local mode if server unavailable but local schedule allows
          const msg = e?.message || 'Could not start exam session.';
          if (beforeStart || afterEnd) setSessionError(msg);
          else {
            setSessionError(null);
            // local fallback start
            const localStarted = saved?.startedAt || new Date().toISOString();
            setStartedAt(localStarted);
            const elapsed = Math.floor((Date.now() - new Date(localStarted).getTime()) / 1000);
            setSecondsLeft(Math.max(0, paper.durationMinutes * 60 - elapsed));
          }
        }
      } finally {
        if (!cancelled) setLoadingSession(false);
      }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper.id, orgId, studentId]);

  const handleSubmit = async (auto = false) => {
    if (submittedAttempt || submittingRef.current) return;
    if (afterEnd && !existingAttempt && !session) {
      window.alert('This test window has ended. You cannot submit a new attempt.');
      return;
    }
    if (!auto) {
      const unanswered = paperQuestions.filter(q => !answers[q.id]?.trim()).length;
      const ok = window.confirm(
        unanswered > 0
          ? `You have ${unanswered} unanswered question(s). Submit anyway?`
          : 'Submit test now?'
      );
      if (!ok) return;
    }
    submittingRef.current = true;
    try {
      if (session?.id) {
        const res = await submitExamSession({ sessionId: session.id, answers, markedForReview: marked });
        if (res.attempt) {
          setSubmittedAttempt(res.attempt);
          try { localStorage.removeItem(storageKey); } catch {}
          // keep exam results in sync for graded objective tests (server also attempts this)
          if (paper.examId && res.attempt.status === 'graded') {
            try { saveExamResults(paper.examId, [{ studentId, marksObtained: Math.max(0, res.attempt.score ?? 0), remarks: 'Auto-graded Online Test' }]); } catch {}
          }
          return;
        }
      }
      // Local fallback (legacy/offline)
      const result = submitTestAttempt(paper.id, studentId, answers, startedAt, marked);
      if (result) {
        setSubmittedAttempt(result);
        try { localStorage.removeItem(storageKey); } catch {}
      } else {
        submittingRef.current = false;
      }
    } catch (e: any) {
      window.alert(e?.message || 'Could not submit exam. Please try again.');
      submittingRef.current = false;
    }
  };

  // Local autosave
  useEffect(() => {
    if (submittedAttempt) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ answers, marked, startedAt, expiresAt: session?.expiresAt, sessionId: session?.id })); } catch {}
  }, [answers, marked, startedAt, submittedAttempt, storageKey, session?.expiresAt, session?.id]);

  // Server autosave (debounced)
  useEffect(() => {
    if (submittedAttempt || !session?.id || session.status !== 'active') return;
    const payload = JSON.stringify({ answers, marked });
    if (payload === lastSavedPayloadRef.current) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        setSaving(true);
        await saveExamSession({ sessionId: session.id, answers, markedForReview: marked });
        lastSavedPayloadRef.current = payload;
      } catch {
        // ignore transient save errors; localStorage still has progress
      } finally {
        setSaving(false);
      }
    }, 1500);
    return () => { if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current); };
  }, [answers, marked, submittedAttempt, session?.id, session?.status]);

  // Countdown based on server session expiry when available
  useEffect(() => {
    if (submittedAttempt) return;
    if (loadingSession) return;
    const id = window.setInterval(() => {
      const expMs = session?.expiresAt ? new Date(session.expiresAt).getTime() : (new Date(startedAt).getTime() + paper.durationMinutes * 60 * 1000);
      const left = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [submittedAttempt, loadingSession, session?.expiresAt, startedAt, paper.durationMinutes]);

  useEffect(() => {
    if (secondsLeft === 0 && !submittedAttempt && !loadingSession && !sessionError) {
      handleSubmit(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, submittedAttempt, loadingSession, sessionError]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const activeQ = paperQuestions[currentIdx];

  const toggleMark = (qId: string) => {
    setMarked(prev => (prev.includes(qId) ? prev.filter(id => id !== qId) : [...prev, qId]));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[var(--fb-border)] w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--fb-border)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#1D1D1F] dark:text-white">{paper.title}</h2>
            <p className="text-[11px] text-slate-500">
              {paper.subject} • {paperQuestions.length} Questions • {paper.totalMarks} Marks
              {saving ? <span className="ml-2 text-amber-600">Saving...</span> : null}
              {session?.id ? <span className="ml-2 text-emerald-600">Session synced</span> : null}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {!submittedAttempt && (
              <div
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-1.5 ${
                  secondsLeft < 120
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </span>
              </div>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/[0.05] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {submittedAttempt ? (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
            <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200">
                    {submittedAttempt.status === 'graded' ? 'Test Graded!' : 'Test Submitted for Review'}
                  </h3>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300">
                    Correct: {submittedAttempt.correctCount ?? 0} • Wrong: {submittedAttempt.wrongCount ?? 0} • Unanswered:{' '}
                    {submittedAttempt.unansweredCount ?? 0}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-extrabold text-emerald-900 dark:text-emerald-200">
                  {submittedAttempt.score ?? 0} / {submittedAttempt.maxScore}
                </div>
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Score</div>
              </div>
            </div>

            {paper.showSolutionsAfterSubmit !== false && (
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Question-by-Question Review
                </h4>
                {paperQuestions.map((q, idx) => {
                  const userAns = submittedAttempt.answers[q.id] || '';
                  const isCorrect =
                    q.correctAnswer &&
                    userAns.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                  return (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-xl border border-[var(--fb-border)] space-y-1.5 text-xs"
                    >
                      <div className="font-semibold">
                        Q{idx + 1}. {q.prompt}
                      </div>
                      {q.promptHindi && <div lang="hi">{q.promptHindi}</div>}
                      <div className="flex flex-wrap gap-3 text-[11px]">
                        <span className={isCorrect ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                          Your Answer: {userAns || 'Unanswered'}
                        </span>
                        {q.correctAnswer && (
                          <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                            Correct: {q.correctAnswer}
                            {q.correctAnswerHindi ? <span lang="hi"> / {q.correctAnswerHindi}</span> : null}
                          </span>
                        )}
                      </div>
                      {q.solution && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-white/[0.03] p-2 rounded-lg">
                          <strong>Solution:</strong> {q.solution}
                          {q.solutionHindi ? <span lang="hi"> / {q.solutionHindi}</span> : null}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : loadingSession ? (
          <div className="p-8 text-center text-sm text-slate-500">Starting secure exam session...</div>
        ) : sessionError ? (
          <div className="p-8 text-center space-y-2">
            <h3 className="text-base font-bold text-[#202124] dark:text-[#E8EAED]">Unable to start exam</h3>
            <p className="text-sm text-[#5F6368]">{sessionError}</p>
          </div>
        ) : paperQuestions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            This test paper has no questions loaded yet.
          </div>
        ) : beforeStart ? (
          <div className="p-8 text-center space-y-2">
            <h3 className="text-base font-bold text-[#202124] dark:text-[#E8EAED]">Test has not started yet</h3>
            <p className="text-sm text-[#5F6368]">Scheduled start: {paper.scheduledStart ? new Date(paper.scheduledStart).toLocaleString() : '—'}</p>
            {paper.scheduledEnd && <p className="text-sm text-[#5F6368]">Scheduled end: {new Date(paper.scheduledEnd).toLocaleString()}</p>}
          </div>
        ) : (afterEnd && !existingAttempt) ? (
          <div className="p-8 text-center space-y-2">
            <h3 className="text-base font-bold text-[#202124] dark:text-[#E8EAED]">Test window has ended</h3>
            <p className="text-sm text-[#5F6368]">This test was scheduled until {paper.scheduledEnd ? new Date(paper.scheduledEnd).toLocaleString() : 'the deadline'}.</p>
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
            <div className="lg:col-span-8 p-5 sm:p-6 overflow-y-auto space-y-4 border-b lg:border-b-0 lg:border-r border-[var(--fb-border)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  Question {currentIdx + 1} of {paperQuestions.length}
                </span>
                <span className="text-[11px] text-slate-500">
                  +{activeQ.marks} marks {activeQ.negativeMarks ? `• -${activeQ.negativeMarks} negative` : ''}
                </span>
              </div>

              <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] leading-relaxed">
                {activeQ.prompt}
              </p>
              {activeQ.promptHindi && (
                <p className="text-sm font-semibold leading-relaxed" lang="hi">{activeQ.promptHindi}</p>
              )}

              {activeQ.type === 'mcq' && activeQ.options && (
                <div className="space-y-2">
                  {activeQ.options.map((opt, oIdx) => {
                    const selected = answers[activeQ.id] === opt;
                    return (
                      <label
                        key={oIdx}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-xs transition ${
                          selected
                            ? 'border-[#FFA000] bg-amber-50 dark:bg-amber-950/30 font-semibold'
                            : 'border-[var(--fb-border)] hover:bg-black/[0.02]'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${activeQ.id}`}
                          checked={selected}
                          onChange={() => setAnswers(prev => ({ ...prev, [activeQ.id]: opt }))}
                        />
                        <span>
                          <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                        </span>
                        {activeQ.optionsHindi?.[oIdx] && (
                          <span lang="hi">{activeQ.optionsHindi[oIdx]}</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}

              {activeQ.type === 'numerical' && (
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Enter Numerical Answer</label>
                  <input
                    type="text"
                    value={answers[activeQ.id] || ''}
                    onChange={e => setAnswers(prev => ({ ...prev, [activeQ.id]: e.target.value }))}
                    placeholder="e.g. 9.8"
                    className="w-full max-w-xs px-3 py-2 text-sm font-mono rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              )}

              {(activeQ.type === 'short_answer' || activeQ.type === 'long_answer') && (
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Your Answer</label>
                  <textarea
                    rows={activeQ.type === 'long_answer' ? 6 : 3}
                    value={answers[activeQ.id] || ''}
                    onChange={e => setAnswers(prev => ({ ...prev, [activeQ.id]: e.target.value }))}
                    placeholder="Write your response here..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[var(--fb-border)]">
                <div className="flex items-center gap-2">
                  <ConsoleButton
                    variant="secondary"
                    size="sm"
                    icon={<Flag className="w-3.5 h-3.5" />}
                    onClick={() => toggleMark(activeQ.id)}
                  >
                    {marked.includes(activeQ.id) ? 'Unmark Review' : 'Mark for Review'}
                  </ConsoleButton>
                  {answers[activeQ.id] && (
                    <button
                      type="button"
                      onClick={() =>
                        setAnswers(prev => {
                          const next = { ...prev };
                          delete next[activeQ.id];
                          return next;
                        })
                      }
                      className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <ConsoleButton
                    variant="secondary"
                    size="sm"
                    disabled={currentIdx === 0}
                    icon={<ArrowLeft className="w-3.5 h-3.5" />}
                    onClick={() => setCurrentIdx(i => Math.max(0, i - 1))}
                  >
                    Prev
                  </ConsoleButton>
                  <ConsoleButton
                    variant="secondary"
                    size="sm"
                    disabled={currentIdx === paperQuestions.length - 1}
                    icon={<ArrowRight className="w-3.5 h-3.5" />}
                    onClick={() => setCurrentIdx(i => Math.min(paperQuestions.length - 1, i + 1))}
                  >
                    Next
                  </ConsoleButton>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 p-4 sm:p-5 flex flex-col justify-between gap-4 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Question Palette
                </h4>
                <div className="grid grid-cols-5 gap-2">
                  {paperQuestions.map((q, idx) => {
                    const isAnswered = Boolean(answers[q.id]?.trim());
                    const isMarked = marked.includes(q.id);
                    const isCurrent = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-9 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          isCurrent ? 'ring-2 ring-[#FFA000] ' : ''
                        }${
                          isMarked
                            ? 'bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-900/40 dark:text-violet-200'
                            : isAnswered
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200'
                              : 'bg-white dark:bg-[#282A2C] text-slate-600 dark:text-slate-300 border-[var(--fb-border)]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              <ConsoleButton
                variant="primary"
                size="md"
                icon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => handleSubmit(false)}
                className="w-full justify-center"
              >
                Submit Test
              </ConsoleButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
