import React, { useEffect } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardCheck,
  Download,
  FileText,
  IndianRupee,
  Languages,
  MessageSquareText,
  Users
} from 'lucide-react';
import { UserRole } from '../../types';
import { getVisualAsset, VisualAssetKey } from '../../lib/visualAssets';
import { VidyaLogo } from '../ui';

export type PublicProductPageVariant = 'learners' | 'institutes' | 'exam-paper-studio';

interface PublicProductPageProps {
  page: PublicProductPageVariant;
  onSelectRole: (role: UserRole) => void;
  onOpenPaperStudio: () => void;
  onOpenLogin: () => void;
  onEnterApp: () => void;
  onOpenRegister?: () => void;
}

interface ProductFeature {
  icon: React.ElementType;
  title: string;
  description: string;
}

interface ProductPageContent {
  eyebrow: string;
  title: string;
  description: string;
  image: VisualAssetKey;
  imageAlt: string;
  imageCaption: string;
  sectionTitle: string;
  sectionDescription: string;
  note: string;
  features: ProductFeature[];
  primaryLabel: string;
  secondaryLabel?: string;
}

const content: Record<PublicProductPageVariant, ProductPageContent> = {
  learners: {
    eyebrow: 'For learners',
    title: 'Your institute’s classes, tests and progress—together.',
    description:
      'VidyaOS gives you one place to keep up with the learning your coaching institute shares: class schedules, homework, institute tests, results and study materials.',
    image: 'student-focus',
    imageAlt: 'A learner working through written study material',
    imageCaption: 'Your institute’s learning, organized in one place',
    sectionTitle: 'Stay connected to your coaching',
    sectionDescription:
      'Your institute provides the classes and study material. VidyaOS helps you keep track of what is assigned, what is coming up, and how you are progressing.',
    note: 'VidyaOS is a companion to your coaching institute, not a course marketplace.',
    features: [
      { icon: CalendarDays, title: 'Class schedule', description: 'Check the timetable and keep upcoming classes in view.' },
      { icon: ClipboardCheck, title: 'Homework and tasks', description: 'Review work assigned by your teachers and follow up on it.' },
      { icon: FileText, title: 'Institute tests and results', description: 'Access tests published by your institute and review your results.' },
      { icon: BookOpen, title: 'Study materials and syllabus', description: 'Find the resources and syllabus shared for your studies.' }
    ],
    primaryLabel: 'Sign in to your learner portal'
  },
  institutes: {
    eyebrow: 'For coaching institutes',
    title: 'Run the institute. Keep the classroom connected.',
    description:
      'VidyaOS brings everyday institute work into one workspace—from batches, schedules and attendance to fees, student updates and exam papers prepared by your team.',
    image: 'teacher-lecture',
    imageAlt: 'A teacher leading a classroom lesson',
    imageCaption: 'Tools for the people behind every coaching classroom',
    sectionTitle: 'The work around every class',
    sectionDescription:
      'Give administrators, teachers and learners relevant views of the work they do, with role-based access across the institute.',
    note: 'Keep your institute’s operations and the learner experience connected without replacing your teaching approach.',
    features: [
      { icon: Users, title: 'Students and batches', description: 'Organize learners, batches, staff and institute records.' },
      { icon: CalendarDays, title: 'Schedules and attendance', description: 'Coordinate timetables and record class attendance.' },
      { icon: IndianRupee, title: 'Fees and receipts', description: 'Manage fee records, payment tracking and receipts.' },
      { icon: FileText, title: 'Tests and paper creation', description: 'Publish institute tests and prepare print-ready exam papers.' }
    ],
    primaryLabel: 'Register your institute',
    secondaryLabel: 'View the institute demo'
  },
  'exam-paper-studio': {
    eyebrow: 'Exam Paper Studio',
    title: 'Create papers in the format your institute needs.',
    description:
      'Start from a reference paper, review its structure, prepare questions in English or Hindi and English, then export a paper your team can print and use offline.',
    image: 'exam-readiness',
    imageAlt: 'A pen and open study books on a desk',
    imageCaption: 'From a reviewed blueprint to a paper ready for print',
    sectionTitle: 'A staff-controlled paper workflow',
    sectionDescription:
      'Use AI to assist with analysis and revisions while keeping the final structure, questions and approval in the hands of your staff.',
    note: 'Review the analyzed blueprint and proposed question changes before using or publishing a paper.',
    features: [
      { icon: FileText, title: 'Analyze a reference', description: 'Create a draft blueprint from an existing paper and review its sections.' },
      { icon: Languages, title: 'Prepare bilingual content', description: 'Add Hindi and English question content to the approved structure.' },
      { icon: MessageSquareText, title: 'Give targeted feedback', description: 'Ask for specific question revisions and review the proposed edits.' },
      { icon: Download, title: 'Export for offline use', description: 'Download the final paper as a PDF or Word document.' }
    ],
    primaryLabel: 'Open Exam Paper Studio',
    secondaryLabel: 'Explore institute tools'
  }
};

