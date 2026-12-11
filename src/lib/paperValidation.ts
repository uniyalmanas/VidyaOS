import { QuestionItem, TestPaper } from '../types';

export interface PaperValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  summary: {
    totalQuestions: number;
    totalMarks: number;
    mcqCount: number;
    subjectiveCount: number;
    hasNegativeMarking: boolean;
  };
}

export function validatePaperDraft(input: {
  title: string;
  subject: string;
  durationMinutes: number;
  passingMarks: number;
  questions: QuestionItem[];
  scheduledStart?: string;
  scheduledEnd?: string;
}): PaperValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const title = input.title.trim();
  const subject = input.subject.trim();
  const questions = input.questions || [];

  if (!title) errors.push('Paper title is required.');
  if (!subject) errors.push('Subject is required.');
  if (questions.length === 0) errors.push('Select at least one question.');
  if (input.durationMinutes < 5 || input.durationMinutes > 600) errors.push('Duration must be between 5 and 600 minutes.');

  const ids = new Set<string>();
  let totalMarks = 0;
  let mcqCount = 0;
  let subjectiveCount = 0;
  let hasNegativeMarking = false;

  for (const q of questions) {
    if (ids.has(q.id)) errors.push(`Duplicate question selected: ${q.id}.`);
    ids.add(q.id);
    const marks = Number(q.marks || 0);
    if (marks <= 0) errors.push(`Question "${q.prompt.slice(0, 40)}..." must have marks > 0.`);
    totalMarks += marks;
    if ((q.negativeMarks || 0) < 0) errors.push(`Negative marks cannot be negative for "${q.prompt.slice(0, 40)}...".`);
    if ((q.negativeMarks || 0) > marks) warnings.push(`Negative marks exceed marks for "${q.prompt.slice(0, 30)}...".`);
    if ((q.negativeMarks || 0) > 0) hasNegativeMarking = true;

    if (q.type === 'mcq') {
      mcqCount++;
      const opts = (q.options || []).map(o => o.trim()).filter(Boolean);
      if (opts.length < 2) errors.push(`MCQ needs at least 2 options: "${q.prompt.slice(0, 40)}...".`);
      if (q.correctAnswer && !opts.includes(q.correctAnswer.trim()) && !opts.includes(q.correctAnswer)) {
        warnings.push(`MCQ correct answer not found in options: "${q.prompt.slice(0, 30)}...".`);
      }
    } else {
      subjectiveCount++;
      if (!q.correctAnswer && !q.solution) warnings.push(`Subjective question has no model answer/solution: "${q.prompt.slice(0, 30)}...".`);
    }
  }

  if (input.passingMarks < 0) errors.push('Passing marks cannot be negative.');
  if (input.passingMarks > totalMarks) errors.push('Passing marks cannot exceed total marks.');
  if (input.scheduledStart && input.scheduledEnd) {
    if (new Date(input.scheduledEnd).getTime() < new Date(input.scheduledStart).getTime()) {
      errors.push('Schedule end must be after schedule start.');
    }
  }
  if (totalMarks === 0 && questions.length > 0) errors.push('Total marks cannot be 0.');

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    summary: { totalQuestions: questions.length, totalMarks, mcqCount, subjectiveCount, hasNegativeMarking }
  };
}

export function paperFormatSummary(paper: Partial<TestPaper>, questionCount: number, totalMarks: number) {
  return [
    paper.examName ? `Exam: ${paper.examName}` : null,
    paper.subject ? `Subject: ${paper.subject}` : null,
    `Questions: ${questionCount}`,
    `Total Marks: ${totalMarks}`,
    `Duration: ${paper.durationMinutes || 0} min`,
    `Mode: ${paper.mode || 'offline'}`,
    paper.formatDocumentId ? 'Format reference attached' : 'No format reference',
  ].filter(Boolean).join(' | ');
}
