import assert from 'node:assert/strict';
import { computePaperMarks, gradeTestAttempt, selectQuestionsForBlueprint } from './src/lib/testStudio';
import { QuestionItem } from './src/types';
import { assignQuestionsToBlueprint, getDifficultyTargets, validatePaperBlueprint } from './src/lib/paperBlueprint';
import { generatePaperSet, validateDifficultyMix } from './src/lib/paperExports';
import { createDemoExamFormatProfile, createDemoQuestionSamples, createDemoRevisionPreview, createDemoScanMarkdown } from './src/lib/testStudioDemo';
import { parseQuestionImport, questionsToCsv } from './src/lib/questionBankIO';

const sampleQuestions: QuestionItem[] = [
  {
    id: 'q1',
    orgId: 'org-1',
    branchId: 'b1',
    subject: 'Physics',
    classGrade: 'Class 12',
    board: 'CBSE',
    chapter: 'Electrostatics',
    topic: "Gauss's Law",
    type: 'mcq',
    difficulty: 'easy',
    prompt: 'SI unit of electric flux?',
    options: ['N·m²/C', 'N/C', 'V/m', 'C/m²'],
    correctAnswer: 'N·m²/C',
    marks: 4,
    negativeMarks: 1,
    sourceType: 'manual',
    createdByTeacherId: 't1',
    createdAt: '2026-12-02T00:00:00Z'
  },
  {
    id: 'q2',
    orgId: 'org-1',
    branchId: 'b1',
    subject: 'Physics',
    classGrade: 'Class 12',
    board: 'CBSE',
    chapter: 'Electrostatics',
    topic: 'Capacitance',
    type: 'numerical',
    difficulty: 'medium',
    prompt: 'Equivalent capacitance of two 4uF capacitors in series (uF)?',
    correctAnswer: '2',
    marks: 4,
    negativeMarks: 0,
    sourceType: 'ai_generated',
    createdByTeacherId: 't1',
    createdAt: '2026-12-02T00:00:00Z'
  },
  {
    id: 'q3',
    orgId: 'org-1',
    branchId: 'b1',
    subject: 'Physics',
    classGrade: 'Class 12',
    board: 'CBSE',
    chapter: 'Current Electricity',
    topic: "Ohm's Law",
    type: 'mcq',
    difficulty: 'hard',
    prompt: 'Dimension of resistance?',
    options: ['[ML²T⁻³A⁻²]', '[MLT⁻²A⁻¹]', '[ML²T⁻²A⁻²]', '[MLT⁻³A⁻²]'],
    correctAnswer: '[ML²T⁻³A⁻²]',
    marks: 4,
    negativeMarks: 1,
    sourceType: 'manual',
    createdByTeacherId: 't1',
    createdAt: '2026-12-02T00:00:00Z'
  }
];

// 1. Total marks
assert.equal(computePaperMarks(sampleQuestions), 12);

// 2. Grading: 1 correct (4), 1 wrong with -1 neg (-1), 1 unanswered (0) => 3/12
const summary1 = gradeTestAttempt(sampleQuestions, {
  q1: 'N·m²/C',
  q3: '[MLT⁻²A⁻¹]'
});
assert.equal(summary1.score, 3);
assert.equal(summary1.maxScore, 12);
assert.equal(summary1.correctCount, 1);
assert.equal(summary1.wrongCount, 1);
assert.equal(summary1.unansweredCount, 1);
assert.equal(summary1.needsManualReview, false);

// 3. Numerical tolerance
const summary2 = gradeTestAttempt(sampleQuestions, {
  q1: 'N·m²/C',
  q2: '2.0000',
  q3: '[ML²T⁻³A⁻²]'
});
assert.equal(summary2.score, 12);
assert.equal(summary2.correctCount, 3);

// 4. Blueprint selection
const picked = selectQuestionsForBlueprint(sampleQuestions, {
  subject: 'Physics',
  chapter: 'Electrostatics',
  count: 5
});
assert.equal(picked.length, 2);

const blueprintProfile = {
  id: 'format-q1',
  orgId: 'org-1',
  examName: 'Physics Mock',
  durationMinutes: 60,
  totalMarks: 12,
  sections: [
    { id: 'mcq', title: 'Section A', questionCount: 2, questionType: 'mcq' as const, marksPerQuestion: 4, negativeMarks: 1 },
    { id: 'numerical', title: 'Section B', questionCount: 1, questionType: 'numerical' as const, marksPerQuestion: 4, negativeMarks: 0 },
  ],
  layout: {
    pageSize: 'A4' as const,
    language: 'English' as const,
    columns: 1 as const,
    includeCandidateDetails: true,
    includeAnswerGrid: false,
    instructionsPosition: 'top' as const,
  },
  instructions: ['Attempt all questions.'],
  status: 'approved' as const,
  version: 1,
  createdBy: 't1',
  createdAt: '2026-12-02T00:00:00Z',
  updatedAt: '2026-12-02T00:00:00Z',
};
const blueprintSections = assignQuestionsToBlueprint(blueprintProfile, sampleQuestions);
const blueprintResult = validatePaperBlueprint(blueprintProfile, sampleQuestions, blueprintSections);
assert.equal(blueprintResult.ok, true);
assert.equal(blueprintSections[0].questionIds.length, 2);
assert.equal(blueprintSections[1].questionIds.length, 1);

