import { ExamFormatProfile, QuestionItem } from '../types';

export function createDemoQuestionSamples(
  branchId: string,
  teacherId: string
): Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>[] {
  const questions: Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>[] = [
    {
      branchId,
      subject: 'Physics',
      classGrade: 'Class 12',
      board: 'CBSE',
      chapter: 'Kinematics',
      topic: 'Kinematics',
      type: 'mcq',
      difficulty: 'medium',
      prompt: 'A body starts from rest and accelerates uniformly at 2 m/s² for 5 s. What is the final velocity?',
      options: ['5 m/s', '10 m/s', '15 m/s', '20 m/s'],
      correctAnswer: '10 m/s',
      solution: 'v = u + at = 0 + 2×5 = 10 m/s.',
      marks: 4,
      negativeMarks: 1,
      sourceType: 'demo_sample',
      createdByTeacherId: teacherId,
    },
    {
      branchId,
      subject: 'Chemistry',
      classGrade: 'Class 12',
      board: 'CBSE',
      chapter: 'Mole Concept',
      topic: 'Mole Concept',
      type: 'mcq',
      difficulty: 'easy',
      prompt: 'How many moles are present in 18 g of water (H₂O)?',
      options: ['0.5', '1', '2', '18'],
      correctAnswer: '1',
      solution: 'The molar mass of water is 18 g/mol, so 18 g is 1 mole.',
      marks: 4,
      negativeMarks: 1,
      sourceType: 'demo_sample',
      createdByTeacherId: teacherId,
    },
    {
      branchId,
      subject: 'General Knowledge',
      classGrade: 'General',
      board: 'CBSE',
      chapter: 'Uttarakhand GK',
      topic: 'Uttarakhand GK',
      type: 'mcq',
      difficulty: 'easy',
      prompt: 'Which city is the winter capital of Uttarakhand?',
      options: ['Nainital', 'Dehradun', 'Haridwar', 'Haldwani'],
      correctAnswer: 'Dehradun',
      solution: 'Dehradun is the winter capital of Uttarakhand.',
      marks: 2,
      negativeMarks: 0,
      sourceType: 'demo_sample',
      createdByTeacherId: teacherId,
    },
    {
      branchId,
      subject: 'Reasoning',
      classGrade: 'General',
      board: 'CBSE',
      chapter: 'Number Series',
      topic: 'Number Series',
      type: 'mcq',
      difficulty: 'medium',
      prompt: 'Find the next number: 2, 6, 12, 20, ?',
      options: ['28', '30', '32', '24'],
      correctAnswer: '30',
      solution: 'The differences are +4, +6, +8, and +10; the next number is 30.',
      marks: 2,
      negativeMarks: 0,
      sourceType: 'demo_sample',
      createdByTeacherId: teacherId,
    },
  ];

  return questions;
}

export function createDemoExamFormatProfile(
  orgId: string,
  teacherId: string,
  now = new Date().toISOString()
): ExamFormatProfile {
  return {
    id: `format_demo_${Date.now()}`,
    orgId,
    examName: 'Illustrative Sample Exam',
    sourceTitle: 'Local showcase sample — not analyzed from an institute paper',
    durationMinutes: 30,
    totalMarks: 12,
    passingMarks: 4,
    sections: [{
      id: 'section_a',
      title: 'Section A — Objective',
      instructions: 'Choose the best answer for each question.',
      questionCount: 4,
      questionType: 'mixed',
      marksPerQuestion: 3,
      negativeMarks: 0,
    }],
    layout: {
      pageSize: 'A4',
      language: 'English',
      columns: 1,
      includeCandidateDetails: true,
      includeAnswerGrid: true,
      instructionsPosition: 'top',
    },
    visualStyle: {
      headerAlignment: 'center',
      logoPlacement: 'left',
      headerText: 'Institute Name — Sample Examination',
      footerText: 'Illustrative demo format; verify the official exam pattern.',
      watermarkText: 'SAMPLE',
      layoutNotes: 'This example was not analyzed from an uploaded paper.',
    },
    instructions: ['All questions are compulsory.', 'This is an illustrative sample format.'],
    status: 'draft',
    version: 1,
    createdBy: teacherId,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDemoScanMarkdown(): string {
  return [
    'LOCAL SHOWCASE SAMPLE',
    'This text was not extracted from an uploaded file.',
    '',
    'Q1. A body starts from rest and accelerates uniformly at 2 m/s² for 5 s. What is the final velocity?',
    'A) 5 m/s  B) 10 m/s  C) 15 m/s  D) 20 m/s',
    '',
    'Q2. How many moles are present in 18 g of water (H₂O)?',
    'A) 0.5  B) 1  C) 2  D) 18',
  ].join('\n');
}

export function createDemoRevisionPreview(): Partial<QuestionItem> {
  return {
    prompt: 'An object starts from rest and accelerates uniformly at 2 m/s² for 5 seconds. What is its final speed?',
    options: ['5 m/s', '10 m/s', '15 m/s', '20 m/s'],
    correctAnswer: '10 m/s',
    solution: 'Using v = u + at: v = 0 + (2 × 5) = 10 m/s.',
    type: 'mcq',
    difficulty: 'medium',
    marks: 4,
    negativeMarks: 1,
  };
}
