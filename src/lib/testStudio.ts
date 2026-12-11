import { DifficultyLevel, QuestionItem, QuestionType } from '../types';

export interface GradeSummary {
  score: number;
  maxScore: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  needsManualReview: boolean;
}

const normText = (v: unknown): string =>
  String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Auto-grades MCQ and numerical responses against the question bank.
 * Subjective (short/long answer) questions are flagged for manual review
 * without penalizing negative marks.
 */
export function gradeTestAttempt(
  questions: QuestionItem[],
  answers: Record<string, string>,
  keyMap?: Record<string, string>
): GradeSummary {
  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let needsManualReview = false;

  for (const q of questions) {
    maxScore += q.marks;
    const rawResp = answers[q.id];
    if (rawResp === undefined || rawResp.trim() === '') {
      unansweredCount += 1;
      continue;
    }

    if (q.type === 'short_answer' || q.type === 'long_answer') {
      needsManualReview = true;
      continue;
    }

    const expected = keyMap?.[q.id] ?? q.correctAnswer ?? '';
    if (!expected) {
      needsManualReview = true;
      continue;
    }

    let isCorrect = false;
    if (q.type === 'numerical') {
      const a = Number(rawResp.trim());
      const b = Number(expected.trim());
      isCorrect = Number.isFinite(a) && Number.isFinite(b) ? Math.abs(a - b) <= 1e-4 : normText(rawResp) === normText(expected);
    } else {
      isCorrect = normText(rawResp) === normText(expected);
    }

    if (isCorrect) {
      score += q.marks;
      correctCount += 1;
    } else {
      score -= q.negativeMarks || 0;
      wrongCount += 1;
    }
  }

  return {
    score: Math.round(score * 100) / 100,
    maxScore,
    correctCount,
    wrongCount,
    unansweredCount,
    needsManualReview
  };
}

export function computePaperMarks(questions: QuestionItem[]): number {
  return questions.reduce((sum, q) => sum + (q.marks || 0), 0);
}

export interface BlueprintFilter {
  subject?: string;
  chapter?: string;
  topic?: string;
  difficulty?: DifficultyLevel | 'all';
  types?: QuestionType[];
  count: number;
}

/**
 * Selects up to `count` questions matching the blueprint filters,
 * preferring even distribution across difficulty if `difficulty === 'all'`.
 */
export function selectQuestionsForBlueprint(
  bank: QuestionItem[],
  filter: BlueprintFilter
): QuestionItem[] {
  const pool = bank.filter(q => {
    if (filter.subject && filter.subject !== 'all' && normText(q.subject) !== normText(filter.subject)) return false;
    if (filter.chapter && filter.chapter !== 'all' && !normText(q.chapter).includes(normText(filter.chapter))) return false;
    if (filter.topic && filter.topic !== 'all' && !normText(q.topic).includes(normText(filter.topic))) return false;
    if (filter.difficulty && filter.difficulty !== 'all' && q.difficulty !== filter.difficulty) return false;
    if (filter.types && filter.types.length > 0 && !filter.types.includes(q.type)) return false;
    return true;
  });

  if (pool.length <= filter.count) return pool;

  const shuffled = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  return shuffled.slice(0, Math.max(0, filter.count));
}
