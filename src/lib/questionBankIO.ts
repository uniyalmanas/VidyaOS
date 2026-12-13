import { DifficultyLevel, IndianBoard, QuestionItem, QuestionType } from '../types';

const MAX_IMPORT_ROWS = 500;
const QUESTION_TYPES: QuestionType[] = ['mcq', 'numerical', 'short_answer', 'long_answer'];
const DIFFICULTY_LEVELS: DifficultyLevel[] = ['easy', 'medium', 'hard'];
const OPTION_LIMIT = 10;

export interface QuestionImportContext {
  orgId: string;
  branchId: string;
  createdByTeacherId: string;
}

export interface QuestionImportResult {
  questions: QuestionItem[];
  errors: string[];
  warnings: string[];
}

const CSV_HEADERS = [
  'subject',
  'classGrade',
  'board',
  'chapter',
  'topic',
  'type',
  'difficulty',
  'marks',
  'negativeMarks',
  'prompt',
  'promptHindi',
  'option1',
  'option2',
  'option3',
  'option4',
  'option5',
  'option6',
  'option7',
  'option8',
  'option9',
  'option10',
  'optionHindi1',
  'optionHindi2',
  'optionHindi3',
  'optionHindi4',
  'optionHindi5',
  'optionHindi6',
  'optionHindi7',
  'optionHindi8',
  'optionHindi9',
  'optionHindi10',
  'correctAnswer',
  'correctAnswerHindi',
  'solution',
  'solutionHindi',
  'imageUrl',
] as const;

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function questionsToCsv(questions: QuestionItem[]): string {
  const lines = [CSV_HEADERS.join(',')];
  for (const question of questions) {
    const options = Array.isArray(question.options) ? question.options : [];
    const optionsHindi = Array.isArray(question.optionsHindi) ? question.optionsHindi : [];
    const row = [
      question.subject,
      question.classGrade,
      question.board,
      question.chapter,
      question.topic,
      question.type,
      question.difficulty,
      question.marks,
      question.negativeMarks ?? 0,
      question.prompt,
      question.promptHindi || '',
      ...Array.from({ length: OPTION_LIMIT }, (_, index) => options[index] || ''),
      ...Array.from({ length: OPTION_LIMIT }, (_, index) => optionsHindi[index] || ''),
      question.correctAnswer || '',
      question.correctAnswerHindi || '',
      question.solution || '',
      question.solutionHindi || '',
      question.imageUrl || '',
    ];
    lines.push(row.map(csvCell).join(','));
  }
  return lines.join('\n');
}

function normalizeKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter(columns => columns.some(column => column.trim() !== ''));
}

function valueFor(source: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const normalized = normalizeKey(key);
    const match = Object.keys(source).find(candidate => normalizeKey(candidate) === normalized);
    if (match === undefined) continue;
    const value = source[match];
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      const text = value.map(item => String(item ?? '').trim()).filter(Boolean).join(' | ');
      if (text) return text;
      continue;
    }
    const text = String(value).trim();
    if (text) return text;
  }
  return '';
}

function splitOptions(raw: string, limit = OPTION_LIMIT): string[] {
  if (!raw) return [];
  return raw
    .split(/\s*\|\s*|\s*;\s*|\n/)
    .map(option => option.trim())
    .filter(Boolean)
    .slice(0, limit);
}

function normalizeType(raw: string): QuestionType | null {
  const value = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!value) return null;
  if (QUESTION_TYPES.includes(value as QuestionType)) return value as QuestionType;
  if (value === 'objective' || value === 'multiple_choice') return 'mcq';
  if (value === 'numeric' || value === 'number') return 'numerical';
  if (value === 'short' || value === 'subjective' || value === 'descriptive') return 'short_answer';
  if (value === 'long' || value === 'essay') return 'long_answer';
  return null;
}

function normalizeDifficulty(raw: string): DifficultyLevel | null {
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  if (DIFFICULTY_LEVELS.includes(value as DifficultyLevel)) return value as DifficultyLevel;
  if (value.startsWith('e')) return 'easy';
  if (value.startsWith('m')) return 'medium';
  if (value.startsWith('h')) return 'hard';
  return null;
}

