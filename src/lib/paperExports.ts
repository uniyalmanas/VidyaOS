import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { QuestionItem, TestPaper, TestPaperSection } from '../types';
import { getDifficultyTargets } from './paperBlueprint';

export type PaperSetLabel = 'Set A' | 'Set B' | 'Set C';

export interface PaperExportIdentity {
  name: string;
  logoUrl?: string;
  tagline?: string;
  address?: string;
  phone?: string;
  logoText?: string;
}

function hashSeed(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash) || 1;
}

function seededShuffle<T>(items: T[], seed: string): T[] {
  const result = [...items];
  let state = hashSeed(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    const swapIndex = state % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function generatePaperSet(
  sections: TestPaperSection[],
  questions: QuestionItem[],
  paperId: string,
  setLabel: PaperSetLabel
): { sections: TestPaperSection[]; questions: QuestionItem[] } {
  const setIndex = setLabel === 'Set A' ? 0 : setLabel === 'Set B' ? 1 : 2;
  const variedSections = sections.map(section => {
    const orderedIds = setLabel === 'Set A'
      ? [...section.questionIds]
      : seededShuffle(section.questionIds, `${paperId}_${setLabel}_${section.title}`);
    return { ...section, questionIds: orderedIds };
  });

  const variedQuestions = questions.map(question => {
    if (!question.options || question.options.length < 2) return question;
    if (setLabel === 'Set A') return question;
    const optionIndexes = seededShuffle(
      question.options.map((_, index) => index),
      `${paperId}_${setLabel}_${question.id}_${setIndex}`
    );
    return {
      ...question,
      options: optionIndexes.map(index => question.options![index]),
      optionsHindi: question.optionsHindi?.length === question.options.length
        ? optionIndexes.map(index => question.optionsHindi![index])
        : question.optionsHindi,
    };
  });

  return { sections: variedSections, questions: variedQuestions };
}

export function validateDifficultyMix(
  sectionQuestions: QuestionItem[],
  easyPercent: number | undefined,
  mediumPercent: number | undefined,
  hardPercent: number | undefined
): string[] {
  if ([easyPercent, mediumPercent, hardPercent].every(value => value === undefined)) return [];

  const values = [easyPercent || 0, mediumPercent || 0, hardPercent || 0];
  if (values.some(value => value < 0 || value > 100)) {
    return ['Difficulty percentages must each be between 0 and 100%.'];
  }
  if (values.reduce((sum, value) => sum + value, 0) !== 100) {
    return ['Easy, medium, and hard percentages must add up to 100%.'];
  }

  const count = sectionQuestions.length;
  if (count === 0) return ['No questions are assigned to this section.'];

  const expected = getDifficultyTargets(count, easyPercent || 0, mediumPercent || 0, hardPercent || 0);
  const actual = sectionQuestions.reduce(
    (totals, question) => {
      totals[question.difficulty] += 1;
      return totals;
    },
    { easy: 0, medium: 0, hard: 0 }
  );
  const mismatches = (['easy', 'medium', 'hard'] as const).filter(level => actual[level] !== expected[level]);
  if (mismatches.length > 0) {
    return [`Difficulty mix does not match. Expected ${expected.easy}/${expected.medium}/${expected.hard}, found ${actual.easy}/${actual.medium}/${actual.hard} (easy/medium/hard).`];
  }

  return [];
}

export async function downloadPaperDocx(
  paper: TestPaper,
  questions: QuestionItem[],
  identity: PaperExportIdentity,
  setLabel: PaperSetLabel,
  includeAnswerKey: boolean
): Promise<void> {
  let paperLayout: {
    includeCandidateDetails?: boolean;
    includeAnswerGrid?: boolean;
    visualStyle?: { headerText?: string; footerText?: string; watermarkText?: string };
  } | undefined;
  try {
    const analysedProfile = JSON.parse(paper.formatProfile || '{}')?.analysedProfile;
    paperLayout = {
      ...analysedProfile?.layout,
      visualStyle: analysedProfile?.visualStyle,
    };
  } catch {
    paperLayout = undefined;
  }

  let logoImage: ImageRun | undefined;
  if (identity.logoUrl) {
    const response = await fetch(identity.logoUrl);
    if (!response.ok) throw new Error('Could not load institute logo for the Word export.');
    const image = await createImageBitmap(await response.blob());
    const canvas = window.document.createElement('canvas');
    const scale = Math.min(1, 240 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare institute logo for Word export.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not encode institute logo.')), 'image/png');
    });
    logoImage = new ImageRun({
      data: new Uint8Array(await png.arrayBuffer()),
      type: 'png',
      transformation: { width: 72, height: 72 },
    });
  }

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.TITLE,
      children: [
        ...(logoImage ? [logoImage] : []),
        new TextRun({ text: identity.name.toUpperCase(), bold: true }),
      ],
    }),
  ];
  if (identity.tagline) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: identity.tagline, italics: true })] }));
  }
  if (identity.address || identity.phone) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: [identity.address, identity.phone].filter(Boolean).join(' · ') })],
    }));
  }
  if (paperLayout?.visualStyle?.headerText) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, text: paperLayout.visualStyle.headerText }));
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: paper.title, bold: true })],
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Subject: ${paper.subject}   ` }),
        new TextRun({ text: `Set: ${setLabel}   `, bold: true }),
        new TextRun({ text: `Time: ${paper.durationMinutes} min   ` }),
        new TextRun({ text: `Max Marks: ${paper.totalMarks}` }),
      ],
    }),
  );
  if (paper.instructions) {
    children.push(new Paragraph({ children: [new TextRun({ text: `Instructions: ${paper.instructions}`, italics: true })] }));
  }
  if (paperLayout?.includeCandidateDetails !== false) {
    children.push(new Paragraph({ text: 'Candidate Name: ______________________________    Roll No: __________________' }));
  }
  if (paperLayout?.visualStyle?.watermarkText) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: paperLayout.visualStyle.watermarkText, italics: true, color: 'B8B8B8' })],
    }));
  }

  const sections = paper.sections && paper.sections.length > 0
    ? paper.sections
    : [{ title: 'Questions', instructions: undefined, questionIds: paper.questionIds }];

  let questionNumber = 1;
  sections.forEach(section => {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun({ text: section.title.toUpperCase(), bold: true })],
    }));
    if (section.instructions) {
      children.push(new Paragraph({ children: [new TextRun({ text: section.instructions, italics: true })] }));
    }
    section.questionIds.forEach(questionId => {
      const question = questions.find(item => item.id === questionId);
      if (!question) return;
      children.push(new Paragraph({
        children: [
          new TextRun({ text: `Q${questionNumber}. ${question.prompt}`, bold: true }),
          new TextRun({ text: ` [${question.marks}m]` }),
        ],
        spacing: { after: 100 },
      }));
      if (question.promptHindi) {
        children.push(new Paragraph({
          children: [new TextRun({ text: question.promptHindi, bold: true })],
          spacing: { after: 100 },
        }));
      }
      question.options?.forEach((option, optionIndex) => {
        children.push(new Paragraph({
          children: [
            new TextRun({ text: `    (${String.fromCharCode(65 + optionIndex)}) ${option}` }),
            ...(question.optionsHindi?.[optionIndex]
              ? [new TextRun({ text: ` / ${question.optionsHindi[optionIndex]}` })]
              : []),
          ],
          spacing: { after: 40 },
        }));
      });
      questionNumber += 1;
    });
  });

  if (paperLayout?.includeAnswerGrid) {
    children.push(new Paragraph({
      heading: HeadingLevel.HEADING_2,
      pageBreakBefore: true,
      children: [new TextRun({ text: 'Answer Grid / उत्तर तालिका', bold: true })],
    }));
    let gridNumber = 1;
    sections.forEach(section => {
      section.questionIds.forEach(questionId => {
        const question = questions.find(item => item.id === questionId);
        if (question?.type === 'mcq') {
          children.push(new Paragraph({ text: `Q${gridNumber}:   ○ A   ○ B   ○ C   ○ D` }));
        }
        if (paperLayout?.visualStyle?.footerText) {
          children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: paperLayout.visualStyle.footerText, italics: true })],
          }));
        }
        gridNumber += 1;
      });
    });
  }

  if (includeAnswerKey) {
    children.push(new Paragraph({
      heading: HeadingLevel.HEADING_1,
      pageBreakBefore: true,
      children: [new TextRun({ text: `Answer Key & Solutions - ${setLabel}`, bold: true })],
    }));
    let answerNumber = 1;
    sections.forEach(section => {
      section.questionIds.forEach(questionId => {
        const question = questions.find(item => item.id === questionId);
        if (!question) return;
        children.push(new Paragraph({
          children: [
            new TextRun({ text: `Q${answerNumber}. `, bold: true }),
            new TextRun({ text: question.correctAnswer || 'Not provided' }),
            ...(question.correctAnswerHindi ? [new TextRun({ text: ` / ${question.correctAnswerHindi}` })] : []),
            ...(question.solution ? [new TextRun({ text: ` — ${question.solution}`, italics: true })] : []),
            ...(question.solutionHindi ? [new TextRun({ text: ` — ${question.solutionHindi}`, italics: true })] : []),
          ],
        }));
        answerNumber += 1;
      });
    });
  }

  const document = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: 11906,
            height: 16838,
          },
          margin: { top: 720, right: 720, bottom: 720, left: 720 },
        },
      },
      children,
    }],
  });
  const blob = await Packer.toBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  link.href = url;
  const fileBase = paper.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'question-paper';
  link.download = `${fileBase}-${setLabel.replace(/\s/g, '-')}.docx`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildAnswerKeyHtml(paper: TestPaper, questions: QuestionItem[]): string {
  const questionMap = new Map(questions.map(question => [question.id, question]));
  const orderedQuestions = paper.questionIds
    .map(id => questionMap.get(id))
    .filter((question): question is QuestionItem => Boolean(question));
  const meta = [
    paper.examName || paper.subject,
    paper.subject,
    `Marks: ${paper.totalMarks}`,
    `Duration: ${paper.durationMinutes} min`,
  ].filter(Boolean).map(escapeHtml).join(' • ');

  const questionHtml = orderedQuestions.map((question, index) => {
    const options = Array.isArray(question.options) && question.options.length > 0
      ? `<ol type="A">${question.options.map(option => `<li>${escapeHtml(option)}</li>`).join('')}</ol>`
      : '';
    const hindiPrompt = question.promptHindi
      ? `<div lang="hi" class="hindi">${escapeHtml(question.promptHindi)}</div>`
      : '';
    const answerHindi = question.correctAnswerHindi
      ? `<span lang="hi"> / ${escapeHtml(question.correctAnswerHindi)}</span>`
      : '';
    const solution = question.solution
      ? `<div class="sol"><strong>Solution:</strong> ${escapeHtml(question.solution)}</div>`
      : '';
    const solutionHindi = question.solutionHindi
      ? `<div class="sol" lang="hi"><strong>हल:</strong> ${escapeHtml(question.solutionHindi)}</div>`
      : '';
    return `<div class="q">
      <div><strong>Q${index + 1}.</strong> ${escapeHtml(question.prompt)} <em>(${escapeHtml(question.marks)} marks)</em></div>
      ${hindiPrompt}
      ${options}
      <div class="ans"><strong>Answer:</strong> ${escapeHtml(question.correctAnswer || '-')}${answerHindi}</div>
      ${solution}${solutionHindi}
    </div>`;
  }).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(paper.title)} — Answer Key</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #111; line-height: 1.45; }
    h1 { margin: 0 0 8px; font-size: 24px; }
    .meta { color: #555; margin-bottom: 16px; font-size: 13px; }
    .q { margin: 14px 0; padding: 12px; border: 1px solid #ddd; border-radius: 8px; page-break-inside: avoid; }
    .ans { color: #0a7a3a; margin-top: 6px; }
    .sol { color: #444; margin-top: 6px; font-size: 13px; }
    .hindi { margin-top: 4px; }
    ol { margin: 6px 0 0 18px; padding: 0; }
    @media print { body { padding: 0; } .q { break-inside: avoid; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(paper.title)}</h1>
  <div class="meta">${meta}</div>
  ${questionHtml || '<p>No questions available for this paper.</p>'}
</body>
</html>`;
}

export function downloadAnswerKeyHtml(paper: TestPaper, questions: QuestionItem[]): void {
  const blob = new Blob([buildAnswerKeyHtml(paper, questions)], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  const fileBase = (paper.title || 'paper').replace(/[^a-z0-9-_ ]/gi, '_').trim() || 'paper';
  link.href = url;
  link.download = `${fileBase}-answer-key.html`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