const setVariant = generatePaperSet(blueprintSections, sampleQuestions, 'paper-q1', 'Set B');
assert.equal(setVariant.sections[0].questionIds.length, 2);
assert.equal(setVariant.sections[1].questionIds.length, 1);
const sourceCorrectOptionIndex = sampleQuestions[0].options!.indexOf(sampleQuestions[0].correctAnswer!);
const variantQuestion = setVariant.questions.find(question => question.id === sampleQuestions[0].id)!;
assert.equal(variantQuestion.options![variantQuestion.options!.indexOf(variantQuestion.correctAnswer!)], sampleQuestions[0].options![sourceCorrectOptionIndex]);
assert.equal(validateDifficultyMix([sampleQuestions[0], sampleQuestions[1]], 50, 50, 0).length, 0);
assert.equal(validateDifficultyMix([sampleQuestions[0]], 100, 0, 0).length, 0);
assert.deepEqual(getDifficultyTargets(3, 25, 25, 50), { easy: 1, medium: 1, hard: 1 });

const bilingualQuestion: QuestionItem = {
  ...sampleQuestions[0],
  promptHindi: 'विद्युत फ्लक्स की SI इकाई क्या है?',
  optionsHindi: ['न्यूटन मीटर² प्रति कूलॉम', 'न्यूटन प्रति कूलॉम', 'वोल्ट प्रति मीटर', 'कूलॉम प्रति मीटर²'],
  correctAnswerHindi: 'न्यूटन मीटर² प्रति कूलॉम',
};
const bilingualSet = generatePaperSet(
  [{ title: 'Section A', questionIds: [bilingualQuestion.id] }],
  [bilingualQuestion],
  'paper-q1',
  'Set C'
).questions[0];
const bilingualCorrectIndex = bilingualSet.options!.indexOf(bilingualSet.correctAnswer!);
assert.equal(bilingualSet.optionsHindi![bilingualCorrectIndex], bilingualSet.correctAnswerHindi);

const demoQuestions = createDemoQuestionSamples('branch-1', 'teacher-1');
assert.equal(demoQuestions.length, 4);
assert.ok(demoQuestions.every(question => question.sourceType === 'demo_sample'));
const demoFormat = createDemoExamFormatProfile('org-1', 'teacher-1');
assert.equal(demoFormat.status, 'draft');
assert.match(demoFormat.sourceTitle || '', /not analyzed from an institute paper/i);
assert.match(createDemoScanMarkdown(), /not extracted from an uploaded file/i);
assert.match(createDemoRevisionPreview().prompt || '', /object starts from rest/i);

// 5. Question bank CSV round-trip
const bankCsv = questionsToCsv(sampleQuestions);
const importedBank = parseQuestionImport(bankCsv, { orgId: 'org-1', branchId: 'b1', createdByTeacherId: 't1' });
assert.equal(importedBank.errors.length, 0);
assert.equal(importedBank.questions.length, sampleQuestions.length);
assert.equal(importedBank.questions[0].prompt, sampleQuestions[0].prompt);
assert.deepEqual(importedBank.questions[0].options, sampleQuestions[0].options);
assert.equal(importedBank.questions[1].correctAnswer, sampleQuestions[1].correctAnswer);

// 6. Question bank JSON import + validation
const jsonImport = parseQuestionImport(JSON.stringify([{
  prompt: '2 + 2 = ?',
  subject: 'Mathematics',
  classGrade: 'Class 10',
  board: 'CBSE',
  chapter: 'Arithmetic',
  topic: 'Addition',
  type: 'numerical',
  marks: 2,
  correctAnswer: '4',
}]), { orgId: 'org-1', branchId: 'b1', createdByTeacherId: 't1' });
assert.equal(jsonImport.errors.length, 0);
assert.equal(jsonImport.questions.length, 1);
assert.equal(jsonImport.questions[0].type, 'numerical');

const invalidMcq = parseQuestionImport(JSON.stringify([{
  prompt: 'Broken MCQ',
  subject: 'Mathematics',
  classGrade: 'Class 10',
  board: 'CBSE',
  chapter: 'Arithmetic',
  topic: 'Addition',
  type: 'mcq',
  marks: 1,
  options: ['A', 'B'],
  correctAnswer: 'C',
}]), { orgId: 'org-1', branchId: 'b1', createdByTeacherId: 't1' });
assert.ok(invalidMcq.errors.length > 0);

console.log('test-test-studio.ts: all assertions passed!');