export const PublicProductPage: React.FC<PublicProductPageProps> = ({
  page,
  onSelectRole,
  onOpenPaperStudio,
  onOpenLogin,
  onEnterApp,
  onOpenRegister
}) => {
  const pageContent = content[page];
  const isLearnerPage = page === 'learners';
  const isInstitutePage = page === 'institutes';
  const primaryAction = isLearnerPage
    ? onOpenLogin
    : isInstitutePage
      ? () => onOpenRegister ? onOpenRegister() : onSelectRole('CENTER_ADMIN')
      : onOpenPaperStudio;

  useEffect(() => {
    const previousTitle = document.title;
    const descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const openGraphTitleTag = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    const openGraphDescriptionTag = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    const previousDescription = descriptionTag?.content;
    const previousOpenGraphTitle = openGraphTitleTag?.content;
    const previousOpenGraphDescription = openGraphDescriptionTag?.content;
    const title = page === 'learners'
      ? 'For Learners | VidyaOS'
      : page === 'institutes'
        ? 'For Coaching Institutes | VidyaOS'
        : 'Exam Paper Studio | VidyaOS';

    document.title = title;
    if (descriptionTag) descriptionTag.content = pageContent.description;
    if (openGraphTitleTag) openGraphTitleTag.content = title;
    if (openGraphDescriptionTag) openGraphDescriptionTag.content = pageContent.description;

    return () => {
      document.title = previousTitle;
      if (descriptionTag && previousDescription !== undefined) descriptionTag.content = previousDescription;
      if (openGraphTitleTag && previousOpenGraphTitle !== undefined) openGraphTitleTag.content = previousOpenGraphTitle;
      if (openGraphDescriptionTag && previousOpenGraphDescription !== undefined) openGraphDescriptionTag.content = previousOpenGraphDescription;
    };
  }, [page, pageContent.description]);

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-[#202124] dark:bg-[#131314] dark:text-[#F5F5F7]">
      <header className="border-b border-black/10 bg-white dark:border-white/10 dark:bg-[#1C1C1E]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <a href="/" aria-label="VidyaOS home" className="shrink-0">
            <VidyaLogo size="md" showBadge={false} />
          </a>
          <nav aria-label="Main navigation" className="hidden items-center gap-6 text-sm font-medium md:flex">
            <a href="/for-learners" aria-current={isLearnerPage ? 'page' : undefined} className="hover:text-[var(--fb-primary)]">For learners</a>
            <a href="/for-institutes" aria-current={isInstitutePage ? 'page' : undefined} className="hover:text-[var(--fb-primary)]">For institutes</a>
            <a href="/exam-paper-studio" aria-current={page === 'exam-paper-studio' ? 'page' : undefined} className="hover:text-[var(--fb-primary)]">Exam Paper Studio</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={onOpenLogin} className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/10">
              Sign in
            </button>
            <button
              type="button"
              onClick={primaryAction}
              className="hidden min-h-10 items-center gap-2 rounded-lg bg-[var(--fb-primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--fb-primary-hover)] sm:inline-flex"
            >
              {pageContent.primaryLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav aria-label="Mobile navigation" className="flex gap-2 overflow-x-auto border-t border-black/5 px-4 py-2 text-xs font-semibold md:hidden dark:border-white/10">
          <a href="/for-learners" className="shrink-0 rounded-full bg-black/5 px-3 py-2 dark:bg-white/10">For learners</a>
          <a href="/for-institutes" className="shrink-0 rounded-full bg-black/5 px-3 py-2 dark:bg-white/10">For institutes</a>
          <a href="/exam-paper-studio" className="shrink-0 rounded-full bg-black/5 px-3 py-2 dark:bg-white/10">Exam Paper Studio</a>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_0.9fr] lg:gap-16 lg:px-8 lg:py-20">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-[var(--fb-primary)]">{pageContent.eyebrow}</p>
            <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              {pageContent.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#5F6368] dark:text-[#B8B8BD] sm:text-lg">
              {pageContent.description}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={primaryAction}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--fb-primary)] px-5 py-3 text-sm font-bold text-white transition hover:bg-[var(--fb-primary-hover)]"
              >
                {pageContent.primaryLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
              {isLearnerPage && (
                <button type="button" onClick={onEnterApp} className="min-h-12 rounded-lg px-4 py-3 text-sm font-semibold text-[var(--fb-primary)] hover:bg-[var(--fb-primary-subtle)]">
                  Already signed in? Open workspace
                </button>
              )}
              {isInstitutePage && (
                <button type="button" onClick={() => onSelectRole('CENTER_ADMIN')} className="min-h-12 rounded-lg px-4 py-3 text-sm font-semibold text-[var(--fb-primary)] hover:bg-[var(--fb-primary-subtle)]">
                  {pageContent.secondaryLabel}
                </button>
              )}
              {!isLearnerPage && !isInstitutePage && (
                <a href="/for-institutes" className="inline-flex min-h-12 items-center justify-center rounded-lg px-4 py-3 text-sm font-semibold text-[var(--fb-primary)] hover:bg-[var(--fb-primary-subtle)]">
                  {pageContent.secondaryLabel}
                </a>
              )}
            </div>
          </div>
          <figure className="relative m-0 overflow-hidden rounded-xl bg-[#E9E6DF]">
            <img src={getVisualAsset(pageContent.image)} alt={pageContent.imageAlt} className="aspect-[4/3] w-full object-cover" />
            <figcaption className="border-t border-black/10 bg-white px-4 py-3 text-sm font-medium text-[#3C4043] dark:border-white/10 dark:bg-[#1C1C1E] dark:text-[#E8EAED]">
              {pageContent.imageCaption}
            </figcaption>
          </figure>
        </section>

        <section id="institute-tools" className="border-y border-black/10 bg-white py-12 dark:border-white/10 dark:bg-[#1C1C1E] sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{pageContent.sectionTitle}</h2>
              <p className="mt-3 text-base leading-7 text-[#5F6368] dark:text-[#B8B8BD]">{pageContent.sectionDescription}</p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {pageContent.features.map(({ icon: Icon, title, description }) => (
                <article key={title} className="rounded-xl border border-black/10 bg-[#FAF9F6] p-5 dark:border-white/10 dark:bg-[#202124]">
                  <Icon className="h-5 w-5 text-[var(--fb-primary)]" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#5F6368] dark:text-[#B8B8BD]">{description}</p>
                </article>
              ))}
            </div>
            <p className="mt-6 flex items-start gap-2 text-sm leading-6 text-[#5F6368] dark:text-[#B8B8BD]">
              <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              {pageContent.note}
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-[#202124] p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div>
              <p className="text-sm font-semibold text-white/70">VidyaOS</p>
              <h2 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">
                {isLearnerPage ? 'Keep your institute’s learning within reach.' : isInstitutePage ? 'Bring your institute’s daily work into one workspace.' : 'Prepare, review and export papers with your team.'}
              </h2>
            </div>
            <button type="button" onClick={primaryAction} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-[#202124] hover:bg-white/90">
              {pageContent.primaryLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 bg-white dark:border-white/10 dark:bg-[#1C1C1E]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-sm text-[#5F6368] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 dark:text-[#B8B8BD]">
          <a href="/" className="font-semibold text-[#202124] dark:text-white">VidyaOS · Home</a>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a href="/for-learners" className="hover:text-[var(--fb-primary)]">For learners</a>
            <a href="/for-institutes" className="hover:text-[var(--fb-primary)]">For institutes</a>
            <a href="/exam-paper-studio" className="hover:text-[var(--fb-primary)]">Exam Paper Studio</a>
          </div>
        </div>
      </footer>
    </div>
  );
};