function parseNumber(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.+-]/g, '');
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function buildQuestion(
  source: Record<string, unknown>,
  rowLabel: string,
  context: QuestionImportContext,
  index: number,
  errors: string[],
  warnings: string[]
): QuestionItem | null {
  const prompt = valueFor(source, 'prompt', 'question', 'questionText', 'questionPrompt');
  if (!prompt) {
    errors.push(`${rowLabel}: question prompt is required.`);
    return null;
  }

  const subject = valueFor(source, 'subject') || 'General';
  const classGrade = valueFor(source, 'classGrade', 'class', 'grade') || 'General';
  const board = valueFor(source, 'board') || 'CBSE';
  const chapter = valueFor(source, 'chapter') || 'General';
  const topic = valueFor(source, 'topic') || 'General';
  if (!valueFor(source, 'subject')) warnings.push(`${rowLabel}: subject missing, defaulted to "General".`);
  if (!valueFor(source, 'chapter')) warnings.push(`${rowLabel}: chapter missing, defaulted to "General".`);
  if (!valueFor(source, 'topic')) warnings.push(`${rowLabel}: topic missing, defaulted to "General".`);

  const options: string[] = [];
  for (let optionIndex = 1; optionIndex <= OPTION_LIMIT; optionIndex += 1) {
    const option = valueFor(source, `option${optionIndex}`);
    if (option) options.push(option);
  }
  if (options.length === 0) {
    options.push(...splitOptions(valueFor(source, 'options')));
  }
  const uniqueOptions = options.filter((option, optionIndex) => options.indexOf(option) === optionIndex);

  const optionsHindi: string[] = [];
  for (let optionIndex = 1; optionIndex <= OPTION_LIMIT; optionIndex += 1) {
    const option = valueFor(source, `optionHindi${optionIndex}`);
    if (option) optionsHindi.push(option);
  }
  if (optionsHindi.length === 0) {
    optionsHindi.push(...splitOptions(valueFor(source, 'optionsHindi')));
  }

  const rawType = valueFor(source, 'type', 'questionType');
  const type = normalizeType(rawType) || (uniqueOptions.length > 0 ? 'mcq' : 'short_answer');
  if (rawType && !normalizeType(rawType)) {
    warnings.push(`${rowLabel}: unknown question type "${rawType}", inferred "${type}".`);
  }

  const rawDifficulty = valueFor(source, 'difficulty', 'level');
  const difficulty = normalizeDifficulty(rawDifficulty) || 'medium';
  if (rawDifficulty && !normalizeDifficulty(rawDifficulty)) {
    warnings.push(`${rowLabel}: unknown difficulty "${rawDifficulty}", defaulted to "medium".`);
  }

  const rawMarks = parseNumber(valueFor(source, 'marks', 'mark'));
  let marks = rawMarks ?? 1;
  if (rawMarks === null) warnings.push(`${rowLabel}: marks missing, defaulted to 1.`);
  if (marks <= 0) {
    errors.push(`${rowLabel}: marks must be greater than zero.`);
    return null;
  }
  if (marks > 1000) {
    errors.push(`${rowLabel}: marks cannot exceed 1000.`);
    return null;
  }
  marks = Math.round(marks * 100) / 100;

  const rawNegative = parseNumber(valueFor(source, 'negativeMarks', 'negativeMarking', 'penalty'));
  let negativeMarks = rawNegative ?? 0;
  if (negativeMarks < 0) {
    warnings.push(`${rowLabel}: negative marks cannot be negative, set to 0.`);
    negativeMarks = 0;
  }
  if (negativeMarks > 1000) {
    warnings.push(`${rowLabel}: negative marks cannot exceed 1000, clamped.`);
    negativeMarks = 1000;
  }
  if (negativeMarks > marks) {
    warnings.push(`${rowLabel}: negative marks exceed the question marks.`);
  }

  const correctAnswer = valueFor(source, 'correctAnswer', 'answer', 'key', 'correctOption');
  const solution = valueFor(source, 'solution', 'explanation', 'modelAnswer');

  if (type === 'mcq') {
    if (uniqueOptions.length < 2) {
      errors.push(`${rowLabel}: MCQ needs at least two options.`);
      return null;
    }
    if (!correctAnswer) {
      errors.push(`${rowLabel}: MCQ correct answer is required.`);
      return null;
    }
    if (!uniqueOptions.includes(correctAnswer)) {
      errors.push(`${rowLabel}: correct answer must match one of the options.`);
      return null;
    }
  } else if (!correctAnswer && !solution) {
    warnings.push(`${rowLabel}: no correct answer or solution provided.`);
  }

  return {
    id: `q-imp-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    orgId: context.orgId,
    branchId: context.branchId,
    subject: subject.slice(0, 100),
    classGrade: classGrade.slice(0, 60),
    board: board.slice(0, 60) as IndianBoard,
    chapter: chapter.slice(0, 200),
    topic: topic.slice(0, 200),
    type,
    difficulty,
    prompt: prompt.slice(0, 10000),
    promptHindi: valueFor(source, 'promptHindi', 'hindiPrompt', 'questionHindi').slice(0, 10000) || undefined,
    options: type === 'mcq' ? uniqueOptions : undefined,
    optionsHindi: type === 'mcq' && optionsHindi.length > 0 ? optionsHindi.slice(0, OPTION_LIMIT) : undefined,
    correctAnswer: correctAnswer || undefined,
    correctAnswerHindi: valueFor(source, 'correctAnswerHindi', 'answerHindi').slice(0, 2000) || undefined,
    solution: solution.slice(0, 10000) || undefined,
    solutionHindi: valueFor(source, 'solutionHindi', 'explanationHindi').slice(0, 10000) || undefined,
    marks,
    negativeMarks,
    imageUrl: valueFor(source, 'imageUrl', 'image').slice(0, 2048) || undefined,
    sourceType: 'manual',
    createdByTeacherId: context.createdByTeacherId.slice(0, 128),
    createdAt: new Date().toISOString(),
  };
}

function rowsFromJson(text: string): Record<string, unknown>[] | null {
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed.filter(item => item && typeof item === 'object') as Record<string, unknown>[];
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as any).questions)) {
      return ((parsed as any).questions as unknown[]).filter(item => item && typeof item === 'object') as Record<string, unknown>[];
    }
  } catch {
    return null;
  }
  return null;
}

function rowsFromCsv(text: string): Record<string, unknown>[] {
  const rows = parseCsvRows(text);
  if (rows.length < 2) return [];
  const headers = rows[0].map(header => header.trim());
  return rows.slice(1).map(columns => {
    const record: Record<string, unknown> = {};
    headers.forEach((header, index) => {
      if (header) record[header] = columns[index] ?? '';
    });
    return record;
  });
}

export function parseQuestionImport(text: string, context: QuestionImportContext): QuestionImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { questions: [], errors: ['The selected file is empty.'], warnings };
  }

  const jsonRows = trimmed.startsWith('[') || trimmed.startsWith('{') ? rowsFromJson(trimmed) : null;
  const rows = jsonRows ?? rowsFromCsv(trimmed);
  if (!rows || rows.length === 0) {
    return { questions: [], errors: ['No question rows found. Use the exported CSV format or a JSON array of questions.'], warnings };
  }
  if (!jsonRows && rows.length > 0) {
    const firstRowKeys = Object.keys(rows[0]).map(normalizeKey);
    if (!firstRowKeys.includes('prompt') && !firstRowKeys.includes('question') && !firstRowKeys.includes('questiontext')) {
      return { questions: [], errors: ['CSV is missing a question header (prompt or question).'], warnings };
    }
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    return { questions: [], errors: [`Import is limited to ${MAX_IMPORT_ROWS} questions at a time. Split the file and try again.`], warnings };
  }

  const questions: QuestionItem[] = [];
  rows.forEach((row, index) => {
    const rowLabel = `Row ${index + (jsonRows ? 1 : 2)}`;
    const question = buildQuestion(row, rowLabel, context, index, errors, warnings);
    if (question) questions.push(question);
  });

  return { questions, errors, warnings };
}
