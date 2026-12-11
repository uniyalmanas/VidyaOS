import {
  ExamFormatProfile,
  ExamFormatSection,
  QuestionItem,
  TestPaperSection,
} from '../types';

export interface BlueprintValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  sectionResults: Array<{
    sectionId: string;
    title: string;
    requiredCount: number;
    actualCount: number;
  }>;
}

export function getProfileTotalMarks(profile: ExamFormatProfile): number {
  return profile.sections.reduce(
    (total, section) => total + section.questionCount * section.marksPerQuestion,
    0
  );
}

export function getDifficultyTargets(
  count: number,
  easyPercent = 0,
  mediumPercent = 0,
  hardPercent = 0
): { easy: number; medium: number; hard: number } {
  const percentages = [
    { level: 'easy' as const, value: easyPercent },
    { level: 'medium' as const, value: mediumPercent },
    { level: 'hard' as const, value: hardPercent },
  ];
  const targets = { easy: 0, medium: 0, hard: 0 };
  const remainders = percentages.map(({ level, value }) => {
    const exact = count * value / 100;
    targets[level] = Math.floor(exact);
    return { level, remainder: exact - targets[level] };
  });
  let remaining = count - targets.easy - targets.medium - targets.hard;
  remainders.sort((a, b) => b.remainder - a.remainder);
  for (let index = 0; remaining > 0; index += 1, remaining -= 1) {
    targets[remainders[index % remainders.length].level] += 1;
  }
  return targets;
}

export function validatePaperBlueprint(
  profile: ExamFormatProfile,
  questions: QuestionItem[],
  sections: TestPaperSection[]
): BlueprintValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!profile.examName.trim()) errors.push('Exam name is required.');
  if (profile.durationMinutes < 1) errors.push('Duration must be at least 1 minute.');
  if (profile.sections.length === 0) errors.push('Add at least one section.');

  const ids = new Set<string>();
  for (const question of questions) {
    if (ids.has(question.id)) errors.push(`Duplicate question selected: ${question.id}.`);
    ids.add(question.id);
    if (question.marks <= 0) errors.push(`Question "${question.prompt.slice(0, 40)}..." must have marks greater than zero.`);
  }

  const calculatedMarks = questions.reduce((sum, question) => sum + question.marks, 0);
  const requiredMarks = getProfileTotalMarks(profile);
  const requiredCount = profile.sections.reduce((sum, section) => sum + section.questionCount, 0);

  if (questions.length !== requiredCount) {
    errors.push(`Blueprint requires ${requiredCount} questions, but ${questions.length} are selected.`);
  }
  if (calculatedMarks !== requiredMarks) {
    errors.push(`Blueprint requires ${requiredMarks} marks, but selected questions total ${calculatedMarks}.`);
  }

  const sectionResults = profile.sections.map(section => {
    const paperSection = sections.find(item => item.title === section.title);
    const actualCount = paperSection?.questionIds.length || 0;
    if (actualCount !== section.questionCount) {
      errors.push(`${section.title} requires ${section.questionCount} questions, but has ${actualCount}.`);
    }
    const sectionQuestions = paperSection?.questionIds
      .map(id => questions.find(question => question.id === id))
      .filter((question): question is QuestionItem => Boolean(question)) || [];
    const sectionMarks = sectionQuestions.reduce((sum, question) => sum + question.marks, 0);
    const requiredSectionMarks = section.questionCount * section.marksPerQuestion;
    if (sectionQuestions.length === section.questionCount && sectionMarks !== requiredSectionMarks) {
      errors.push(`${section.title} requires ${requiredSectionMarks} marks, but selected questions total ${sectionMarks}.`);
    }
    if (section.questionType !== 'mixed') {
      const wrongType = sectionQuestions.find(question => question.type !== section.questionType);
      if (wrongType) {
        errors.push(`${section.title} requires ${section.questionType} questions, but includes ${wrongType.type}.`);
      }
    }
    return {
      sectionId: section.id,
      title: section.title,
      requiredCount: section.questionCount,
      actualCount,
    };
  });

  for (const section of profile.sections) {
    if (section.questionCount < 1) errors.push(`${section.title}: question count must be at least 1.`);
    if (section.marksPerQuestion <= 0) errors.push(`${section.title}: marks per question must be greater than 0.`);
    if (section.negativeMarks < 0) errors.push(`${section.title}: negative marks cannot be negative.`);
  }

  if (profile.sections.length === 1) {
    warnings.push('The paper has only one section. Verify that this matches the official exam pattern.');
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    sectionResults,
  };
}

export function assignQuestionsToBlueprint(
  profile: ExamFormatProfile,
  questions: QuestionItem[]
): TestPaperSection[] {
  const used = new Set<string>();

  return profile.sections.map(section => {
    const candidates = questions.filter(question => {
      if (used.has(question.id)) return false;
      if (section.subject && question.subject.toLowerCase() !== section.subject.toLowerCase()) return false;
      if (section.questionType !== 'mixed' && question.type !== section.questionType) return false;
      return true;
    });

    let chosen: QuestionItem[] = [];
    const easyPercent = section.easyPercent;
    const mediumPercent = section.mediumPercent;
    const hardPercent = section.hardPercent;
    const mixDefined = easyPercent !== undefined || mediumPercent !== undefined || hardPercent !== undefined;

    if (mixDefined) {
      const targets = getDifficultyTargets(
        section.questionCount,
        easyPercent || 0,
        mediumPercent || 0,
        hardPercent || 0
      );
      (['easy', 'medium', 'hard'] as const).forEach(difficulty => {
        const needed = targets[difficulty];
        const picked = candidates
          .filter(question => !used.has(question.id) && question.difficulty === difficulty)
          .filter(question => !chosen.some(item => item.id === question.id))
          .slice(0, needed);
        chosen.push(...picked);
      });
    }

    if (chosen.length < section.questionCount) {
      const fallback = candidates
        .filter(question => !chosen.some(item => item.id === question.id))
        .slice(0, section.questionCount - chosen.length);
      chosen.push(...fallback);
    }
    chosen.forEach(question => used.add(question.id));

    return {
      title: section.title,
      instructions: section.instructions,
      questionIds: chosen.map(question => question.id),
    };
  });
}
