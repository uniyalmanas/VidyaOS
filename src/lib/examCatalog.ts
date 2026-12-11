export type ExamCategory = 'JEE_NEET' | 'UTTARAKHAND_GOVT' | 'GOVT_EXAMS' | 'BOARD_SCHOOL' | 'CUSTOM';

export interface ExamTemplate {
  id: string;
  category: ExamCategory;
  examName: string;
  label: string;
  subjects: string[];
  durationMinutes: number;
  totalMarks: number;
  mode: 'online' | 'offline' | 'both';
  instructions: string;
}

export const EXAM_CATALOG: ExamTemplate[] = [
  { id: 'jee-main-mock', category: 'JEE_NEET', examName: 'JEE Main', label: 'JEE Main Mock Test', subjects: ['Physics','Chemistry','Mathematics'], durationMinutes: 180, totalMarks: 300, mode: 'online', instructions: 'JEE Main pattern mock. Attempt all sections as instructed. Follow marking scheme (+4/-1 where applicable).' },
  { id: 'neet-mock', category: 'JEE_NEET', examName: 'NEET UG', label: 'NEET UG Mock Test', subjects: ['Physics','Chemistry','Biology'], durationMinutes: 200, totalMarks: 720, mode: 'online', instructions: 'NEET UG pattern mock. 180 questions total as per current pattern. Follow negative marking rules.' },
  { id: 'jee-advanced-pattern', category: 'JEE_NEET', examName: 'JEE Advanced', label: 'JEE Advanced Practice Test', subjects: ['Physics','Chemistry','Mathematics'], durationMinutes: 180, totalMarks: 180, mode: 'both', instructions: 'Advanced pattern practice. Read section instructions carefully before attempting.' },
  { id: 'ukssc-group-c', category: 'UTTARAKHAND_GOVT', examName: 'UKSSSC Group C', label: 'UKSSSC Group C Mock', subjects: ['General Hindi','General Knowledge','Uttarakhand GK'], durationMinutes: 120, totalMarks: 100, mode: 'both', instructions: 'UKSSSC Group C pattern practice test. Answer as per official exam instructions.' },
  { id: 'uksssc-patwari', category: 'UTTARAKHAND_GOVT', examName: 'UKSSSC Patwari/Lekhpal', label: 'Patwari/Lekhpal Mock Test', subjects: ['General Hindi','General Knowledge','Uttarakhand GK','Quantitative Aptitude','Reasoning'], durationMinutes: 120, totalMarks: 100, mode: 'both', instructions: 'Patwari/Lekhpal pattern mock. Focus on Uttarakhand GK and general aptitude.' },
  { id: 'ukpsc-prelims', category: 'UTTARAKHAND_GOVT', examName: 'UKPSC PCS', label: 'UKPSC PCS Prelims Mock', subjects: ['General Studies','Uttarakhand GK','CSAT'], durationMinutes: 120, totalMarks: 200, mode: 'both', instructions: 'UKPSC PCS prelims style mock. Practice GS + Uttarakhand-specific topics.' },
  { id: 'uk-police', category: 'UTTARAKHAND_GOVT', examName: 'Uttarakhand Police', label: 'UK Police Constable/SI Mock', subjects: ['General Knowledge','Uttarakhand GK','Reasoning','Mathematics','Hindi'], durationMinutes: 120, totalMarks: 100, mode: 'both', instructions: 'Uttarakhand Police exam pattern practice test.' },
  { id: 'ssc-mock', category: 'GOVT_EXAMS', examName: 'SSC', label: 'SSC Mock Test', subjects: ['Quantitative Aptitude','Reasoning','English','General Awareness'], durationMinutes: 60, totalMarks: 200, mode: 'online', instructions: 'SSC pattern mock test.' },
  { id: 'board-test', category: 'BOARD_SCHOOL', examName: 'Board/School', label: 'Board/School Test', subjects: ['Mathematics','Science','English'], durationMinutes: 60, totalMarks: 50, mode: 'both', instructions: 'All questions are compulsory. Read each question carefully before answering.' },
];

export const EXAM_CATEGORY_LABELS: Record<ExamCategory, string> = {
  JEE_NEET: 'JEE / NEET',
  UTTARAKHAND_GOVT: 'Uttarakhand Govt Exams',
  GOVT_EXAMS: 'Other Govt Exams',
  BOARD_SCHOOL: 'Board / School',
  CUSTOM: 'Custom',
};
