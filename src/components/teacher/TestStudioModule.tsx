import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Plus,
  Sparkles,
  Printer,
  Trash2,
  CheckCircle2,
  BookOpen,
  Upload,
  Download,
  Filter,
  Send,
  X,
  Eye,
  Layers
} from 'lucide-react';
import { ConsoleButton, ConsoleCard } from '../ui';
import { useApp, useAcademics } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useSyllabus } from '../../context/slices/SyllabusContext';
import { auth, deleteFileFromStorage, uploadFileToStorage } from '../../lib/firebase';
import { computePaperMarks, selectQuestionsForBlueprint } from '../../lib/testStudio';
import {
  createDemoExamFormatProfile,
  createDemoQuestionSamples,
  createDemoRevisionPreview,
  createDemoScanMarkdown,
} from '../../lib/testStudioDemo';
import { buildDocumentChunks, buildSourceContext, selectRelevantChunks } from '../../lib/examLibrary';
import { EXAM_CATALOG, EXAM_CATEGORY_LABELS } from '../../lib/examCatalog';
import { resolveEntitlements, isUnlimited } from '../../lib/entitlements';
import { validatePaperDraft } from '../../lib/paperValidation';
import { parseQuestionImport, questionsToCsv } from '../../lib/questionBankIO';
import { assignQuestionsToBlueprint, getProfileTotalMarks, validatePaperBlueprint } from '../../lib/paperBlueprint';
import {
  downloadAnswerKeyHtml,
  downloadPaperDocx,
  generatePaperSet,
  PaperSetLabel,
  validateDifficultyMix,
} from '../../lib/paperExports';
import { TestSeries, ExamSession, ExamUsageCounter } from '../../types';
import { extendExamSession, bumpExamUsage } from '../../lib/examSessionApi';
import {
  exportExamAnswerKeyRemote,
  finalizeExamAttemptRemote,
  publishExamPaperRemote,
  saveExamPaperRemote,
} from '../../lib/examAdminApi';
import {
  deleteExamDocumentFromFirestore,
  deleteExamFolderFromFirestore,
  fetchDocumentChunksByOrg,
  persistDocumentChunkToFirestore,
  deleteDocumentChunksByDocumentId,
  persistExamDocumentToFirestore,
  persistExamFolderToFirestore,
  subscribeToExamDocuments,
  subscribeToExamFolders,
  deleteTestSeriesFromFirestore,
  persistTestSeriesToFirestore,
  subscribeToTestSeries,
  subscribeToExamSessions,
  subscribeToExamUsageCounters,
  persistExamEventToFirestore,
  persistQuestionToFirestore,
  persistTestPaperToFirestore
} from '../../lib/firestoreService';
import {
  DifficultyLevel,
  ExamDocument,
  ExamFolder,
  ExamLibraryDocRole,
  ExamFormatProfile,
  ExamFormatSection,
  IndianBoard,
  QuestionItem,
  QuestionType,
  StudyMaterial,
  TestPaper,
  TestPaperSection
} from '../../types';

interface TestStudioModuleProps {
  myBatches: { id: string; name: string; subject: string; classGrade: string; branchId: string }[];
  teacherId: string;
}

type StudioSubTab = 'bank' | 'library' | 'papers' | 'series' | 'notes';

export const TestStudioModule: React.FC<TestStudioModuleProps> = ({ myBatches, teacherId }) => {
  const { currentOrg, selectedBranchId, showToast, students } = useApp();
  const { session } = useAuth();
  const isLocalShowcaseSession =
    import.meta.env.DEV && session?.loginMethod === 'demo_preset';

  const examEntitlements = resolveEntitlements(currentOrg as any);
  const {
    questions,
    testPapers,
    studyMaterials,
    testAttempts,
    addQuestion,
    bulkAddQuestions,
    updateQuestion,
    deleteQuestion,
    createTestPaper,
    updateTestPaper,
    deleteTestPaper,
    createExam,
    addStudyMaterial,
    deleteStudyMaterial,
    finalizeTestAttempt,
    syncTestPaper,
    syncTestAttempt
  } = useAcademics();
  const activeOnlineTests = testPapers.filter(p => p.status === 'published' && (p.mode === 'online' || p.mode === 'both')).length;
  const { syllabusTopics } = useSyllabus();

  const [subTab, setSubTab] = useState<StudioSubTab>('bank');
  const [testSeries, setTestSeries] = useState<TestSeries[]>(() => {
    if (!isLocalShowcaseSession) return [];
    try {
      const saved = JSON.parse(localStorage.getItem('vidyaos_test_series') || '[]');
      return Array.isArray(saved) ? saved as TestSeries[] : [];
    } catch (error) {
      console.error('Could not read local showcase test series:', error);
      return [];
    }
  });
  const [examSessions, setExamSessions] = useState<ExamSession[]>([]);
  const [usageCounters, setUsageCounters] = useState<ExamUsageCounter[]>([]);
  const handleLoadDemoData = async () => {
    if (!currentOrg?.id) { showToast('No org found.', 'error'); return; }
    const ok = window.confirm('Add demo exam-prep data (sample questions, paper, and test series) for this org?');
    if (!ok) return;
    try {
      const now = new Date().toISOString();
      const questions: QuestionItem[] = createDemoQuestionSamples(defaultBranchId, teacherId).map((question, index) => ({
        ...question,
        id: `q_demo_${Date.now()}_${index}`,
        orgId: currentOrg.id,
        createdAt: now,
      }));

      if (isLocalShowcaseSession) {
        const questionIds = questions.map(question => question.id);
        const paper: TestPaper = {
          id: `tp_demo_${Date.now()}`,
          orgId: currentOrg.id,
          branchId: defaultBranchId,
          title: 'Demo JEE/UK Govt Mock Test',
          subject: 'Mixed',
          examCategory: 'GOVT_EXAMS',
          examName: 'Demo Mock Test',
          batchIds: myBatches[0] ? [myBatches[0].id] : [],
          mode: 'both',
          durationMinutes: 30,
          totalMarks: 12,
          passingMarks: 5,
          questionIds,
          instructions: 'Demo test. Attempt all questions.',
          showSolutionsAfterSubmit: true,
          status: 'published',
          version: 1,
          approvedAt: now,
          approvedBy: teacherId,
          formatProfile: JSON.stringify({ demo: true, note: 'Local showcase paper' }),
          createdByTeacherId: teacherId,
          createdAt: now
        };
        const series: TestSeries = {
          id: `demo-series-${Date.now()}`,
          orgId: currentOrg.id,
          branchId: defaultBranchId,
          title: 'Demo Test Series (JEE/NEET + UK Govt)',
          description: 'Sample series for testing Test Studio and student exam flow.',
          examCategory: 'Mixed',
          examName: 'Mixed Prep',
          batchIds: myBatches[0] ? [myBatches[0].id] : [],
          paperIds: [paper.id],
          isFree: true,
          status: 'published',
          createdBy: teacherId,
          createdAt: now,
          updatedAt: now
        };
        const appendLocalRecords = <T extends { id: string }>(key: string, records: T[]) => {
          const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
          if (!Array.isArray(parsed)) throw new Error(`Local showcase data at ${key} is invalid.`);
          const existing = parsed as T[];
          const newIds = new Set(records.map(record => record.id));
          localStorage.setItem(key, JSON.stringify([...records, ...existing.filter(record => !newIds.has(record.id))]));
        };

        appendLocalRecords('vidyaos_questions', questions);
        appendLocalRecords('vidyaos_test_papers', [paper]);
        appendLocalRecords('vidyaos_test_series', [series]);
        window.location.reload();
        return;
      }

      const ids = questions.map(question => question.id);
      for (const question of questions) await persistQuestionToFirestore(question);
      const paperId = 'tp_demo_' + Math.random().toString(36).slice(2,10);
      await persistTestPaperToFirestore({
        id: paperId,
        orgId: currentOrg.id,
        branchId: defaultBranchId,
        title: 'Demo JEE/UK Govt Mock Test',
        subject: 'Mixed',
        examCategory: 'GOVT_EXAMS',
        examName: 'Demo Mock Test',
        batchIds: myBatches[0] ? [myBatches[0].id] : [],
        mode: 'both',
        durationMinutes: 30,
        totalMarks: 12,
        passingMarks: 5,
        questionIds: ids,
        instructions: 'Demo test. Attempt all questions.',
        showSolutionsAfterSubmit: true,
        status: 'published',
        version: 1,
        approvedAt: now,
        approvedBy: teacherId,
        formatProfile: JSON.stringify({ demo: true, note: 'Seeded demo paper' }),
        createdByTeacherId: teacherId,
        createdAt: now
      } as any);
      await persistTestSeriesToFirestore({
        id: 'demo-series-' + Math.random().toString(36).slice(2,8),
        orgId: currentOrg.id,
        branchId: defaultBranchId,
        title: 'Demo Test Series (JEE/NEET + UK Govt)',
        description: 'Sample series for testing Test Studio and student exam flow.',
        examName: 'Mixed Prep',
        category: 'Mixed',
        batchIds: myBatches[0] ? [myBatches[0].id] : [],
        paperIds: [paperId],
        isFree: true,
        status: 'published',
        createdBy: teacherId,
        createdAt: now,
        updatedAt: now
      } as any);
      await logExamEvent('published', { message: 'Demo exam data seeded' });
      showToast('Demo questions, paper, and test series added.', 'success');
    } catch (e: any) {
      console.error(e);
      showToast(e?.message || 'Could not add demo data.', 'error');
    }
  };

  const logExamEvent = async (type: 'published'|'closed'|'extended'|'submitted'|'auto_submitted'|'session_started'|'session_resumed'|'answer_saved', payload: { examSessionId?: string; testPaperId?: string; studentId?: string; message?: string }) => {
    if (!currentOrg?.id) return;
    const id = `evt_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    await persistExamEventToFirestore({ id, orgId: currentOrg.id, actorUserId: teacherId, type, createdAt: new Date().toISOString(), ...payload });
  };
  const [seriesTitle, setSeriesTitle] = useState('');
  const [seriesExamPresetId, setSeriesExamPresetId] = useState('');
  const [seriesPaperIds, setSeriesPaperIds] = useState<string[]>([]);
  const [seriesDescription, setSeriesDescription] = useState('');

  useEffect(() => {
    const orgId = currentOrg?.id;
    if (!orgId) return;
    const unsub = subscribeToTestSeries(setTestSeries, orgId);
    return () => { unsub?.(); };
  }, [currentOrg?.id]);

  const saveTestSeriesRecord = async (item: TestSeries) => {
    if (isLocalShowcaseSession) {
      const updated = [item, ...testSeries.filter(series => series.id !== item.id)];
      localStorage.setItem('vidyaos_test_series', JSON.stringify(updated));
      setTestSeries(updated);
      return;
    }
    await persistTestSeriesToFirestore(item);
  };

  const removeTestSeriesRecord = async (seriesId: string) => {
    if (isLocalShowcaseSession) {
      const updated = testSeries.filter(series => series.id !== seriesId);
      localStorage.setItem('vidyaos_test_series', JSON.stringify(updated));
      setTestSeries(updated);
      return;
    }
    await deleteTestSeriesFromFirestore(seriesId);
  };

  const handleToggleTestSeries = async (series: TestSeries) => {
    try {
      await saveTestSeriesRecord({
        ...series,
        status: series.status === 'published' ? 'draft' : 'published',
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Could not update test series:', error);
      showToast('Could not update test series.', 'error');
    }
  };

  const handleDeleteTestSeries = async (seriesId: string) => {
    try {
      await removeTestSeriesRecord(seriesId);
    } catch (error) {
      console.error('Could not delete test series:', error);
      showToast('Could not delete test series.', 'error');
    }
  };

  useEffect(() => {
    const orgId = currentOrg?.id;
    if (!orgId) return;
    const unsub = subscribeToExamSessions(setExamSessions, orgId);
    return () => { unsub?.(); };
  }, [currentOrg?.id]);

  useEffect(() => {
    const orgId = currentOrg?.id;
    if (!orgId) return;
    const unsub = subscribeToExamUsageCounters(setUsageCounters as any, orgId);
    return () => { unsub?.(); };
  }, [currentOrg?.id]);

  const handleCreateSeries = async () => {
    if (!seriesTitle.trim()) { showToast('Enter test series title.', 'error'); return; }
    const orgId = currentOrg?.id; if (!orgId) return;
    const preset = EXAM_CATALOG.find(p=>p.id===seriesExamPresetId);
    const now = new Date().toISOString();
    const series: TestSeries = {
      id: `ts_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,
      orgId,
      branchId: selectedBranchId !== 'all' ? selectedBranchId : undefined,
      title: seriesTitle.trim(),
      description: seriesDescription.trim() || undefined,
      examCategory: preset?.category,
      examName: preset?.examName,
      batchIds: myBatches.map(b=>b.id),
      paperIds: seriesPaperIds,
      isFree: true,
      status: 'published',
      createdBy: teacherId,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await saveTestSeriesRecord(series);
      setSeriesTitle(''); setSeriesDescription(''); setSeriesPaperIds([]); setSeriesExamPresetId('');
      showToast('Test series created.', 'success');
    } catch (error) {
      console.error('Could not save test series:', error);
      showToast('Could not save test series.', 'error');
    }
  };

  // --- Exam Library state ---
  const [examFolders, setExamFolders] = useState<ExamFolder[]>([]);
  const [examDocs, setExamDocs] = useState<ExamDocument[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderSubject, setNewFolderSubject] = useState(myBatches[0]?.subject || '');
  const [libraryUploading, setLibraryUploading] = useState(false);
  const [libraryDocRole, setLibraryDocRole] = useState<ExamLibraryDocRole>('content_source');
  const [libraryTitle, setLibraryTitle] = useState('');
  const [libraryFile, setLibraryFile] = useState<File | null>(null);

  useEffect(() => {
    const orgId = currentOrg?.id;
    if (!orgId) return;
    const unsubFolders = subscribeToExamFolders(setExamFolders, orgId);
    const unsubDocs = subscribeToExamDocuments(setExamDocs, orgId);
    return () => {
      unsubFolders?.();
      unsubDocs?.();
    };
  }, [currentOrg?.id]);

  const visibleExamFolders = useMemo(() => examFolders
    .filter(f => f.orgId === (currentOrg?.id || ''))
    .sort((a,b) => (a.name || '').localeCompare(b.name || '')), [examFolders, currentOrg?.id]);

  const visibleExamDocs = useMemo(() => examDocs
    .filter(d => d.orgId === (currentOrg?.id || ''))
    .filter(d => selectedFolderId === 'all' ? true : d.folderId === selectedFolderId)
    .sort((a,b) => (b.createdAt || '').localeCompare(a.createdAt || '')), [examDocs, currentOrg?.id, selectedFolderId]);

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) { showToast('Folder name is required.', 'error'); return; }
    const orgId = currentOrg?.id;
    if (!orgId) { showToast('Organization not found.', 'error'); return; }
    const now = new Date().toISOString();
    const folder: ExamFolder = {
      id: `ef_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,
      orgId,
      branchId: selectedBranchId !== 'all' ? selectedBranchId : undefined,
      name,
      subject: newFolderSubject.trim() || undefined,
      batchIds: myBatches.map(b => b.id),
      createdBy: teacherId,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await persistExamFolderToFirestore(folder);
      if (isLocalShowcaseSession) setExamFolders(prev => [...prev, folder]);
      setNewFolderName('');
      showToast('Folder created.', 'success');
    } catch (error) {
      console.error('Could not create exam folder:', error);
      showToast('Could not create folder.', 'error');
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (!confirm('Delete this folder? Documents inside will remain but should be moved/deleted.')) return;
    try {
      await deleteExamFolderFromFirestore(folderId);
      if (isLocalShowcaseSession) setExamFolders(prev => prev.filter(folder => folder.id !== folderId));
      if (selectedFolderId === folderId) setSelectedFolderId('all');
      showToast('Folder deleted.', 'success');
    } catch (error) {
      console.error('Could not delete exam folder:', error);
      showToast('Could not delete folder.', 'error');
    }
  };

  const handleUploadExamDoc = async () => {
    if (isLocalShowcaseSession) {
      showToast('File uploads require the configured pilot backend.', 'error');
      return;
    }
    const orgId = currentOrg?.id;
    if (!orgId) { showToast('Organization not found.', 'error'); return; }
    if (!libraryFile) { showToast('Choose a PDF/image file first.', 'error'); return; }
    const folderId = selectedFolderId !== 'all' ? selectedFolderId : (visibleExamFolders[0]?.id || '');
    if (!folderId) { showToast('Create/select a folder first.', 'error'); return; }
    setLibraryUploading(true);
    try {
      const now = new Date().toISOString();
      const safeName = libraryFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const docId = `ed_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
      const storagePath = `exam-library/${orgId}/${folderId}/${docId}_${safeName}`;
      const url = await uploadFileToStorage(storagePath, libraryFile, libraryFile.type || undefined);
      const doc: ExamDocument = {
        id: docId,
        orgId,
        folderId,
        branchId: selectedBranchId !== 'all' ? selectedBranchId : undefined,
        batchIds: myBatches.map(b => b.id),
        subject: newFolderSubject.trim() || visibleExamFolders.find(f=>f.id===folderId)?.subject || undefined,
        title: libraryTitle.trim() || libraryFile.name,
        role: libraryDocRole,
        fileName: libraryFile.name,
        storagePath,
        fileUrl: url,
        mimeType: libraryFile.type || undefined,
        fileSize: `${Math.max(1, Math.round(libraryFile.size / 1024))} KB`,
        status: 'uploaded',
        uploadedBy: teacherId,
        createdAt: now,
        updatedAt: now,
      };
      await persistExamDocumentToFirestore(doc);
      setLibraryFile(null);
      setLibraryTitle('');
      showToast('Document uploaded to Exam Library.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to upload document.', 'error');
    } finally {
      setLibraryUploading(false);
    }
  };

  const handleDeleteExamDoc = async (docItem: ExamDocument) => {
    if (!confirm(`Delete "${docItem.title}"?`)) return;
    try {
      if (docItem.storagePath) {
        await deleteFileFromStorage(docItem.storagePath).catch(() => undefined);
      }
      if (currentOrg?.id) await deleteDocumentChunksByDocumentId(docItem.id, currentOrg.id).catch(() => undefined);
      await deleteExamDocumentFromFirestore(docItem.id);
      showToast('Document deleted.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to delete document.', 'error');
    }
  };

  const handleIndexExamDoc = async (docItem: ExamDocument) => {
    if (!currentOrg?.id) { showToast('Organization not found.', 'error'); return; }
    setIndexingDocId(docItem.id);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in required.');
      let extractedText = (docItem.extractedText || '').trim();

      if (!extractedText) {
        const resp = await fetch('/api/doc/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ orgId: currentOrg.id, fileUrl: docItem.fileUrl, filename: docItem.fileName, preferOcr: false, extractQuestions: false })
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && typeof data.markdown === 'string' && data.markdown.trim()) {
          extractedText = data.markdown.trim();
        } else {
          const msg = data?.error || 'Could not auto-extract text.';
          const manual = window.prompt(`${msg}\n\nPaste extracted text/notes for this document to index it (optional):`, '');
          if (!manual || !manual.trim()) {
            await persistExamDocumentToFirestore({ ...docItem, status: 'error', errorMessage: msg, updatedAt: new Date().toISOString() });
            showToast('Indexing failed: no extracted text available.', 'error');
            return;
          }
          extractedText = manual.trim();
        }
      }

      const chunks = buildDocumentChunks({ ...docItem, subject: docItem.subject }, extractedText).slice(0, 60);
      if (chunks.length === 0) {
        showToast('No text chunks could be created from this document.', 'error');
        return;
      }
      // re-index cleanup: remove old chunks for this document, then persist fresh chunks
      await deleteDocumentChunksByDocumentId(docItem.id, currentOrg.id);
      for (const chunk of chunks) {
        await persistDocumentChunkToFirestore(chunk);
      }
      await persistExamDocumentToFirestore({
        ...docItem,
        status: 'ready',
        extractedText: extractedText.slice(0, 180000),
        errorMessage: undefined,
        updatedAt: new Date().toISOString(),
      });
      showToast(`Indexed ${chunks.length} chunks for AI use.`, 'success');
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Failed to index document.', 'error');
    } finally {
      setIndexingDocId(null);
    }
  };

  const handleLoadDemoFormat = () => {
    if (!isLocalShowcaseSession || !currentOrg?.id) return;
    const profile = createDemoExamFormatProfile(currentOrg.id, teacherId);
    setPaperFormatDocId('');
    setReuseFormatPaperId('');
    setPaperFormatProfile(profile);
    setPaperTitle(profile.examName);
    setPaperDuration(profile.durationMinutes);
    setPaperInstructions(profile.instructions.join('\n'));
    showToast('Loaded an illustrative local format sample; no paper was analyzed.', 'success');
  };

  const handleAnalyzeFormat = async () => {
    if (!paperFormatDocId) {
      showToast('Select a format-reference document first.', 'error');
      return;
    }
    const docItem = examDocs.find(doc => doc.id === paperFormatDocId);
    if (!docItem) {
      showToast('Format-reference document not found.', 'error');
      return;
    }
    if (!currentOrg?.id) {
      showToast('Organization not found.', 'error');
      return;
    }

    setFormatAnalyzing(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in required.');

      let sourceText = (docItem.extractedText || '').trim();
      const canAnalyzeVisual = docItem.mimeType === 'application/pdf' || Boolean(docItem.mimeType?.startsWith('image/'));
      if (!sourceText) {
        const parseResp = await fetch('/api/doc/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            orgId: currentOrg.id,
            fileUrl: docItem.fileUrl,
            filename: docItem.fileName,
            preferOcr: false,
            extractQuestions: false,
          }),
        });
        const parsed = await parseResp.json().catch(() => ({}));
        if (!parseResp.ok || typeof parsed.markdown !== 'string' || !parsed.markdown.trim()) {
          if (!canAnalyzeVisual) {
            throw new Error(parsed?.error || 'Could not extract text from the reference paper.');
          }
        } else {
          sourceText = parsed.markdown.trim();
        }
      }

      const resp = await fetch('/api/exams/analyze-format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          orgId: currentOrg.id,
          sourceText,
          sourceFileUrl: canAnalyzeVisual
            ? docItem.fileUrl
            : undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data?.error || 'Could not analyze format.');

      const raw = data.profile as Partial<ExamFormatProfile>;
      const now = new Date().toISOString();
      const sections = (Array.isArray(raw.sections) ? raw.sections : []).map((section: any, index: number): ExamFormatSection => ({
        id: section.id || `section_${index + 1}`,
        title: String(section.title || `Section ${String.fromCharCode(65 + index)}`),
        instructions: section.instructions ? String(section.instructions) : undefined,
        subject: section.subject ? String(section.subject) : undefined,
        questionCount: Math.max(0, Number(section.questionCount) || 0),
        questionType: ['mcq', 'numerical', 'short_answer', 'long_answer', 'mixed'].includes(section.questionType)
          ? section.questionType
          : 'mixed',
        marksPerQuestion: Math.max(0, Number(section.marksPerQuestion) || 0),
        negativeMarks: Math.max(0, Number(section.negativeMarks) || 0),
        easyPercent: Number(section.easyPercent) || undefined,
        mediumPercent: Number(section.mediumPercent) || undefined,
        hardPercent: Number(section.hardPercent) || undefined,
      }));
      const profile: ExamFormatProfile = {
        id: `format_${paperFormatDocId}`,
        orgId: currentOrg.id,
        examName: String(raw.examName || EXAM_CATALOG.find(p => p.id === paperExamPresetId)?.examName || paperTitle || 'Custom Exam'),
        sourceDocumentId: docItem.id,
        sourceTitle: docItem.title,
        durationMinutes: Math.max(1, Number(raw.durationMinutes) || paperDuration),
        totalMarks: Math.max(0, Number(raw.totalMarks) || 0),
        passingMarks: raw.passingMarks ? Number(raw.passingMarks) : undefined,
        sections,
        layout: {
          pageSize: 'A4',
          language: raw.layout?.language || 'English',
          columns: raw.layout?.columns === 2 ? 2 : 1,
          includeCandidateDetails: Boolean(raw.layout?.includeCandidateDetails),
          includeAnswerGrid: Boolean(raw.layout?.includeAnswerGrid),
          instructionsPosition: raw.layout?.instructionsPosition === 'before_sections' ? 'before_sections' : 'top',
        },
        visualStyle: {
          headerAlignment: raw.visualStyle?.headerAlignment || 'center',
          logoPlacement: raw.visualStyle?.logoPlacement || 'left',
          headerText: raw.visualStyle?.headerText || '',
          footerText: raw.visualStyle?.footerText || '',
          watermarkText: raw.visualStyle?.watermarkText || '',
          layoutNotes: raw.visualStyle?.layoutNotes || '',
        },
        instructions: Array.isArray(raw.instructions) ? raw.instructions.map(String).filter(Boolean) : [paperInstructions],
        status: 'draft',
        version: 1,
        createdBy: teacherId,
        createdAt: now,
        updatedAt: now,
      };
      setPaperFormatProfile(profile);
      setPaperTitle(profile.examName);
      setPaperDuration(profile.durationMinutes);
      setPaperInstructions(profile.instructions.join('\n'));
      showToast('Format analysed. Review and edit the blueprint before building the paper.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not analyze format.', 'error');
    } finally {
      setFormatAnalyzing(false);
    }
  };

  // --- Question Bank Filters & Modals ---
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterDifficulty, setFilterDifficulty] = useState<DifficultyLevel | 'all'>('all');
  const [filterType, setFilterType] = useState<QuestionType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const questionImportInputRef = useRef<HTMLInputElement | null>(null);

  // Manual Add Question state
  const [showAddQModal, setShowAddQModal] = useState<boolean>(false);
  const [qSubject, setQSubject] = useState<string>(myBatches[0]?.subject || 'Mathematics');
  const [qClassGrade, setQClassGrade] = useState<string>(myBatches[0]?.classGrade || 'Class 10');
  const [qBoard, setQBoard] = useState<IndianBoard>('CBSE');
  const [qChapter, setQChapter] = useState<string>('');
  const [qTopic, setQTopic] = useState<string>('');
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [qDifficulty, setQDifficulty] = useState<DifficultyLevel>('medium');
  const [qPrompt, setQPrompt] = useState<string>('');
  const [qOptions, setQOptions] = useState<string[]>(['', '', '', '']);
  const [qCorrect, setQCorrect] = useState<string>('');
  const [qSolution, setQSolution] = useState<string>('');
  const [qMarks, setQMarks] = useState<number>(1);
  const [qNegMarks, setQNegMarks] = useState<number>(0);

  // AI Question Generator state
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [aiSubject, setAiSubject] = useState<string>(myBatches[0]?.subject || 'Physics');
  const [aiChapter, setAiChapter] = useState<string>('');
  const [aiTopic, setAiTopic] = useState<string>('');
  const [aiBoard, setAiBoard] = useState<IndianBoard>('CBSE');
  const [aiClassGrade, setAiClassGrade] = useState<string>(myBatches[0]?.classGrade || 'Class 10');
  const [aiDifficulty, setAiDifficulty] = useState<DifficultyLevel>('medium');
  const [aiType, setAiType] = useState<QuestionType>('mcq');
  const [aiOutputLanguage, setAiOutputLanguage] = useState<'English' | 'Hindi' | 'Bilingual'>('English');
  const [aiCount, setAiCount] = useState<number>(5);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiPreview, setAiPreview] = useState<Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>[]>([]);
  const [aiPreviewIsDemo, setAiPreviewIsDemo] = useState(false);
  const [aiSelectedDocIds, setAiSelectedDocIds] = useState<string[]>([]);
  const [aiInstructions, setAiInstructions] = useState<string>('');
  const [indexingDocId, setIndexingDocId] = useState<string | null>(null);

  // Scan / Import PDF & Image (Docling + PaddleOCR) state
  const [showScanModal, setShowScanModal] = useState<boolean>(false);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanSubject, setScanSubject] = useState<string>(myBatches[0]?.subject || 'Mathematics');
  const [scanChapter, setScanChapter] = useState<string>('');
  const [scanTopic, setScanTopic] = useState<string>('');
  const [scanPreferOcr, setScanPreferOcr] = useState<boolean>(false);
  const [scanLoading, setScanLoading] = useState<boolean>(false);
  const [scanMarkdown, setScanMarkdown] = useState<string>('');
  const [scanEngine, setScanEngine] = useState<string>('');
  const [scanIsDemoSample, setScanIsDemoSample] = useState(false);
  const [scanQuestions, setScanQuestions] = useState<Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>[]>([]);

  // --- Test Paper Builder state ---
  const [paperTitle, setPaperTitle] = useState<string>('');
  const [paperSubject, setPaperSubject] = useState<string>(myBatches[0]?.subject || 'Mathematics');
  const [paperMode, setPaperMode] = useState<'online' | 'offline' | 'both'>('both');
  const [paperDuration, setPaperDuration] = useState<number>(45);
  const [paperBatchIds, setPaperBatchIds] = useState<string[]>(myBatches[0] ? [myBatches[0].id] : []);
  const [paperInstructions, setPaperInstructions] = useState<string>(
    'All questions are compulsory. Read each question carefully before answering.'
  );
  const [paperScheduledStart, setPaperScheduledStart] = useState<string>('');
  const [paperScheduledEnd, setPaperScheduledEnd] = useState<string>('');
  const [paperSourceDocIds, setPaperSourceDocIds] = useState<string[]>([]);
  const [paperFormatDocId, setPaperFormatDocId] = useState<string>('');
  const [paperFormatProfile, setPaperFormatProfile] = useState<ExamFormatProfile | null>(null);
  const [formatAnalyzing, setFormatAnalyzing] = useState<boolean>(false);
  const [reuseFormatPaperId, setReuseFormatPaperId] = useState('');
  const [paperNegativeMarking, setPaperNegativeMarking] = useState<string>('0');
  const [paperSectionScheme, setPaperSectionScheme] = useState<string>('Section A: Objective | Section B: Descriptive');
  const [paperFormatNotes, setPaperFormatNotes] = useState<string>('');
  const [paperExamPresetId, setPaperExamPresetId] = useState<string>('');
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);
  const [blueprintTopic, setBlueprintTopic] = useState<string>('all');
  const [blueprintCount, setBlueprintCount] = useState<number>(5);
  const [printPaper, setPrintPaper] = useState<TestPaper | null>(null);
  const [exportSetLabel, setExportSetLabel] = useState<PaperSetLabel>('Set A');
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(true);
  const [reviewAttemptId, setReviewAttemptId] = useState<string | null>(null);
  const [reviewScore, setReviewScore] = useState<string>('');
  const [revisionQuestion, setRevisionQuestion] = useState<QuestionItem | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState('');
  const [revisionPreview, setRevisionPreview] = useState<Partial<QuestionItem> | null>(null);
  const [revisionPreviewIsDemo, setRevisionPreviewIsDemo] = useState(false);
  const [revisionLoading, setRevisionLoading] = useState(false);

  // --- Notes & PDFs state ---
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteSubject, setNoteSubject] = useState<string>(myBatches[0]?.subject || 'Mathematics');
  const [noteBatchId, setNoteBatchId] = useState<string>(myBatches[0]?.id || '');
  const [noteChapterTopic, setNoteChapterTopic] = useState<string>('');
  const [noteType, setNoteType] = useState<StudyMaterial['type']>('pdf');
  const [noteMarkdown, setNoteMarkdown] = useState<string>('');
  const [noteFile, setNoteFile] = useState<File | null>(null);
  const [uploadingNote, setUploadingNote] = useState<boolean>(false);

  const defaultBranchId =
    selectedBranchId !== 'all'
      ? selectedBranchId
      : myBatches[0]?.branchId || currentOrg.branches?.[0]?.id || 'branch-1';

  const subjectOptions = useMemo(() => {
    const set = new Set<string>([
      // School/tuition
      'Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Science', 'Social Science',
      // JEE/NEET coaching
      'PCM', 'PCB',
      // Govt exam / Uttarakhand
      'General Hindi', 'Hindi', 'General Knowledge', 'Uttarakhand GK', 'General Studies', 'CSAT',
      'Quantitative Aptitude', 'Reasoning', 'General Awareness', 'Current Affairs',
    ]);
    EXAM_CATALOG.forEach(p => p.subjects.forEach(s => s && set.add(s)));
    myBatches.forEach(b => b.subject && set.add(b.subject));
    questions.forEach(q => q.subject && set.add(q.subject));
    examDocs.forEach(d => d.subject && set.add(d.subject));
    return Array.from(set);
  }, [myBatches, questions, examDocs]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter(q => {
      if (filterSubject !== 'all' && q.subject !== filterSubject) return false;
      if (filterDifficulty !== 'all' && q.difficulty !== filterDifficulty) return false;
      if (filterType !== 'all' && q.type !== filterType) return false;
      if (qLower) {
        const hay = `${q.prompt} ${q.chapter} ${q.topic} ${q.subject}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, filterSubject, filterDifficulty, filterType, searchQuery]);

  const selectedQuestions = useMemo(
    () => selectedQIds.map(id => questions.find(q => q.id === id)).filter((q): q is QuestionItem => Boolean(q)),
    [selectedQIds, questions]
  );
  const paperDraftValidation = useMemo(() => {
    const total = computePaperMarks(selectedQuestions);
    return validatePaperDraft({
      title: paperTitle,
      subject: paperSubject,
      durationMinutes: Math.max(5, Number(paperDuration) || 30),
      passingMarks: Math.ceil(total * 0.35),
      questions: selectedQuestions,
      scheduledStart: paperScheduledStart || undefined,
      scheduledEnd: paperScheduledEnd || undefined,
    });
  }, [paperTitle, paperSubject, paperDuration, selectedQuestions, paperScheduledStart, paperScheduledEnd]);
  const reusableFormatPapers = useMemo(
    () => testPapers.filter(item => item.formatProfile?.includes('"analysedProfile"')),
    [testPapers]
  );
  const printSet = useMemo(() => {
    if (!printPaper) return null;
    return generatePaperSet(
      printPaper.sections && printPaper.sections.length > 0
        ? printPaper.sections
        : [{ title: 'Questions', questionIds: printPaper.questionIds }],
      questions,
      printPaper.id,
      exportSetLabel
    );
  }, [printPaper, questions, exportSetLabel]);
  const printLayout = useMemo(() => {
    if (!printPaper?.formatProfile) return undefined;
    try {
      return JSON.parse(printPaper.formatProfile)?.analysedProfile?.layout;
    } catch {
      return undefined;
    }
  }, [printPaper]);
  const printVisualStyle = useMemo(() => {
    if (!printPaper?.formatProfile) return undefined;
    try {
      return JSON.parse(printPaper.formatProfile)?.analysedProfile?.visualStyle;
    } catch {
      return undefined;
    }
  }, [printPaper]);

  const handleSaveManualQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPrompt.trim()) {
      showToast('Please enter the question prompt.', 'error');
      return;
    }
    const cleanOpts = qType === 'mcq' ? qOptions.map(o => o.trim()).filter(Boolean) : undefined;
    if (qType === 'mcq' && (!cleanOpts || cleanOpts.length < 2)) {
      showToast('Provide at least 2 options for an MCQ.', 'error');
      return;
    }

    addQuestion({
      branchId: defaultBranchId,
      subject: qSubject,
      classGrade: qClassGrade,
      board: qBoard,
      chapter: qChapter.trim() || 'General',
      topic: qTopic.trim() || qChapter.trim() || 'Core Concept',
      type: qType,
      difficulty: qDifficulty,
      prompt: qPrompt.trim(),
      options: cleanOpts,
      correctAnswer: qCorrect.trim() || (cleanOpts ? cleanOpts[0] : ''),
      solution: qSolution.trim() || undefined,
      marks: Math.max(1, Number(qMarks) || 1),
      negativeMarks: Math.max(0, Number(qNegMarks) || 0),
      sourceType: 'manual',
      createdByTeacherId: teacherId
    });

    setShowAddQModal(false);
    setQPrompt('');
    setQOptions(['', '', '', '']);
    setQCorrect('');
    setQSolution('');
    showToast('Question added to Question Bank.', 'success');
  };

  const handleExportQuestionBank = () => {
    const rows = filteredQuestions;
    if (rows.length === 0) {
      showToast('No questions match the current filters to export.', 'error');
      return;
    }
    const blob = new Blob([questionsToCsv(rows)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `question-bank-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} question${rows.length === 1 ? '' : 's'}.`, 'success');
  };

  const handleImportQuestionBank = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Import file is too large. Keep it under 2 MB.', 'error');
      return;
    }
    try {
      const text = await file.text();
      const result = parseQuestionImport(text, {
        orgId: currentOrg.id,
        branchId: defaultBranchId,
        createdByTeacherId: teacherId,
      });
      if (result.errors.length > 0) {
        showToast(
          `Import stopped: ${result.errors[0]}${result.errors.length > 1 ? ` (+${result.errors.length - 1} more issues)` : ''}`,
          'error'
        );
        return;
      }
      if (result.questions.length === 0) {
        showToast('No valid questions found in the file.', 'error');
        return;
      }
      const warningNote = result.warnings.length > 0
        ? `\n\n${result.warnings.length} warning(s). First: ${result.warnings[0]}`
        : '';
      if (!window.confirm(`Import ${result.questions.length} question(s) into the bank?${warningNote}`)) return;
      bulkAddQuestions(result.questions.map(({ id, orgId, createdAt, ...rest }) => rest));
      showToast(
        `Imported ${result.questions.length} question${result.questions.length === 1 ? '' : 's'}.`,
        'success'
      );
    } catch (error: any) {
      showToast(error?.message || 'Could not read the import file.', 'error');
    }
  };

  const handleGenerateAiQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim() && aiSelectedDocIds.length === 0) {
      showToast('Enter a topic or select at least one source document.', 'error');
      return;
    }
    setAiLoading(true);
    setAiPreview([]);
    setAiPreviewIsDemo(false);
    try {
      if (isLocalShowcaseSession) {
        setAiPreview(createDemoQuestionSamples(defaultBranchId, teacherId));
        setAiPreviewIsDemo(true);
        showToast('Loaded fixed local showcase samples. No AI request was made.', 'success');
        return;
      }

      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        showToast('Sign in with a Firebase session to use AI Question Generator.', 'error');
        setAiLoading(false);
        return;
      }

      let sourceContext = '';
      let selectedSourceRefs: string[] = [];
      if (aiSelectedDocIds.length > 0 && currentOrg?.id) {
        const allChunks = await fetchDocumentChunksByOrg(currentOrg.id);
        const relevant = selectRelevantChunks(allChunks, {
          selectedDocIds: aiSelectedDocIds,
          query: `${aiChapter} ${aiTopic} ${aiInstructions}`.trim(),
          limit: 10
        });
        sourceContext = buildSourceContext(relevant, 12000);
        selectedSourceRefs = relevant.map(c => c.sourceRef);
        if (!sourceContext) {
          showToast('Selected docs have no indexed chunks yet. Click "Index for AI" on the document first (or paste text when prompted).', 'error');
          setAiLoading(false);
          return;
        }
      }

      const resp = await fetch('/api/ai/generate-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          orgId: currentOrg?.id,
          subject: aiSubject,
          chapter: aiChapter.trim() || aiTopic.trim(),
          topic: aiTopic.trim() || (aiSelectedDocIds.length > 0 ? 'Selected source documents' : ''),
          board: aiBoard,
          classGrade: aiClassGrade,
          difficulty: aiDifficulty,
          type: aiType,
          outputLanguage: aiOutputLanguage,
          count: aiCount,
          instructions: [aiInstructions.trim(), paperSectionScheme ? `Section scheme: ${paperSectionScheme}` : '', paperNegativeMarking ? `Default negative marking: ${paperNegativeMarking}` : '', paperFormatNotes ? `Format constraints: ${paperFormatNotes}` : ''].filter(Boolean).join('\n') || undefined,
          sourceContext: sourceContext || undefined,
          selectedSourceRefs
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Failed to generate questions.');
      }

      const generated: Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>[] = (Array.isArray(data.questions) ? data.questions : []).map(
        (item: any): Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'> => ({
          branchId: defaultBranchId,
          subject: aiSubject,
          classGrade: aiClassGrade,
          board: aiBoard,
          chapter: aiChapter.trim() || aiTopic.trim(),
          topic: aiTopic.trim(),
          type: aiType,
          difficulty: aiDifficulty,
          prompt: String(item.prompt || '').trim(),
          promptHindi: typeof item.promptHindi === 'string' ? item.promptHindi.trim() : undefined,
          options: aiType === 'mcq' && Array.isArray(item.options) ? item.options.map(String) : undefined,
          optionsHindi: aiType === 'mcq' && Array.isArray(item.optionsHindi) ? item.optionsHindi.map(String) : undefined,
          correctAnswer: String(item.correctAnswer || ''),
          correctAnswerHindi: typeof item.correctAnswerHindi === 'string' ? item.correctAnswerHindi : undefined,
          solution: [item.solution ? String(item.solution) : '', item.sourceRef ? `Source: ${String(item.sourceRef)}` : ''].filter(Boolean).join('\n') || undefined,
          solutionHindi: typeof item.solutionHindi === 'string' ? item.solutionHindi : undefined,
          marks: Number(item.marks) || 1,
          negativeMarks: aiType === 'mcq' && aiDifficulty === 'hard' ? 1 : 0,
          sourceType: 'ai_generated',
          createdByTeacherId: teacherId
        })
      ).filter((q: Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'>) => q.prompt.length > 0);

      if (aiOutputLanguage === 'Bilingual') {
        const incompleteBilingual = generated.some(question =>
          !question.promptHindi?.trim() ||
          (question.type === 'mcq' && (
            !question.optionsHindi ||
            question.optionsHindi.length !== (question.options?.length || 0) ||
            !question.correctAnswerHindi?.trim()
          ))
        );
        if (incompleteBilingual) {
          throw new Error('AI did not provide complete Hindi question/option pairs. Try again or generate in English and add translations manually.');
        }
      }

      setAiPreview(generated);
      if (generated.length === 0) {
        showToast('AI returned no questions. Try refining the topic.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'AI Question Generator is unavailable.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveAiPreview = () => {
    if (aiPreview.length === 0) return;
    bulkAddQuestions(aiPreview);
    showToast(
      aiPreviewIsDemo
        ? `Saved ${aiPreview.length} local demo samples to Question Bank.`
        : `Saved ${aiPreview.length} AI questions to Question Bank.`,
      'success'
    );
    setAiPreview([]);
    setAiPreviewIsDemo(false);
    setShowAiModal(false);
  };

  const handleRequestQuestionRevision = async () => {
    if (!revisionQuestion || !currentOrg?.id || !revisionFeedback.trim()) {
      showToast('Write specific revision instructions first.', 'error');
      return;
    }

    setRevisionLoading(true);
    setRevisionPreview(null);
    setRevisionPreviewIsDemo(false);
    try {
      if (isLocalShowcaseSession) {
        setRevisionPreview(createDemoRevisionPreview());
        setRevisionPreviewIsDemo(true);
        showToast('Loaded an illustrative revision sample; it is not based on the selected question.', 'success');
        return;
      }

      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in required.');
      const resp = await fetch('/api/ai/revise-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          orgId: currentOrg.id,
          feedback: revisionFeedback.trim(),
          question: revisionQuestion,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data?.error || 'Could not revise question.');

      const item = data.question || {};
      if (typeof item.prompt !== 'string' || !item.prompt.trim()) {
        throw new Error('AI returned an invalid question preview.');
      }
      setRevisionPreview({
        prompt: item.prompt,
        promptHindi: typeof item.promptHindi === 'string' ? item.promptHindi : undefined,
        options: Array.isArray(item.options) ? item.options.map(String) : undefined,
        optionsHindi: Array.isArray(item.optionsHindi) ? item.optionsHindi.map(String) : undefined,
        correctAnswer: typeof item.correctAnswer === 'string' ? item.correctAnswer : revisionQuestion.correctAnswer,
        correctAnswerHindi: typeof item.correctAnswerHindi === 'string' ? item.correctAnswerHindi : revisionQuestion.correctAnswerHindi,
        solution: typeof item.solution === 'string' ? item.solution : revisionQuestion.solution,
        solutionHindi: typeof item.solutionHindi === 'string' ? item.solutionHindi : revisionQuestion.solutionHindi,
        type: ['mcq', 'numerical', 'short_answer', 'long_answer'].includes(item.type) ? item.type : revisionQuestion.type,
        difficulty: ['easy', 'medium', 'hard'].includes(item.difficulty) ? item.difficulty : revisionQuestion.difficulty,
        marks: Number.isFinite(Number(item.marks)) ? Number(item.marks) : revisionQuestion.marks,
        negativeMarks: Number.isFinite(Number(item.negativeMarks)) ? Number(item.negativeMarks) : revisionQuestion.negativeMarks,
      });
    } catch (error: any) {
      showToast(error?.message || 'Could not revise question.', 'error');
    } finally {
      setRevisionLoading(false);
    }
  };

  const handleApplyQuestionRevision = () => {
    if (!revisionQuestion || !revisionPreview || revisionPreviewIsDemo) return;
    updateQuestion(revisionQuestion.id, revisionPreview);
    showToast('Revised question saved to the Question Bank.', 'success');
    setRevisionQuestion(null);
    setRevisionFeedback('');
    setRevisionPreview(null);
  };

  const handleScanAndExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanFile) {
      showToast('Select a PDF, Word/PPT file, or image to scan.', 'error');
      return;
    }
    setScanLoading(true);
    setScanMarkdown('');
    setScanQuestions([]);
    setScanIsDemoSample(false);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        showToast('Sign in with a Firebase session to use Document Scan.', 'error');
        setScanLoading(false);
        return;
      }

      const safeName = scanFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `study-materials/${currentOrg.id}/scan-${Date.now()}-${safeName}`;
      const fileUrl = await uploadFileToStorage(storagePath, scanFile, scanFile.type || 'application/pdf');

      const resp = await fetch('/api/doc/parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          fileUrl,
          filename: scanFile.name,
          preferOcr: scanPreferOcr,
          extractQuestions: true,
          subject: scanSubject,
          chapter: scanChapter.trim() || 'Imported',
          topic: scanTopic.trim() || 'Scanned Sheet'
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Document parsing failed.');
      }

      setScanMarkdown(data.markdown || '');
      setScanEngine(data.engine || 'docling');
      setScanIsDemoSample(false);

      const extracted = (Array.isArray(data.questions) ? data.questions : []).map(
        (item: any): Omit<QuestionItem, 'id' | 'orgId' | 'createdAt'> => ({
          branchId: defaultBranchId,
          subject: scanSubject,
          classGrade: myBatches[0]?.classGrade || 'Class 10',
          board: 'CBSE',
          chapter: scanChapter.trim() || 'Imported',
          topic: scanTopic.trim() || 'Scanned Sheet',
          type: ['mcq', 'numerical', 'short_answer', 'long_answer'].includes(item.type) ? item.type : 'mcq',
          difficulty: 'medium',
          prompt: String(item.prompt || '').trim(),
          promptHindi: typeof item.promptHindi === 'string' ? item.promptHindi.trim() : undefined,
          options: Array.isArray(item.options) ? item.options.map(String) : undefined,
          optionsHindi: Array.isArray(item.optionsHindi) ? item.optionsHindi.map(String) : undefined,
          correctAnswer: String(item.correctAnswer || ''),
          correctAnswerHindi: typeof item.correctAnswerHindi === 'string' ? item.correctAnswerHindi : undefined,
          solution: item.solution ? String(item.solution) : undefined,
          solutionHindi: typeof item.solutionHindi === 'string' ? String(item.solutionHindi) : undefined,
          marks: Number(item.marks) || 1,
          negativeMarks: 0,
          sourceType: 'ocr_imported',
          createdByTeacherId: teacherId
        })
      ).filter((q: { prompt: string }) => q.prompt.length > 0);

      setScanQuestions(extracted);
      showToast(`Parsed via ${data.engine || 'docling'} (${extracted.length} questions extracted).`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not parse document.', 'error');
    } finally {
      setScanLoading(false);
    }
  };

  const handleLoadDemoScanSample = () => {
    if (!isLocalShowcaseSession) return;
    setScanMarkdown(createDemoScanMarkdown());
    setScanEngine('Local demo fixture (not OCR)');
    setScanQuestions(createDemoQuestionSamples(defaultBranchId, teacherId).slice(0, 2));
    setScanIsDemoSample(true);
    showToast('Loaded sample extraction output. No file was uploaded or scanned.', 'success');
  };

  const handleSaveScannedQuestions = () => {
    if (scanQuestions.length === 0) return;
    bulkAddQuestions(scanQuestions);
    showToast(
      scanIsDemoSample
        ? `Saved ${scanQuestions.length} local demo samples to Question Bank.`
        : `Imported ${scanQuestions.length} questions into Question Bank.`,
      'success'
    );
    setScanQuestions([]);
    setScanMarkdown('');
    setScanFile(null);
    setScanIsDemoSample(false);
    setShowScanModal(false);
  };

  const handleAutoPickBlueprint = () => {
    const picked = selectQuestionsForBlueprint(questions, {
      subject: paperSubject,
      topic: blueprintTopic === 'all' ? undefined : blueprintTopic,
      difficulty: 'all',
      count: blueprintCount
    });
    if (picked.length === 0) {
      showToast('No questions in the bank match this subject/topic yet.', 'error');
      return;
    }
    setSelectedQIds(picked.map(q => q.id));
    showToast(`Selected ${picked.length} questions for this paper.`, 'success');
  };

  const handleCreateTestPaper = async (publishNow: boolean) => {
    if (!paperTitle.trim()) { showToast('Enter a Test Paper title.', 'error'); return; }
    const ym = new Date().toISOString().slice(0,7);
    const papersThisMonth = testPapers.filter(p => (p.createdAt || '').slice(0,7) === ym).length;
    if (!isUnlimited(examEntitlements.maxPapersPerMonth) && papersThisMonth >= examEntitlements.maxPapersPerMonth) {
      showToast('Monthly paper creation quota reached for this plan.', 'error'); return;
    }
    if (publishNow && !isUnlimited(examEntitlements.maxActiveOnlineTests) && (paperMode === 'online' || paperMode === 'both')) {
      const activeCount = testPapers.filter(p => p.status === 'published' && (p.mode === 'online' || p.mode === 'both')).length;
      if (activeCount >= examEntitlements.maxActiveOnlineTests) {
        showToast('Active online test quota reached. Close an existing test or upgrade plan.', 'error'); return;
      }
    }
    if (selectedQIds.length === 0) { showToast('Select at least 1 question for the test paper.', 'error'); return; }
    const totalMarks = computePaperMarks(selectedQuestions);
    const passingMarks = Math.ceil(totalMarks * 0.35);
    const duration = Math.max(5, Number(paperDuration) || 30);
    if (!paperDraftValidation.ok) { showToast(paperDraftValidation.errors[0], 'error'); return; }

    let blueprintSections: TestPaperSection[] | undefined;
    if (paperFormatProfile) {
      if (publishNow && paperFormatProfile.status !== 'approved') {
        showToast('Approve the analysed blueprint before publishing.', 'error');
        return;
      }
      blueprintSections = assignQuestionsToBlueprint(paperFormatProfile, selectedQuestions);
      const blueprintValidation = validatePaperBlueprint(paperFormatProfile, selectedQuestions, blueprintSections);
      if (!blueprintValidation.ok) {
        showToast(blueprintValidation.errors[0], 'error');
        return;
      }
      for (const section of paperFormatProfile.sections) {
        const paperSection = blueprintSections.find(item => item.title === section.title);
        const sectionQuestions = (paperSection?.questionIds || [])
          .map(id => selectedQuestions.find(question => question.id === id))
          .filter((question): question is QuestionItem => Boolean(question));
        const difficultyErrors = validateDifficultyMix(
          sectionQuestions,
          section.easyPercent,
          section.mediumPercent,
          section.hardPercent
        );
        if (difficultyErrors.length > 0) {
          showToast(difficultyErrors[0], 'error');
          return;
        }
      }
    }
    if (paperDraftValidation.warnings.length > 0 && publishNow) {
      const okWarn = window.confirm(`Paper warnings:\n- ${paperDraftValidation.warnings.slice(0,4).join('\n- ')}\n\nContinue?`);
      if (!okWarn) return;
    }
    if (publishNow) {
      const presetForConfirm = EXAM_CATALOG.find(p => p.id === paperExamPresetId);
      const formatProfilePreview = [
        presetForConfirm ? `Preset: ${presetForConfirm.examName}` : 'Preset: Custom',
        `Subject: ${paperSubject}`,
        `Questions: ${selectedQIds.length}`,
        `Total Marks: ${totalMarks}`,
        `Duration: ${duration} min`,
        paperFormatDocId ? 'Format reference attached' : 'No format reference attached',
      ].join('\n');
      const ok = window.confirm(`Confirm paper format before publishing:\n\n${formatProfilePreview}\n\nContinue?`);
      if (!ok) return;
    }
    const primaryBatchId = paperBatchIds[0] || myBatches[0]?.id || '';

    let linkedExamId: string | undefined;
    if (publishNow && primaryBatchId) {
      const createdExam = createExam({
        branchId: defaultBranchId,
        batchId: primaryBatchId,
        title: paperTitle.trim(),
        subject: paperSubject,
        examDate: new Date().toISOString().split('T')[0],
        timeSlot: `${paperDuration} mins`,
        maxMarks: totalMarks,
        passingMarks,
        status: 'upcoming',
        examKind: 'unit'
      });
      linkedExamId = createdExam.id;
    }

    const preset = EXAM_CATALOG.find(p => p.id === paperExamPresetId);
    const paperPayload: Omit<TestPaper, 'id' | 'orgId' | 'createdAt'> = {
      branchId: defaultBranchId,
      examId: linkedExamId,
      title: paperTitle.trim(),
      subject: paperSubject,
      examCategory: preset?.category,
      examName: preset?.examName,
      batchIds: paperBatchIds.length > 0 ? paperBatchIds : (primaryBatchId ? [primaryBatchId] : []),
      mode: paperMode,
      durationMinutes: Math.max(5, Number(paperDuration) || 30),
      totalMarks,
      passingMarks,
      questionIds: selectedQIds,
      sections: blueprintSections,
      instructions: paperInstructions.trim(),
      scheduledStart: paperScheduledStart ? new Date(paperScheduledStart).toISOString() : undefined,
      scheduledEnd: paperScheduledEnd ? new Date(paperScheduledEnd).toISOString() : undefined,
      showSolutionsAfterSubmit: true,
      sourceDocumentIds: paperSourceDocIds.length ? paperSourceDocIds : undefined,
      formatDocumentId: paperFormatDocId || undefined,
      status: publishNow ? 'published' : 'draft',
      version: 1,
      approvedAt: publishNow ? new Date().toISOString() : undefined,
      approvedBy: publishNow ? teacherId : undefined,
      formatProfile: JSON.stringify({
        preset: preset ? { id: preset.id, examName: preset.examName, category: preset.category } : null,
        mode: paperMode,
        durationMinutes: Math.max(5, Number(paperDuration) || 30),
        totalMarks,
        questionCount: selectedQIds.length,
        negativeMarkingDefault: Number(paperNegativeMarking) || 0,
        sectionScheme: paperSectionScheme.trim() || undefined,
        formatNotes: paperFormatNotes.trim() || undefined,
        formatReferenceDocId: paperFormatDocId || undefined,
        analysedProfile: paperFormatProfile || undefined,
      }),
      createdByTeacherId: teacherId
    };

    let validationWarnings: string[] = [];
    if (isLocalShowcaseSession) {
      createTestPaper(paperPayload);
    } else {
      const newPaper: TestPaper = {
        ...paperPayload,
        id: `tp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        orgId: currentOrg.id,
        createdAt: new Date().toISOString(),
      };
      try {
        const result = await saveExamPaperRemote(newPaper);
        syncTestPaper(result.paper);
        validationWarnings = result.warnings || [];
      } catch (error: any) {
        showToast(error?.message || 'Could not save paper.', 'error');
        return;
      }
    }

    setPaperTitle('');
    setSelectedQIds([]);
    setPaperScheduledStart('');
    setPaperScheduledEnd('');
    setPaperSourceDocIds([]);
    setPaperFormatDocId('');
    if (isLocalShowcaseSession) {
      await logExamEvent(publishNow ? 'published' : 'closed', { message: publishNow ? `Paper created & published: ${paperTitle.trim()}` : `Paper draft created: ${paperTitle.trim()}` });
    }
    showToast(publishNow ? 'Test Paper published to batches!' : 'Test Paper saved as draft.', 'success');
    if (validationWarnings.length > 0) {
      showToast(`Validation note: ${validationWarnings[0]}${validationWarnings.length > 1 ? ` (+${validationWarnings.length - 1} more)` : ''}`, 'warning');
    }
  };

  const handleUploadStudyNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) {
      showToast('Please enter a title for the study material.', 'error');
      return;
    }
    if (!noteFile && !noteMarkdown.trim()) {
      showToast('Upload a PDF/file or enter study notes content.', 'error');
      return;
    }

    setUploadingNote(true);
    try {
      let fileUrl = '#';
      let fileSize = 'Notes';

      if (noteFile) {
        const safeName = noteFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `study-materials/${currentOrg.id}/${Date.now()}-${safeName}`;
        fileUrl = await uploadFileToStorage(storagePath, noteFile, noteFile.type || 'application/pdf');
        const kb = Math.round(noteFile.size / 1024);
        fileSize = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, kb)} KB`;
      } else {
        fileSize = `${Math.max(1, Math.round(noteMarkdown.length / 1024))} KB`;
      }

      const targetBatch = myBatches.find(b => b.id === noteBatchId);
      addStudyMaterial({
        branchId: targetBatch?.branchId || defaultBranchId,
        batchId: noteBatchId || undefined,
        title: noteTitle.trim(),
        subject: noteSubject,
        classGrade: targetBatch?.classGrade,
        type: noteType,
        fileUrl,
        fileSize,
        extractedMarkdown: noteMarkdown.trim() || undefined,
        chapterTopic: noteChapterTopic.trim() || undefined,
        uploadedByTeacherId: teacherId
      });

      setNoteTitle('');
      setNoteChapterTopic('');
      setNoteMarkdown('');
      setNoteFile(null);
      showToast('Study material published to students!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload study material.', 'error');
    } finally {
      setUploadingNote(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Studio Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#1E1F20] p-2 rounded-2xl border border-[var(--fb-border)]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(() => {
            const pendingReviews = testAttempts.filter(a => a.status === 'submitted').length;
            return [
            { id: 'bank' as StudioSubTab, label: `Question Bank (${questions.length})`, icon: Layers, badge: undefined as number | undefined },
            { id: 'library' as StudioSubTab, label: `Exam Library (${examDocs.length})`, icon: BookOpen, badge: undefined as number | undefined },
            { id: 'papers' as StudioSubTab, label: `Test & Paper Builder (${testPapers.length})`, icon: FileText, badge: pendingReviews > 0 ? pendingReviews : undefined },
            { id: 'series' as StudioSubTab, label: `Test Series (${testSeries.length})`, icon: Layers, badge: undefined as number | undefined },
            { id: 'notes' as StudioSubTab, label: `Notes & PDFs (${studyMaterials.length})`, icon: BookOpen, badge: undefined as number | undefined }
          ];
          })().map(tab => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-[#FFA000] text-slate-950 shadow-sm'
                    : 'text-[#5F6368] dark:text-[#9AA0A6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${active ? 'bg-slate-950/15 text-slate-950' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {subTab === 'bank' && (
          <div className="flex flex-wrap items-center gap-2">
            <ConsoleButton variant="secondary" size="sm" onClick={handleLoadDemoData}>
              Load Demo Data
            </ConsoleButton>
            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<Download className="w-3.5 h-3.5 text-emerald-600" />}
              onClick={handleExportQuestionBank}
            >
              Export CSV
            </ConsoleButton>
            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<Upload className="w-3.5 h-3.5 text-violet-600" />}
              onClick={() => questionImportInputRef.current?.click()}
            >
              Import CSV / JSON
            </ConsoleButton>
            <input
              ref={questionImportInputRef}
              type="file"
              accept=".csv,text/csv,.json,application/json"
              className="hidden"
              onChange={handleImportQuestionBank}
            />
            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<Upload className="w-3.5 h-3.5 text-sky-600" />}
              onClick={() => setShowScanModal(true)}
            >
              Scan PDF / Image
            </ConsoleButton>
            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<Sparkles className="w-3.5 h-3.5 text-[#E65100]" />}
              onClick={() => setShowAiModal(true)}
            >
              Generate with AI
            </ConsoleButton>
            <ConsoleButton
              variant="primary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowAddQModal(true)}
            >
              Add Question
            </ConsoleButton>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* SUB-TAB: EXAM LIBRARY (folders + source/format documents)     */}
      {/* ============================================================ */}
      {subTab === 'library' && (
        <div className="space-y-4">
          <ConsoleCard
            title="Exam Library"
            subtitle="Store syllabus/content PDFs and past-paper format references. Tag docs so AI uses them correctly (content source vs format reference)."
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-1 space-y-3">
                <div className="rounded-xl border border-[var(--fb-border)] p-3 bg-[#F8F9FA] dark:bg-[#1a1b1c]">
                  <p className="text-xs font-semibold text-[#202124] dark:text-[#E8EAED] mb-2">Create folder</p>
                  <input value={newFolderName} onChange={e => setNewFolderName(e.target.value)} placeholder="Folder name (e.g. Class 10 Maths)" className="w-full px-3 py-2 rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#121314] text-sm" />
                  <input value={newFolderSubject} onChange={e => setNewFolderSubject(e.target.value)} placeholder="Subject (optional)" className="mt-2 w-full px-3 py-2 rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#121314] text-sm" />
                  <div className="mt-2">
                    <ConsoleButton variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleCreateFolder}>Create Folder</ConsoleButton>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--fb-border)] overflow-hidden">
                  <button type="button" onClick={() => setSelectedFolderId('all')} className={`w-full text-left px-3 py-2 text-sm border-b border-[var(--fb-border)] ${selectedFolderId==='all' ? 'bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 font-semibold' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'}`}>
                    All documents ({examDocs.length})
                  </button>
                  <div className="max-h-[320px] overflow-auto">
                    {visibleExamFolders.length === 0 && <p className="px-3 py-3 text-xs text-[#5F6368]">No folders yet.</p>}
                    {visibleExamFolders.map(folder => (
                      <div key={folder.id} className={`flex items-center gap-2 px-3 py-2 border-b last:border-b-0 border-[var(--fb-border)] ${selectedFolderId===folder.id ? 'bg-amber-50 dark:bg-amber-950/20' : ''}`}>
                        <button type="button" onClick={() => setSelectedFolderId(folder.id)} className="flex-1 text-left min-w-0">
                          <p className={`text-sm truncate ${selectedFolderId===folder.id ? 'font-semibold text-amber-800 dark:text-amber-300' : 'text-[#202124] dark:text-[#E8EAED]'}`}>{folder.name}</p>
                          <p className="text-[11px] text-[#5F6368] truncate">{folder.subject || 'All subjects'} | {examDocs.filter(d=>d.folderId===folder.id).length} docs</p>
                        </button>
                        <button type="button" onClick={() => handleDeleteFolder(folder.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Delete folder"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2 space-y-3">
                <div className="rounded-xl border border-[var(--fb-border)] p-3 bg-[#F8F9FA] dark:bg-[#1a1b1c]">
                  <p className="text-xs font-semibold text-[#202124] dark:text-[#E8EAED] mb-2">Upload document</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <input value={libraryTitle} onChange={e => setLibraryTitle(e.target.value)} placeholder="Document title (optional)" disabled={isLocalShowcaseSession} className="px-3 py-2 rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#121314] text-sm disabled:opacity-50" />
                    <select value={libraryDocRole} onChange={e => setLibraryDocRole(e.target.value as ExamLibraryDocRole)} disabled={isLocalShowcaseSession} className="px-3 py-2 rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#121314] text-sm disabled:opacity-50">
                      <option value="content_source">Content source (syllabus/notes/book)</option>
                      <option value="format_reference">Format reference (past paper/sample paper)</option>
                    </select>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input type="file" accept=".pdf,image/*,.doc,.docx,.txt" onChange={e => setLibraryFile(e.target.files?.[0] || null)} disabled={isLocalShowcaseSession} className="text-xs disabled:opacity-50" />
                    <ConsoleButton variant="primary" size="sm" icon={<Upload className="w-3.5 h-3.5" />} onClick={handleUploadExamDoc} disabled={libraryUploading || isLocalShowcaseSession}>
                      {isLocalShowcaseSession ? 'Pilot backend required' : libraryUploading ? 'Uploading...' : 'Upload to Library'}
                    </ConsoleButton>
                    <span className="text-[11px] text-[#5F6368]">{isLocalShowcaseSession ? 'Folder management is local. File upload and indexing require the authenticated pilot backend.' : selectedFolderId === 'all' ? 'Select a folder (or first folder will be used).' : 'Uploading into selected folder.'}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--fb-border)] overflow-hidden">
                  <div className="px-3 py-2 border-b border-[var(--fb-border)] bg-white dark:bg-[#1E1F20] flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#202124] dark:text-[#E8EAED]">Documents</p>
                    <p className="text-[11px] text-[#5F6368]">{visibleExamDocs.length} shown</p>
                  </div>
                  {visibleExamDocs.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-[#5F6368]">{isLocalShowcaseSession ? 'No documents in this local showcase. File upload and indexing require the authenticated pilot backend.' : 'No documents yet. Upload a syllabus/content PDF or a past-paper format reference.'}</div>
                  ) : (
                    <div className="divide-y divide-[var(--fb-border)]">
                      {visibleExamDocs.map(doc => (
                        <div key={doc.id} className="px-3 py-3 flex items-start gap-3 bg-white dark:bg-[#1E1F20]">
                          <div className="mt-0.5 w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-950/30 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4 text-orange-600" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium text-[#202124] dark:text-[#E8EAED] truncate">{doc.title}</p>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${doc.role === 'format_reference' ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'}`}>
                                {doc.role === 'format_reference' ? 'Format reference' : 'Content source'}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{doc.status}</span>
                            </div>
                            <p className="text-[11px] text-[#5F6368] mt-0.5 truncate">{doc.fileName}{doc.fileSize ? ` | ${doc.fileSize}` : ''}{doc.subject ? ` | ${doc.subject}` : ''}</p>
                            <p className="text-[11px] text-[#5F6368] truncate">Folder: {visibleExamFolders.find(f=>f.id===doc.folderId)?.name || doc.folderId}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button type="button" onClick={() => handleIndexExamDoc(doc)} disabled={indexingDocId===doc.id} className="p-2 rounded-lg hover:bg-amber-50 text-amber-700 disabled:opacity-50" title="Index for AI (extract + chunk)"><Sparkles className="w-4 h-4" /></button>
                            <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#5F6368]" title="Preview / download"><Eye className="w-4 h-4" /></a>
                            <button type="button" onClick={() => handleDeleteExamDoc(doc)} className="p-2 rounded-lg hover:bg-red-50 text-red-500" title="Delete"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </ConsoleCard>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 1: QUESTION BANK                                          */}
      {/* ================================================================= */}
      {subTab === 'bank' && (
        <ConsoleCard
          title="Subject & Topic Question Bank"
          subtitle="Build reusable MCQ, numerical, and subjective questions for online & offline tests"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mb-4">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search topic or prompt..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
              />
            </div>
            <select
              value={filterSubject}
              onChange={e => setFilterSubject(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
            >
              <option value="all">All Subjects</option>
              {subjectOptions.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={filterDifficulty}
              onChange={e => setFilterDifficulty(e.target.value as DifficultyLevel | 'all')}
              className="px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value as QuestionType | 'all')}
              className="px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
            >
              <option value="all">All Types</option>
              <option value="mcq">MCQ</option>
              <option value="numerical">Numerical</option>
              <option value="short_answer">Short Answer</option>
              <option value="long_answer">Long Answer</option>
            </select>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">
              No questions yet. Click <strong>Add Question</strong> or <strong>Generate with AI</strong> to populate your bank.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-2xl border border-[var(--fb-border)] bg-slate-50/60 dark:bg-white/[0.02] flex items-start justify-between gap-3"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                        {q.subject}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {q.chapter} | {q.topic}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200 uppercase">
                        {q.type.replace('_', ' ')}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 capitalize">
                        {q.difficulty} | {q.marks}m
                      </span>
                      {q.sourceType === 'ai_generated' && (
                        <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200">
                          AI
                        </span>
                      )}
                      {q.sourceType === 'demo_sample' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          DEMO SAMPLE
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Q{idx + 1}. {q.prompt}
                    </p>
                    {q.promptHindi && <p className="text-xs font-semibold" lang="hi">{q.promptHindi}</p>}
                    {q.options && q.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                        {q.options.map((opt, oIdx) => (
                          <div
                            key={oIdx}
                            className={`px-2 py-1 rounded-lg ${
                              opt === q.correctAnswer
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-semibold'
                                : ''
                            }`}
                          >
                            {String.fromCharCode(65 + oIdx)}) {opt}
                            {q.optionsHindi?.[oIdx] ? <span lang="hi"> / {q.optionsHindi[oIdx]}</span> : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRevisionQuestion(q);
                      setRevisionFeedback('');
                      setRevisionPreview(null);
                      setRevisionPreviewIsDemo(false);
                    }}
                    className="p-1.5 text-slate-400 hover:text-amber-600 cursor-pointer"
                    title="Give AI feedback to revise this question"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteQuestion(q.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Delete question"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </ConsoleCard>
      )}

      {subTab === 'series' && (
        <div className="space-y-4">
          <ConsoleCard title="Test Series (JEE/NEET / Uttarakhand Govt / Custom)" subtitle="Group papers into a series for mock tests, PYQs, and exam-prep batches.">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="space-y-3">
                <input value={seriesTitle} onChange={e=>setSeriesTitle(e.target.value)} placeholder="Series title (e.g. UKSSSC Group C Mock Series)" className="w-full px-3 py-2 rounded-lg border border-[var(--fb-border)] bg-transparent text-sm" />
                <select value={seriesExamPresetId} onChange={e=>setSeriesExamPresetId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C] text-sm">
                  <option value="">Exam category (optional)</option>
                  {EXAM_CATALOG.map(p => <option key={p.id} value={p.id}>{EXAM_CATEGORY_LABELS[p.category]} - {p.examName}</option>)}
                </select>
                <textarea value={seriesDescription} onChange={e=>setSeriesDescription(e.target.value)} rows={3} placeholder="Description (syllabus coverage, schedule, instructions)" className="w-full px-3 py-2 rounded-lg border border-[var(--fb-border)] bg-transparent text-sm" />
                <div className="max-h-40 overflow-auto border border-[var(--fb-border)] rounded-lg p-2 space-y-1">
                  <p className="text-[11px] font-semibold text-[#5F6368] mb-1">Include papers</p>
                  {testPapers.length===0 && <p className="text-[11px] text-[#5F6368]">Create papers first.</p>}
                  {testPapers.map(p => (
                    <label key={p.id} className="flex items-center gap-2 text-[11px]">
                      <input type="checkbox" checked={seriesPaperIds.includes(p.id)} onChange={e=>setSeriesPaperIds(prev=>e.target.checked?[...prev,p.id]:prev.filter(id=>id!==p.id))} />
                      <span className="truncate">{p.title}</span>
                    </label>
                  ))}
                </div>
                <ConsoleButton variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleCreateSeries}>Create Test Series</ConsoleButton>
              </div>
              <div className="lg:col-span-2 space-y-2">
                {testSeries.length === 0 ? <p className="text-sm text-[#5F6368] p-4 border border-[var(--fb-border)] rounded-xl">No test series yet. Create one for JEE/NEET or Uttarakhand govt exam prep.</p> : testSeries.map(series => (
                  <div key={series.id} className="p-3 rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#1E1F20]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap"><h4 className="text-sm font-bold">{series.title}</h4><span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">{series.status}</span>{series.examName && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">{series.examName}</span>}</div>
                        {series.description && <p className="text-[11px] text-[#5F6368] mt-1">{series.description}</p>}
                        <p className="text-[11px] text-[#5F6368] mt-1">{series.paperIds.length} papers - {series.isFree ? 'Free' : 'Paid'}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <ConsoleButton variant="secondary" size="sm" onClick={()=>void handleToggleTestSeries(series)}>{series.status==='published'?'Unpublish':'Publish'}</ConsoleButton>
                        <button type="button" onClick={()=>void handleDeleteTestSeries(series.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ConsoleCard>
        </div>
      )}
      {/* ================================================================= */}
{subTab === 'papers' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#1E1F20] p-3"><p className="text-[11px] text-[#5F6368]">Question Bank</p><p className="text-xl font-bold text-[#202124] dark:text-[#E8EAED]">{questions.length}</p></div>
          <div className="rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#1E1F20] p-3"><p className="text-[11px] text-[#5F6368]">Papers</p><p className="text-xl font-bold text-[#202124] dark:text-[#E8EAED]">{testPapers.length}</p></div>
          <div className="rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#1E1F20] p-3"><p className="text-[11px] text-[#5F6368]">Attempts</p><p className="text-xl font-bold text-[#202124] dark:text-[#E8EAED]">{testAttempts.filter(a => a.status === 'submitted' || a.status === 'graded').length}/{testAttempts.length}</p></div>
          <div className="rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#1E1F20] p-3"><p className="text-[11px] text-[#5F6368]">Avg (Graded)</p><p className="text-xl font-bold text-[#202124] dark:text-[#E8EAED]">{(() => { const g=testAttempts.filter(a=>a.status==='graded'&& (a.maxScore||0)>0); if(!g.length) return 'N/A'; return (g.reduce((sum,a)=>sum+((a.score||0)/(a.maxScore||1))*100,0)/g.length).toFixed(1)+'%'; })()}</p></div>
        </div>
      )}

            {/* SUB-TAB 2: TEST & QUESTION PAPER BUILDER                          */}
      {/* ================================================================= */}
      {subTab === 'papers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-12 grid grid-cols-2 md:grid-cols-4 gap-3">
            {(() => {
              const ym = new Date().toISOString().slice(0,7);
              const usage = usageCounters.find(u => u.yearMonth === ym) || { aiQuestionsGenerated:0, docScans:0, papersCreated:0, onlineAttempts:0, exports:0 } as any;
              const cards = [
                { label: 'AI questions / month', used: usage.aiQuestionsGenerated || 0, limit: examEntitlements.maxAiQuestionsPerMonth },
                { label: 'Active online tests', used: activeOnlineTests, limit: examEntitlements.maxActiveOnlineTests },
                { label: 'Online attempts / month', used: usage.onlineAttempts || 0, limit: examEntitlements.maxOnlineAttemptsPerMonth },
                { label: 'Doc scans / month', used: usage.docScans || 0, limit: examEntitlements.maxDocScansPerMonth },
              ];
              return cards.map(c => (
                <div key={c.label} className="p-3 rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#1E1F20]">
                  <p className="text-[11px] text-[#5F6368]">{c.label}</p>
                  <p className="text-sm font-bold">{c.used} / {isUnlimited(c.limit) ? 'Unlimited' : c.limit}</p>
                </div>
              ));
            })()}
          </div>
          <div className="lg:col-span-7">
            <ConsoleCard
              title="Create Online / Offline Test Paper"
              subtitle="Select questions manually or auto-pick by topic blueprint"
            >
              <div className="space-y-3">
                <div className="rounded-xl border border-amber-200/60 bg-amber-50/60 dark:bg-amber-950/10 p-3 space-y-2">
                  <label className="block text-[11px] font-semibold">Exam Preset (JEE/NEET / Uttarakhand Govt / Board)</label>
                  <select value={paperExamPresetId} onChange={e => { const id=e.target.value; setPaperExamPresetId(id); const p=EXAM_CATALOG.find(x=>x.id===id); if(p){ setPaperTitle(p.label); setPaperSubject(p.subjects[0] || paperSubject); setPaperDuration(p.durationMinutes); setPaperInstructions(p.instructions); setPaperMode(p.mode); } }} className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]">
                    <option value="">Custom / Manual</option>
                    {(['JEE_NEET','UTTARAKHAND_GOVT','GOVT_EXAMS','BOARD_SCHOOL'] as const).map(cat => (
                      <optgroup key={cat} label={EXAM_CATEGORY_LABELS[cat]}>
                        {EXAM_CATALOG.filter(p=>p.category===cat).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                      </optgroup>
                    ))}
                  </select>
                  <p className="text-[10px] text-[#5F6368]">Presets auto-fill duration/instructions/subject for JEE/NEET, UKPSC/UKSSSC, Patwari/Police, board tests.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Test Title</label>
                    <input
                      type="text"
                      value={paperTitle}
                      onChange={e => setPaperTitle(e.target.value)}
                      placeholder="e.g. Unit Test 3 - Electrostatics"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Subject</label>
                    <select
                      value={paperSubject}
                      onChange={e => setPaperSubject(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                    >
                      {subjectOptions.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Delivery Mode</label>
                    <select
                      value={paperMode}
                      onChange={e => setPaperMode(e.target.value as 'online' | 'offline' | 'both')}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                    >
                      <option value="both">Online + Offline Print</option>
                      <option value="online">Online CBT Only</option>
                      <option value="offline">Offline Print Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Duration (mins)</label>
                    <input
                      type="number"
                      min={5}
                      value={paperDuration}
                      onChange={e => setPaperDuration(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Target Batch</label>
                    <select
                      value={paperBatchIds[0] || ''}
                      onChange={e => setPaperBatchIds(e.target.value ? [e.target.value] : [])}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                    >
                      {myBatches.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Auto-Pick Blueprint */}
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[140px]">
                    <label className="block text-[10px] font-bold text-amber-900 dark:text-amber-300 mb-1">
                      Auto-Pick Blueprint Topic
                    </label>
                    <input
                      type="text"
                      value={blueprintTopic === 'all' ? '' : blueprintTopic}
                      onChange={e => setBlueprintTopic(e.target.value || 'all')}
                      placeholder="Any topic (or type topic name)"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-300/60 bg-white dark:bg-[#1E1F20]"
                    />
                  </div>
                  <div className="w-20">
                    <label className="block text-[10px] font-bold text-amber-900 dark:text-amber-300 mb-1">Count</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={blueprintCount}
                      onChange={e => setBlueprintCount(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-300/60 bg-white dark:bg-[#1E1F20]"
                    />
                  </div>
                  <ConsoleButton variant="secondary" size="sm" onClick={handleAutoPickBlueprint}>
                    Auto-Pick Questions
                  </ConsoleButton>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Schedule Start (optional)</label>
                    <input type="datetime-local" value={paperScheduledStart} onChange={e => setPaperScheduledStart(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Schedule End (optional)</label>
                    <input type="datetime-local" value={paperScheduledEnd} onChange={e => setPaperScheduledEnd(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Format Reference (optional)</label>
                    <select value={paperFormatDocId} onChange={e => { setPaperFormatDocId(e.target.value); setPaperFormatProfile(null); }} className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]">
                      <option value="">No format reference</option>
                      {examDocs.filter(d => d.role === 'format_reference').map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
                    </select>
                    {isLocalShowcaseSession ? (
                      <ConsoleButton
                        variant="secondary"
                        size="sm"
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                        className="mt-2"
                        onClick={handleLoadDemoFormat}
                      >
                        Load illustrative sample format
                      </ConsoleButton>
                    ) : (
                      <ConsoleButton
                        variant="secondary"
                        size="sm"
                        loading={formatAnalyzing}
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                        className="mt-2"
                        onClick={handleAnalyzeFormat}
                      >
                        Analyze & Review Format
                      </ConsoleButton>
                    )}
                    <label className="block text-[10px] font-semibold mt-3 mb-1">Reuse a saved exam format</label>
                    <select
                      value={reuseFormatPaperId}
                      onChange={e => {
                        const paperId = e.target.value;
                        setReuseFormatPaperId(paperId);
                        if (!paperId) {
                          setPaperFormatProfile(null);
                          setPaperFormatDocId('');
                          return;
                        }
                        const savedPaper = testPapers.find(item => item.id === paperId);
                        if (!savedPaper?.formatProfile) return;
                        try {
                          const savedProfile = JSON.parse(savedPaper.formatProfile)?.analysedProfile as ExamFormatProfile | undefined;
                          if (!savedProfile?.sections?.length) throw new Error('This saved paper has no reusable analysed blueprint.');
                          const now = new Date().toISOString();
                          const reusedProfile: ExamFormatProfile = {
                            ...savedProfile,
                            id: `format_reuse_${paperId}_${Date.now()}`,
                            orgId: currentOrg.id,
                            status: 'draft',
                            version: savedProfile.version || 1,
                            createdBy: teacherId,
                            createdAt: now,
                            updatedAt: now,
                          };
                          setPaperFormatProfile(reusedProfile);
                          setPaperFormatDocId(savedProfile.sourceDocumentId || '');
                          setPaperTitle(reusedProfile.examName);
                          setPaperDuration(reusedProfile.durationMinutes);
                          setPaperInstructions(reusedProfile.instructions.join('\n'));
                          showToast('Saved format loaded as a draft. Review and approve it for this paper.', 'success');
                        } catch (error: any) {
                          showToast(error?.message || 'Could not load the saved format.', 'error');
                        }
                      }}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                    >
                      <option value="">Select a saved paper format</option>
                      {reusableFormatPapers.map(item => (
                        <option key={item.id} value={item.id}>{item.title}</option>
                      ))}
                    </select>
                    {reusableFormatPapers.length === 0 && (
                      <p className="mt-1 text-[10px] text-[#5F6368]">
                        No saved formats yet. Analyze a reference, then save a paper with its blueprint to reuse it here.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Source Docs (optional)</label>
                    <div className="max-h-24 overflow-auto border border-[var(--fb-border)] rounded-xl p-2 space-y-1">
                      {examDocs.filter(d => d.role === 'content_source').length === 0 && <p className="text-[10px] text-[#5F6368]">No content-source docs in library.</p>}
                      {examDocs.filter(d => d.role === 'content_source').map(d => (
                        <label key={d.id} className="flex items-center gap-2 text-[10px]">
                          <input type="checkbox" checked={paperSourceDocIds.includes(d.id)} onChange={(e)=> setPaperSourceDocIds(prev => e.target.checked ? [...prev,d.id] : prev.filter(id=>id!==d.id))} />
                          <span className="truncate">{d.title}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface-alt)] p-3 space-y-2">
                  <p className="text-[11px] font-bold">Format Profile (Paper Builder v2)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1">Default Negative Marking</label>
                      <input type="number" min={0} step={0.25} value={paperNegativeMarking} onChange={e=>setPaperNegativeMarking(e.target.value)} className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold mb-1">Section Scheme</label>
                      <input value={paperSectionScheme} onChange={e=>setPaperSectionScheme(e.target.value)} className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]" placeholder="Section A: MCQ (20) | Section B: Short (10)" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold mb-1">Format Notes / Constraints (used for regeneration)</label>
                    <textarea value={paperFormatNotes} onChange={e=>setPaperFormatNotes(e.target.value)} rows={2} className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]" placeholder="e.g. Follow JEE Main pattern, 4 options, +4/-1, no ambiguous questions, include 30% easy 50% medium 20% hard" />
                  </div>
                </div>

                {paperFormatProfile && (
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold">
                          {paperFormatProfile.sourceTitle?.startsWith('Local showcase sample')
                            ? 'Illustrative Demo Blueprint'
                            : 'Analysed Exam Blueprint'}
                        </p>
                        <p className="text-[10px] text-[#5F6368]">
                          {paperFormatProfile.sourceTitle?.startsWith('Local showcase sample')
                            ? 'Sample values only; not extracted from an uploaded paper or official exam notice.'
                            : 'Review every extracted value before generating or publishing.'}
                        </p>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {paperFormatProfile.status === 'approved' ? 'Approved' : 'Draft'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Exam Name</label>
                        <input
                          value={paperFormatProfile.examName}
                          onChange={e => setPaperFormatProfile(prev => prev ? { ...prev, examName: e.target.value, status: 'draft', updatedAt: new Date().toISOString() } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Duration</label>
                        <input
                          type="number"
                          min={1}
                          value={paperFormatProfile.durationMinutes}
                          onChange={e => setPaperFormatProfile(prev => prev ? { ...prev, durationMinutes: Number(e.target.value), status: 'draft', updatedAt: new Date().toISOString() } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Language</label>
                        <select
                          value={paperFormatProfile.layout.language}
                          onChange={e => setPaperFormatProfile(prev => prev ? { ...prev, layout: { ...prev.layout, language: e.target.value as 'English' | 'Hindi' | 'Bilingual' }, status: 'draft', updatedAt: new Date().toISOString() } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        >
                          <option value="English">English</option>
                          <option value="Hindi">Hindi</option>
                          <option value="Bilingual">Bilingual</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Columns</label>
                        <select
                          value={paperFormatProfile.layout.columns}
                          onChange={e => setPaperFormatProfile(prev => prev ? { ...prev, layout: { ...prev.layout, columns: e.target.value === '2' ? 2 : 1 }, status: 'draft', updatedAt: new Date().toISOString() } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        >
                          <option value="1">Single column</option>
                          <option value="2">Two columns</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 text-[10px] font-semibold pt-5">
                        <input
                          type="checkbox"
                          checked={paperFormatProfile.layout.includeCandidateDetails}
                          onChange={e => setPaperFormatProfile(prev => prev ? { ...prev, layout: { ...prev.layout, includeCandidateDetails: e.target.checked }, status: 'draft', updatedAt: new Date().toISOString() } : prev)}
                        />
                        Candidate details
                      </label>
                      <label className="flex items-center gap-2 text-[10px] font-semibold pt-5">
                        <input
                          type="checkbox"
                          checked={paperFormatProfile.layout.includeAnswerGrid}
                          onChange={e => setPaperFormatProfile(prev => prev ? { ...prev, layout: { ...prev.layout, includeAnswerGrid: e.target.checked }, status: 'draft', updatedAt: new Date().toISOString() } : prev)}
                        />
                        Answer grid
                      </label>
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Instructions</label>
                        <select
                          value={paperFormatProfile.layout.instructionsPosition}
                          onChange={e => setPaperFormatProfile(prev => prev ? { ...prev, layout: { ...prev.layout, instructionsPosition: e.target.value as 'top' | 'before_sections' }, status: 'draft', updatedAt: new Date().toISOString() } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        >
                          <option value="top">At top</option>
                          <option value="before_sections">Before sections</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(['headerText', 'footerText', 'watermarkText'] as const).map(field => (
                        <div key={field}>
                          <label className="block text-[10px] font-semibold mb-1">
                            {field === 'headerText' ? 'Extracted header text' : field === 'footerText' ? 'Extracted footer text' : 'Watermark text'}
                          </label>
                          <input
                            value={paperFormatProfile.visualStyle?.[field] || ''}
                            onChange={e => setPaperFormatProfile(prev => prev ? {
                              ...prev,
                              status: 'draft',
                              visualStyle: { ...prev.visualStyle, headerAlignment: prev.visualStyle?.headerAlignment || 'center', logoPlacement: prev.visualStyle?.logoPlacement || 'left', [field]: e.target.value },
                              updatedAt: new Date().toISOString(),
                            } : prev)}
                            className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                          />
                        </div>
                      ))}
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Layout observations</label>
                        <input
                          value={paperFormatProfile.visualStyle?.layoutNotes || ''}
                          onChange={e => setPaperFormatProfile(prev => prev ? {
                            ...prev,
                            status: 'draft',
                            visualStyle: { ...prev.visualStyle, headerAlignment: prev.visualStyle?.headerAlignment || 'center', logoPlacement: prev.visualStyle?.logoPlacement || 'left', layoutNotes: e.target.value },
                            updatedAt: new Date().toISOString(),
                          } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Logo placement</label>
                        <select
                          value={paperFormatProfile.visualStyle?.logoPlacement || 'left'}
                          onChange={e => setPaperFormatProfile(prev => prev ? {
                            ...prev,
                            status: 'draft',
                            visualStyle: { ...prev.visualStyle, logoPlacement: e.target.value as 'left' | 'center' | 'right', headerAlignment: prev.visualStyle?.headerAlignment || 'center' },
                            updatedAt: new Date().toISOString(),
                          } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">Header alignment</label>
                        <select
                          value={paperFormatProfile.visualStyle?.headerAlignment || 'center'}
                          onChange={e => setPaperFormatProfile(prev => prev ? {
                            ...prev,
                            status: 'draft',
                            visualStyle: { ...prev.visualStyle, headerAlignment: e.target.value as 'left' | 'center' | 'right', logoPlacement: prev.visualStyle?.logoPlacement || 'left' },
                            updatedAt: new Date().toISOString(),
                          } : prev)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {paperFormatProfile.sections.map((section, sectionIndex) => (
                        <div key={section.id} className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-2 rounded-lg border border-amber-200/70 bg-white/70 dark:bg-[#282A2C]/70">
                          <div className="col-span-2">
                            <label className="block text-[9px] font-semibold mb-1">Section</label>
                            <input
                              value={section.title}
                              onChange={e => setPaperFormatProfile(prev => prev ? {
                                ...prev,
                                status: 'draft',
                                sections: prev.sections.map((item, index) => index === sectionIndex ? { ...item, title: e.target.value } : item),
                                updatedAt: new Date().toISOString(),
                              } : prev)}
                              className="w-full px-2 py-1 text-xs rounded border border-[var(--fb-border)] bg-transparent"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-semibold mb-1">Questions</label>
                            <input
                              type="number"
                              min={0}
                              value={section.questionCount}
                              onChange={e => setPaperFormatProfile(prev => prev ? {
                                ...prev,
                                status: 'draft',
                                sections: prev.sections.map((item, index) => index === sectionIndex ? { ...item, questionCount: Number(e.target.value) } : item),
                                updatedAt: new Date().toISOString(),
                              } : prev)}
                              className="w-full px-2 py-1 text-xs rounded border border-[var(--fb-border)] bg-transparent"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-semibold mb-1">Type</label>
                            <select
                              value={section.questionType}
                              onChange={e => setPaperFormatProfile(prev => prev ? {
                                ...prev,
                                status: 'draft',
                                sections: prev.sections.map((item, index) => index === sectionIndex ? { ...item, questionType: e.target.value as ExamFormatSection['questionType'] } : item),
                                updatedAt: new Date().toISOString(),
                              } : prev)}
                              className="w-full px-2 py-1 text-xs rounded border border-[var(--fb-border)] bg-transparent"
                            >
                              <option value="mcq">MCQ</option>
                              <option value="numerical">Numerical</option>
                              <option value="short_answer">Short</option>
                              <option value="long_answer">Long</option>
                              <option value="mixed">Mixed</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[9px] font-semibold mb-1">Marks/Q</label>
                            <input
                              type="number"
                              min={0}
                              step={0.25}
                              value={section.marksPerQuestion}
                              onChange={e => setPaperFormatProfile(prev => prev ? {
                                ...prev,
                                status: 'draft',
                                sections: prev.sections.map((item, index) => index === sectionIndex ? { ...item, marksPerQuestion: Number(e.target.value) } : item),
                                updatedAt: new Date().toISOString(),
                              } : prev)}
                              className="w-full px-2 py-1 text-xs rounded border border-[var(--fb-border)] bg-transparent"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-semibold mb-1">Negative/Q</label>
                            <input
                              type="number"
                              min={0}
                              step={0.25}
                              value={section.negativeMarks}
                              onChange={e => setPaperFormatProfile(prev => prev ? {
                                ...prev,
                                status: 'draft',
                                sections: prev.sections.map((item, index) => index === sectionIndex ? { ...item, negativeMarks: Number(e.target.value) } : item),
                                updatedAt: new Date().toISOString(),
                              } : prev)}
                              className="w-full px-2 py-1 text-xs rounded border border-[var(--fb-border)] bg-transparent"
                            />
                          </div>
                          {(['easyPercent', 'mediumPercent', 'hardPercent'] as const).map(level => (
                            <div key={level}>
                              <label className="block text-[9px] font-semibold mb-1">
                                {level === 'easyPercent' ? 'Easy %' : level === 'mediumPercent' ? 'Medium %' : 'Hard %'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={section[level] ?? ''}
                                onChange={e => setPaperFormatProfile(prev => prev ? {
                                  ...prev,
                                  status: 'draft',
                                  sections: prev.sections.map((item, index) => index === sectionIndex
                                    ? { ...item, [level]: e.target.value === '' ? undefined : Number(e.target.value) }
                                    : item),
                                  updatedAt: new Date().toISOString(),
                                } : prev)}
                                className="w-full px-2 py-1 text-xs rounded border border-[var(--fb-border)] bg-transparent"
                              />
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[#5F6368]">
                        Required: {paperFormatProfile.sections.reduce((sum, section) => sum + section.questionCount, 0)} questions
                        {' • '}{getProfileTotalMarks(paperFormatProfile)} marks
                      </span>
                      <ConsoleButton
                        variant="secondary"
                        size="sm"
                        onClick={() => setPaperFormatProfile(prev => prev ? { ...prev, status: 'approved', version: prev.version + 1, updatedAt: new Date().toISOString() } : prev)}
                      >
                        Approve Blueprint
                      </ConsoleButton>
                    </div>
                  </div>
                )}

                {/* Question Picker List */}
                <div className="max-h-56 overflow-y-auto space-y-1.5 border border-[var(--fb-border)] rounded-xl p-2.5">
                  {questions.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">
                      Add questions in the Question Bank tab first.
                    </p>
                  ) : (
                    questions.map(q => {
                      const checked = selectedQIds.includes(q.id);
                      return (
                        <label
                          key={q.id}
                          className={`flex items-start gap-2.5 p-2 rounded-lg cursor-pointer text-xs ${
                            checked ? 'bg-amber-50 dark:bg-amber-950/30' : 'hover:bg-black/[0.02]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedQIds(prev =>
                                prev.includes(q.id) ? prev.filter(id => id !== q.id) : [...prev, q.id]
                              )
                            }
                            className="mt-0.5"
                          />
                          <div className="flex-1">
                            <span className="font-semibold">{q.prompt}</span>
                            <div className="text-[10px] text-slate-500">
                              {q.subject} | {q.topic} | {q.type.toUpperCase()} | {q.marks} marks
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                {(() => {
                  const total = computePaperMarks(selectedQuestions);
                  const preset = EXAM_CATALOG.find(p => p.id === paperExamPresetId);
                  return (
                    <div className="rounded-xl border border-[var(--fb-border)] bg-[var(--fb-surface-alt)] p-3 space-y-2">
                      <p className="text-[11px] font-bold text-[var(--fb-text-primary)]">Format Check (before save/publish)</p>
                      <p className="text-[10px] text-[#5F6368]">{(preset ? preset.examName + ' (' + preset.category + ')' : 'Custom format') + ' • ' + paperMode + ' • ' + (Math.max(5, Number(paperDuration)||30)) + ' min • ' + selectedQIds.length + ' questions • ' + total + ' marks • pass ' + Math.ceil(total*0.35)}</p>
                      {paperDraftValidation.errors.length > 0 && <div className="text-[10px] text-red-600">Errors: {paperDraftValidation.errors.slice(0,2).join(' | ')}</div>}
                      {paperDraftValidation.warnings.length > 0 && <div className="text-[10px] text-amber-700">Warnings: {paperDraftValidation.warnings.slice(0,2).join(' | ')}</div>}
                      {paperDraftValidation.ok && <div className="text-[10px] text-emerald-700">Paper structure is valid.</div>}
                      {paperDraftValidation.ok && paperFormatProfile && paperFormatProfile.status !== 'approved' && (
                        <div className="text-[10px] text-amber-700">Approve the analyzed blueprint before publishing this paper.</div>
                      )}
                    </div>
                  );
                })()}

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Selected: <strong>{selectedQIds.length}</strong> questions | Total Marks:{' '}
                    <strong>{computePaperMarks(selectedQuestions)}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <ConsoleButton variant="secondary" size="sm" onClick={() => handleCreateTestPaper(false)}>
                      Save Draft
                    </ConsoleButton>
                    <ConsoleButton
                      variant="primary"
                      size="sm"
                      icon={<Send className="w-3.5 h-3.5" />}
                      onClick={() => handleCreateTestPaper(true)}
                      disabled={!paperDraftValidation.ok || Boolean(paperFormatProfile && paperFormatProfile.status !== 'approved')}
                      title={
                        !paperDraftValidation.ok
                          ? paperDraftValidation.errors[0]
                          : paperFormatProfile && paperFormatProfile.status !== 'approved'
                            ? 'Approve the analyzed blueprint before publishing.'
                            : undefined
                      }
                    >
                      Publish Test
                    </ConsoleButton>
                  </div>
                </div>
              </div>
            </ConsoleCard>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <ConsoleCard
              title="Created Question Papers"
              subtitle="Print A4 offline papers or manage online availability"
            >
              {testPapers.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No test papers created yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {testPapers.map(paper => (
                    <div
                      key={paper.id}
                      className="p-3 rounded-xl border border-[var(--fb-border)] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold">{paper.title}</h4>
                          <p className="text-[11px] text-slate-500">
                            {paper.examName ? `${paper.examName} | ` : ''}{paper.subject} | {paper.questionIds.length} Qs | {paper.totalMarks} marks | {paper.durationMinutes}m
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            paper.status === 'published'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {paper.status}
                        </span>
                        {paper.version ? <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">v{paper.version}</span> : null}
                        {paper.approvedAt ? <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">Approved</span> : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <ConsoleButton
                          variant="secondary"
                          size="sm"
                          icon={<Printer className="w-3 h-3" />}
                          onClick={() => setPrintPaper(paper)}
                        >
                          Print A4 / Key
                        </ConsoleButton>
                        <ConsoleButton
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            const nextStatus = paper.status === 'published' ? 'draft' : 'published';
                            if (isLocalShowcaseSession && nextStatus === 'published' && (paper.mode === 'online' || paper.mode === 'both') && !isUnlimited(examEntitlements.maxActiveOnlineTests)) {
                              const activeCount = testPapers.filter(p => p.id !== paper.id && p.status === 'published' && (p.mode === 'online' || p.mode === 'both')).length;
                              if (activeCount >= examEntitlements.maxActiveOnlineTests) { showToast('Active online test quota reached.', 'error'); return; }
                            }
                            if (isLocalShowcaseSession) {
                              updateTestPaper(paper.id, {
                                status: nextStatus,
                                version: paper.version || 1,
                                approvedAt: nextStatus === 'published' ? new Date().toISOString() : paper.approvedAt,
                                approvedBy: nextStatus === 'published' ? teacherId : paper.approvedBy
                              });
                              await logExamEvent(nextStatus === 'published' ? 'published' : 'closed', { testPaperId: paper.id, message: nextStatus === 'published' ? 'Paper published' : 'Paper unpublished to draft' });
                              return;
                            }
                            try {
                              const result = await publishExamPaperRemote({ paperId: paper.id, publish: nextStatus === 'published' });
                              syncTestPaper(result.paper);
                              showToast(nextStatus === 'published' ? 'Paper published.' : 'Paper moved back to draft.', 'success');
                            } catch (error: any) {
                              showToast(error?.message || 'Could not update paper status.', 'error');
                            }
                          }}
                        >
                          {paper.status === 'published' ? 'Unpublish' : 'Publish'}
                        </ConsoleButton>
                        <ConsoleButton variant="secondary" size="sm" onClick={async () => {
                          const nextStatus = paper.status === 'closed' ? 'draft' : 'closed';
                          if (isLocalShowcaseSession) {
                            updateTestPaper(paper.id, { status: nextStatus });
                            await logExamEvent('closed', { testPaperId: paper.id, message: nextStatus === 'closed' ? 'Paper closed' : 'Paper reopened to draft' });
                            return;
                          }
                          try {
                            const result = await saveExamPaperRemote({ ...paper, status: nextStatus });
                            syncTestPaper(result.paper);
                            showToast(nextStatus === 'closed' ? 'Paper closed.' : 'Paper reopened to draft.', 'success');
                          } catch (error: any) {
                            showToast(error?.message || 'Could not update paper status.', 'error');
                          }
                        }}>
                          {paper.status === 'closed' ? 'Reopen' : 'Close'}
                        </ConsoleButton>
                        <ConsoleButton variant="secondary" size="sm" onClick={async () => {
                          const localQuestions = (paper.questionIds || [])
                            .map(id => questions.find(q => q.id === id))
                            .filter((q): q is QuestionItem => Boolean(q));
                          if (isLocalShowcaseSession) {
                            downloadAnswerKeyHtml(paper, localQuestions);
                            return;
                          }
                          try {
                            const result = await exportExamAnswerKeyRemote({ paperId: paper.id });
                            downloadAnswerKeyHtml(result.paper, result.questions);
                            showToast('Answer key exported.', 'success');
                          } catch (error: any) {
                            showToast(error?.message || 'Could not export answer key.', 'error');
                          }
                        }}>
                          Export Key
                        </ConsoleButton>
                        <ConsoleButton variant="secondary" size="sm" onClick={async () => {
                          const copy = {
                            ...paper,
                            title: `${paper.title} (Copy)`,
                            status: 'draft' as const,
                            examId: undefined,
                            createdByTeacherId: teacherId,
                            version: (paper.version || 1) + 1,
                            approvedAt: undefined,
                            approvedBy: undefined,
                          };
                          if (isLocalShowcaseSession) {
                            createTestPaper(copy);
                            showToast('Paper duplicated as draft.', 'success');
                            return;
                          }
                          try {
                            const duplicated: TestPaper = {
                              ...copy,
                              id: `tp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                              orgId: currentOrg.id,
                              createdAt: new Date().toISOString(),
                            };
                            const result = await saveExamPaperRemote(duplicated);
                            syncTestPaper(result.paper);
                            showToast('Paper duplicated as draft.', 'success');
                          } catch (error: any) {
                            showToast(error?.message || 'Could not duplicate paper.', 'error');
                          }
                        }}>
                          Duplicate
                        </ConsoleButton>
                        <button
                          type="button"
                          onClick={() => deleteTestPaper(paper.id)}
                          className="ml-auto p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete paper"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ConsoleCard>

            <ConsoleCard title="Analytics (MVP)" subtitle="Batch performance and weak topics from submitted/graded attempts.">
              {(() => {
                const graded = testAttempts.filter(a => a.status === 'graded' || a.status === 'submitted');
                const batchPerf = myBatches.map((b: any) => {
                  const bAttempts = graded.filter(a => {
                    const p = testPapers.find(tp => tp.id === a.testPaperId);
                    return p?.batchIds?.includes(b.id);
                  });
                  const avg = bAttempts.length ? Math.round(bAttempts.reduce((s,a)=> s + ((a.maxScore||0) > 0 ? ((a.score||0)/(a.maxScore||1))*100 : 0), 0) / bAttempts.length) : null;
                  return { name: b.name, attempts: bAttempts.length, avg };
                }).filter((x: any) => x.attempts > 0).slice(0,6);

                const topicMap = new Map<string, { correct: number; total: number }>();
                for (const a of graded) {
                  const p = testPapers.find(tp => tp.id === a.testPaperId);
                  if (!p) continue;
                  for (const qid of p.questionIds || []) {
                    const q = questions.find(qq => qq.id === qid);
                    if (!q || q.type !== 'mcq' || !q.correctAnswer) continue;
                    const key = q.topic || q.subject || 'General';
                    const entry = topicMap.get(key) || { correct: 0, total: 0 };
                    entry.total += 1;
                    const ans = (a.answers || {})[qid] || '';
                    if (ans.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()) entry.correct += 1;
                    topicMap.set(key, entry);
                  }
                }
                const weakTopics = Array.from(topicMap.entries()).map(([topic, v]) => ({ topic, accuracy: Math.round((v.correct / Math.max(1,v.total))*100), total: v.total }))
                  .sort((a,b)=> a.accuracy - b.accuracy).slice(0,6);

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-[11px] font-bold mb-2">Batch Performance</p>
                      {batchPerf.length === 0 ? <p className="text-xs text-slate-500">No graded attempts yet.</p> : (
                        <div className="space-y-2">
                          {batchPerf.map((b: any) => (
                            <div key={b.name} className="flex items-center justify-between text-xs border border-[var(--fb-border)] rounded-lg px-3 py-2">
                              <span className="font-medium">{b.name}</span>
                              <span className="text-[#5F6368]">{b.avg ?? 0}% avg • {b.attempts} attempts</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-bold mb-2">Weak Topics (MCQ accuracy)</p>
                      {weakTopics.length === 0 ? <p className="text-xs text-slate-500">No objective attempt data yet.</p> : (
                        <div className="space-y-2">
                          {weakTopics.map(t => (
                            <div key={t.topic} className="flex items-center justify-between text-xs border border-[var(--fb-border)] rounded-lg px-3 py-2">
                              <span className="font-medium truncate pr-2">{t.topic}</span>
                              <span className={t.accuracy < 50 ? 'text-red-600 font-semibold' : 'text-[#5F6368]'}>{t.accuracy}% ({t.total})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </ConsoleCard>

            <ConsoleCard title="Live Exam Session Monitor" subtitle="See active/submitted sessions and extend time when needed (server-validated).">
              {examSessions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No exam sessions yet.</p>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {examSessions
                    .slice()
                    .sort((a,b)=> (b.lastSavedAt || b.startedAt || '').localeCompare(a.lastSavedAt || a.startedAt || ''))
                    .slice(0,30)
                    .map(sess => {
                      const paper = testPapers.find(p=>p.id===sess.testPaperId);
                      const student = students.find(st=>st.id===sess.studentId);
                      const msLeft = new Date(sess.expiresAt).getTime() - Date.now();
                      const minsLeft = Math.max(0, Math.ceil(msLeft/60000));
                      return (
                        <div key={sess.id} className="p-3 rounded-xl border border-[var(--fb-border)] flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-xs font-bold truncate">{student?.name || sess.studentId}</p>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full ${sess.status==='active'?'bg-amber-100 text-amber-800':sess.status==='submitted'?'bg-emerald-100 text-emerald-800':'bg-slate-100 text-slate-700'}`}>{sess.status}</span>
                              {sess.status==='active' && <span className="text-[10px] text-[#5F6368]">{minsLeft} min left</span>}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">{paper?.title || sess.testPaperId} • Started {new Date(sess.startedAt).toLocaleString()}</p>
                          </div>
                          {sess.status === 'active' && (
                            <ConsoleButton variant="secondary" size="sm" onClick={async ()=>{
                              try {
                                await extendExamSession({ sessionId: sess.id, extraMinutes: 5 });
                                showToast('Session extended by 5 minutes.', 'success');
                              } catch (e:any) {
                                showToast(e?.message || 'Could not extend session.', 'error');
                              }
                            }}>+5 min</ConsoleButton>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </ConsoleCard>

            <ConsoleCard
              title={`Online Test Submissions${testAttempts.filter(a => a.status === 'submitted').length > 0 ? ` (${testAttempts.filter(a => a.status === 'submitted').length} pending)` : ''}`}
              subtitle="Review subjective answers and finalize marks"
            >
              {testAttempts.length > 0 && (
                <div className="mb-3 flex justify-end">
                  <ConsoleButton variant="secondary" size="sm" onClick={async () => {
                    try {
                      if (currentOrg?.id) await bumpExamUsage({ orgId: currentOrg.id, metric: 'exports', amount: 1 });
                    } catch (e: any) {
                      showToast(e?.message || 'Export quota reached.', 'error');
                      return;
                    }
                    const rows = [['Student','Paper','Status','Score','MaxScore','StartedAt','SubmittedAt']];
                    testAttempts.forEach(a => {
                      const p = testPapers.find(tp=>tp.id===a.testPaperId);
                      const st = students.find(s=>s.id===a.studentId);
                      rows.push([st?.name || a.studentId, p?.title || a.testPaperId, a.status, String(a.score ?? ''), String(a.maxScore ?? ''), a.startedAt || '', a.submittedAt || '']);
                    });
                    const csv = rows.map(r => r.map(v => '"' + String(v).replace(/"/g,'""') + '"').join(',')).join('\n');
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a'); link.href = url; link.download = 'test-attempts.csv'; link.click(); URL.revokeObjectURL(url);
                  }}>Export CSV</ConsoleButton>
                </div>
              )}
              {testAttempts.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No test attempts submitted yet.</p>
              ) : (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {testAttempts
                    .slice()
                    .sort((a, b) => (b.submittedAt || b.startedAt || '').localeCompare(a.submittedAt || a.startedAt || ''))
                    .map(attempt => {
                      const paper = testPapers.find(p => p.id === attempt.testPaperId);
                      const student = students.find(s => s.id === attempt.studentId);
                      const needsReview = attempt.status === 'submitted';
                      const samePaper = testAttempts.filter(a => a.testPaperId === attempt.testPaperId && a.status === 'graded' && typeof a.score === 'number');
                      const rank = (attempt.status === 'graded' && typeof attempt.score === 'number')
                        ? (samePaper.filter(a => (a.score || 0) > (attempt.score || 0)).length + 1)
                        : null;
                      const percentile = (rank && samePaper.length > 0) ? Math.round(((samePaper.length - rank) / samePaper.length) * 100) : null;
                      return (
                        <div key={attempt.id} className="p-3 rounded-xl border border-[var(--fb-border)] flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold truncate">{student?.name || attempt.studentId}</span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${needsReview ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'}`}>
                                {needsReview ? 'Needs Review' : 'Graded'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">
                              {(paper?.title || 'Test') + ' - Score: ' + (attempt.score ?? 0) + '/' + attempt.maxScore}
                            </p>
                          </div>
                          <ConsoleButton
                            variant={needsReview ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() => {
                              setReviewAttemptId(attempt.id);
                              setReviewScore(String(attempt.score ?? 0));
                            }}
                          >
                            {needsReview ? 'Review' : 'View'}
                          </ConsoleButton>
                        </div>
                      );
                    })}
                </div>
              )}
            </ConsoleCard>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 3: NOTES & PDFS MANAGER                                   */}
      {/* ================================================================= */}
      {subTab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5">
            <ConsoleCard
              title="Publish Notes / PDFs for Students"
              subtitle="Upload PDFs to Cloud Storage or publish topic-wise study notes"
            >
              <form onSubmit={handleUploadStudyNote} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Material Title</label>
                  <input
                    type="text"
                    required
                    value={noteTitle}
                    onChange={e => setNoteTitle(e.target.value)}
                    placeholder="e.g. Quadratic Equations Formula Sheet"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Subject</label>
                    <select
                      value={noteSubject}
                      onChange={e => setNoteSubject(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                    >
                      {subjectOptions.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Batch</label>
                    <select
                      value={noteBatchId}
                      onChange={e => setNoteBatchId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                    >
                      <option value="">All My Batches</option>
                      {myBatches.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Chapter / Topic</label>
                    <input
                      type="text"
                      value={noteChapterTopic}
                      onChange={e => setNoteChapterTopic(e.target.value)}
                      placeholder="e.g. Ch 4: Quadratics"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Type</label>
                    <select
                      value={noteType}
                      onChange={e => setNoteType(e.target.value as StudyMaterial['type'])}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                    >
                      <option value="pdf">PDF Document</option>
                      <option value="notes">Class Notes</option>
                      <option value="practice_paper">Practice Paper</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">Upload PDF / Document (Optional)</label>
                  <input
                    type="file"
                    accept=".pdf,image/*,.doc,.docx,.ppt,.pptx"
                    onChange={e => setNoteFile(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-amber-100 file:text-amber-900 file:font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">Written Notes / Summary (Optional)</label>
                  <textarea
                    rows={3}
                    value={noteMarkdown}
                    onChange={e => setNoteMarkdown(e.target.value)}
                    placeholder="Key formulas, definitions, or instructions for students..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>

                <ConsoleButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={uploadingNote}
                  icon={<Upload className="w-3.5 h-3.5" />}
                  className="w-full justify-center"
                >
                  Publish Study Material
                </ConsoleButton>
              </form>
            </ConsoleCard>
          </div>

          <div className="lg:col-span-7">
            <ConsoleCard title="Published Notes & PDFs" subtitle="Students can view and download these in StudentPortal">
              {studyMaterials.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No study materials published yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {studyMaterials.map(mat => (
                    <div
                      key={mat.id}
                      className="p-3 rounded-xl border border-[var(--fb-border)] flex items-center justify-between gap-3"
                    >
                      <div>
                        <h4 className="text-xs font-bold">{mat.title}</h4>
                        <p className="text-[11px] text-slate-500">
                          {mat.subject} {mat.chapterTopic ? `| ${mat.chapterTopic}` : ''} | {mat.type.toUpperCase()} | {mat.fileSize} | {mat.uploadedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {mat.fileUrl && mat.fileUrl !== '#' && (
                          <a
                            href={mat.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteStudyMaterial(mat.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ConsoleCard>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: ADD QUESTION MANUALLY                                      */}
      {/* ================================================================= */}
      {showAddQModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[var(--fb-border)] max-w-lg w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Add Question to Bank</h3>
              <button onClick={() => setShowAddQModal(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveManualQuestion} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Subject</label>
                  <select
                    value={qSubject}
                    onChange={e => setQSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    {subjectOptions.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Board / Exam</label>
                  <input
                    type="text"
                    value={qBoard}
                    onChange={e => setQBoard(e.target.value as IndianBoard)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Chapter</label>
                  <input
                    type="text"
                    value={qChapter}
                    onChange={e => setQChapter(e.target.value)}
                    placeholder="e.g. Laws of Motion"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Topic</label>
                  <input
                    type="text"
                    value={qTopic}
                    onChange={e => setQTopic(e.target.value)}
                    placeholder="e.g. Newton's 2nd Law"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Type</label>
                  <select
                    value={qType}
                    onChange={e => setQType(e.target.value as QuestionType)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    <option value="mcq">MCQ</option>
                    <option value="numerical">Numerical</option>
                    <option value="short_answer">Short Answer</option>
                    <option value="long_answer">Long Answer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Difficulty</label>
                  <select
                    value={qDifficulty}
                    onChange={e => setQDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Marks / -Neg</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      min={1}
                      value={qMarks}
                      onChange={e => setQMarks(Number(e.target.value))}
                      className="w-1/2 px-2 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.25"
                      value={qNegMarks}
                      onChange={e => setQNegMarks(Number(e.target.value))}
                      className="w-1/2 px-2 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Question Prompt</label>
                <textarea
                  rows={3}
                  required
                  value={qPrompt}
                  onChange={e => setQPrompt(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                />
              </div>
              {qType === 'mcq' && (
                <div className="grid grid-cols-2 gap-2">
                  {qOptions.map((opt, i) => (
                    <input
                      key={i}
                      type="text"
                      value={opt}
                      onChange={e => {
                        const next = [...qOptions];
                        next[i] = e.target.value;
                        setQOptions(next);
                      }}
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                      className="px-3 py-1.5 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                    />
                  ))}
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold mb-1">Correct Answer</label>
                <input
                  type="text"
                  value={qCorrect}
                  onChange={e => setQCorrect(e.target.value)}
                  placeholder={qType === 'mcq' ? 'Exact text of correct option' : 'Expected answer'}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Solution / Explanation (Optional)</label>
                <textarea
                  rows={2}
                  value={qSolution}
                  onChange={e => setQSolution(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <ConsoleButton variant="secondary" size="sm" onClick={() => setShowAddQModal(false)}>
                  Cancel
                </ConsoleButton>
                <ConsoleButton type="submit" variant="primary" size="sm">
                  Save Question
                </ConsoleButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: QUESTION EDITOR FEEDBACK                                   */}
      {/* ================================================================= */}
      {revisionQuestion && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[var(--fb-border)] max-w-3xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  {isLocalShowcaseSession ? 'Question Revision Preview (Local Demo)' : 'AI Question Revision'}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  {isLocalShowcaseSession
                    ? 'The sample preview is unrelated to the selected question and cannot be applied.'
                    : 'Give precise editorial feedback. Nothing changes in the Question Bank until you approve the preview.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setRevisionQuestion(null); setRevisionPreview(null); setRevisionPreviewIsDemo(false); }}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[var(--fb-border)] p-3 space-y-1 text-xs">
              <p className="font-semibold">{revisionQuestion.prompt}</p>
              {revisionQuestion.promptHindi && <p lang="hi">{revisionQuestion.promptHindi}</p>}
              <p className="text-[10px] text-slate-500">
                {revisionQuestion.subject} · {revisionQuestion.type} · {revisionQuestion.difficulty} · {revisionQuestion.marks} marks
              </p>
            </div>

            <label className="block text-[11px] font-semibold">
              {isLocalShowcaseSession ? 'Demo revision instructions (sample output is unrelated)' : 'What should the AI change?'}
              <textarea
                value={revisionFeedback}
                onChange={e => setRevisionFeedback(e.target.value)}
                rows={4}
                maxLength={3000}
                placeholder="Example: Keep the same learning objective, make the wording clearer for Class 11, replace option C with a plausible distractor, verify the correct answer, and provide an equivalent Hindi version."
                className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
              />
            </label>

            <div className="flex justify-end">
              <ConsoleButton
                variant="primary"
                size="sm"
                loading={revisionLoading}
                icon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={handleRequestQuestionRevision}
              >
                {isLocalShowcaseSession ? 'Load sample revision preview' : 'Generate Preview'}
              </ConsoleButton>
            </div>

            {revisionPreview && (
              <div className="rounded-xl border border-emerald-300/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 space-y-3">
                <p className="text-xs font-bold">
                  {revisionPreviewIsDemo
                    ? 'Illustrative sample only — not based on the selected question'
                    : 'Review proposed changes'}
                </p>
                <div className="space-y-2 text-xs">
                  <p className="font-semibold">{revisionPreview.prompt}</p>
                  {revisionPreview.promptHindi && <p lang="hi">{revisionPreview.promptHindi}</p>}
                  {revisionPreview.options?.map((option, index) => (
                    <p key={index}>
                      {String.fromCharCode(65 + index)}. {option}
                      {revisionPreview.optionsHindi?.[index] ? <span lang="hi"> / {revisionPreview.optionsHindi[index]}</span> : null}
                    </p>
                  ))}
                  <p><strong>Answer:</strong> {revisionPreview.correctAnswer || 'Not provided'}</p>
                  {revisionPreview.correctAnswerHindi && <p lang="hi"><strong>उत्तर:</strong> {revisionPreview.correctAnswerHindi}</p>}
                  <p><strong>Marks:</strong> {revisionPreview.marks} · <strong>Difficulty:</strong> {revisionPreview.difficulty}</p>
                  {revisionPreview.solution && <p><strong>Solution:</strong> {revisionPreview.solution}</p>}
                  {revisionPreview.solutionHindi && <p lang="hi"><strong>हल:</strong> {revisionPreview.solutionHindi}</p>}
                </div>
                <div className="flex justify-end gap-2">
                  <ConsoleButton variant="secondary" size="sm" onClick={() => setRevisionPreview(null)}>
                    Discard Preview
                  </ConsoleButton>
                  {!revisionPreviewIsDemo && (
                    <ConsoleButton variant="primary" size="sm" onClick={handleApplyQuestionRevision}>
                      Apply to Question Bank
                    </ConsoleButton>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: AI QUESTION GENERATOR                                      */}
      {/* ================================================================= */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[var(--fb-border)] max-w-2xl w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FFA000]" />
                AI Topic-Wise Question Generator
              </h3>
              <button onClick={() => setShowAiModal(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {isLocalShowcaseSession && (
              <div className="rounded-xl border border-amber-300/70 bg-amber-50/60 dark:bg-amber-950/20 p-3 text-[11px] text-amber-900 dark:text-amber-200">
                Showcase mode loads four fixed example questions. They are not generated from these settings or source documents; live AI requires the pilot Firebase/Gemini backend.
              </div>
            )}

            <form onSubmit={handleGenerateAiQuestions} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Subject</label>
                  <select
                    value={aiSubject}
                    onChange={e => setAiSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    {subjectOptions.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Class / Level</label>
                  <input
                    type="text"
                    value={aiClassGrade}
                    onChange={e => setAiClassGrade(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Board / Exam</label>
                  <input
                    type="text"
                    value={aiBoard}
                    onChange={e => setAiBoard(e.target.value as IndianBoard)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              </div>

              {syllabusTopics.length > 0 && (
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Quick-pick from Syllabus Tracker:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {syllabusTopics.slice(0, 6).map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setAiSubject(st.subject);
                          setAiChapter(st.chapter);
                          setAiTopic(st.title);
                          setAiClassGrade(st.classGrade);
                        }}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-amber-100 cursor-pointer"
                      >
                        {st.subject}: {st.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Chapter</label>
                  <input
                    type="text"
                    value={aiChapter}
                    onChange={e => setAiChapter(e.target.value)}
                    placeholder="e.g. Electrostatics"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Topic</label>
                  <input
                    type="text"
                    value={aiTopic}
                    onChange={e => setAiTopic(e.target.value)}
                    placeholder="e.g. Gauss's Law & Applications (optional if source docs selected)"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[var(--fb-border)] p-3 bg-[#F8F9FA] dark:bg-[#1a1b1c] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[11px] font-semibold">Use Exam Library sources (selected-docs-only)</label>
                  <span className="text-[10px] text-[#5F6368]">{aiSelectedDocIds.length} selected</span>
                </div>
                <div className="max-h-28 overflow-auto space-y-1 pr-1">
                  {examDocs.filter(d => d.status === 'ready' || d.status === 'uploaded').length === 0 && (
                    <p className="text-[11px] text-[#5F6368]">No library docs yet. Upload & index docs in Exam Library tab for source-grounded generation.</p>
                  )}
                  {examDocs.filter(d => d.status === 'ready' || d.status === 'uploaded').map(doc => (
                    <label key={doc.id} className="flex items-start gap-2 text-[11px] text-[#202124] dark:text-[#E8EAED]">
                      <input
                        type="checkbox"
                        checked={aiSelectedDocIds.includes(doc.id)}
                        onChange={(e) => setAiSelectedDocIds(prev => e.target.checked ? [...prev, doc.id] : prev.filter(id => id !== doc.id))}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block truncate">{doc.title}</span>
                        <span className="block text-[10px] text-[#5F6368]">{doc.role === 'format_reference' ? 'Format reference' : 'Content source'} | {doc.status}{doc.status !== 'ready' ? ' (index for best results)' : ''}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Instructions to AI (optional)</label>
                  <textarea value={aiInstructions} onChange={e => setAiInstructions(e.target.value)} rows={2} placeholder="e.g. Focus on NCERT Exercise 3.2, include 2 case-study MCQs, avoid outside syllabus..." className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Question Type</label>
                  <select
                    value={aiType}
                    onChange={e => setAiType(e.target.value as QuestionType)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    <option value="mcq">MCQ</option>
                    <option value="numerical">Numerical</option>
                    <option value="short_answer">Short Answer</option>
                    <option value="long_answer">Long Answer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Difficulty</label>
                  <select
                    value={aiDifficulty}
                    onChange={e => setAiDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Output Language</label>
                  <select
                    value={aiOutputLanguage}
                    onChange={e => setAiOutputLanguage(e.target.value as 'English' | 'Hindi' | 'Bilingual')}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Bilingual">English + Hindi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Count</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={aiCount}
                    onChange={e => setAiCount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              </div>

              <ConsoleButton
                type="submit"
                variant="primary"
                size="sm"
                loading={aiLoading}
                icon={<Sparkles className="w-3.5 h-3.5" />}
                className="w-full justify-center"
              >
                {isLocalShowcaseSession ? 'Load local demo samples' : 'Generate Questions'}
              </ConsoleButton>
            </form>

            {aiPreview.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[var(--fb-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">
                    {aiPreviewIsDemo
                      ? `Local demo sample preview (${aiPreview.length})`
                      : `Preview (${aiPreview.length} generated)`}
                  </span>
                  <ConsoleButton
                    variant="primary"
                    size="sm"
                    icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={handleSaveAiPreview}
                  >
                    Save All to Bank
                  </ConsoleButton>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-2">
                  {aiPreview.map((q, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl border border-[var(--fb-border)] text-xs space-y-1">
                      <div className="font-semibold">
                        {idx + 1}. {q.prompt}
                      </div>
                      {q.promptHindi && <div className="font-medium" lang="hi">{q.promptHindi}</div>}
                      {q.options && (
                        <div className="text-[11px] text-slate-500">
                          {q.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join(' | ')}
                        </div>
                      )}
                      {q.optionsHindi && (
                        <div className="text-[11px] text-slate-600" lang="hi">
                          {q.optionsHindi.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join(' · ')}
                        </div>
                      )}
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                        Ans: {q.correctAnswer}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: SCAN / IMPORT PDF OR IMAGE (DOCLING + PADDLEOCR)           */}
      {/* ================================================================= */}
      {showScanModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[var(--fb-border)] max-w-2xl w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-sky-600" />
                {isLocalShowcaseSession
                  ? 'Document Scan Preview (Local Demo)'
                  : 'Scan / Import PDF, Word, PPT, or Photo (Docling + PaddleOCR)'}
              </h3>
              <button onClick={() => setShowScanModal(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleScanAndExtract} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Subject</label>
                  <select
                    value={scanSubject}
                    onChange={e => setScanSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-white dark:bg-[#282A2C]"
                  >
                    {subjectOptions.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Chapter</label>
                  <input
                    type="text"
                    value={scanChapter}
                    onChange={e => setScanChapter(e.target.value)}
                    placeholder="e.g. Kinematics"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Topic</label>
                  <input
                    type="text"
                    value={scanTopic}
                    onChange={e => setScanTopic(e.target.value)}
                    placeholder="e.g. Projectile Motion"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                </div>
              </div>

              {isLocalShowcaseSession ? (
                <div className="rounded-xl border border-amber-300/70 bg-amber-50/60 dark:bg-amber-950/20 p-3 space-y-2">
                  <p className="text-[11px] text-amber-900 dark:text-amber-200">
                    This fixed sample ignores the fields above. It does not read a file or demonstrate live OCR.
                  </p>
                  <ConsoleButton
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={<Upload className="w-3.5 h-3.5" />}
                    className="w-full justify-center"
                    onClick={handleLoadDemoScanSample}
                  >
                    Load sample extraction preview
                  </ConsoleButton>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Upload File (.pdf, .docx, .pptx, .jpg, .png)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,image/*"
                      onChange={e => setScanFile(e.target.files?.[0] || null)}
                      className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-sky-100 file:text-sky-900 file:font-semibold"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scanPreferOcr}
                      onChange={e => setScanPreferOcr(e.target.checked)}
                    />
                    <span>Force PaddleOCR (recommended for handwritten or photographed sheets)</span>
                  </label>

                  <ConsoleButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={scanLoading}
                    icon={<Upload className="w-3.5 h-3.5" />}
                    className="w-full justify-center"
                  >
                    Upload &amp; Extract Questions
                  </ConsoleButton>
                </>
              )}
            </form>

            {scanMarkdown && (
              <div className="space-y-2 pt-3 border-t border-[var(--fb-border)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">
                    {scanIsDemoSample
                      ? `Sample output — ${scanQuestions.length} example questions`
                      : `Extracted via ${scanEngine} (${scanQuestions.length} questions found)`}
                  </span>
                  {scanQuestions.length > 0 && (
                    <ConsoleButton
                      variant="primary"
                      size="sm"
                      icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      onClick={handleSaveScannedQuestions}
                    >
                      Save {scanQuestions.length} Questions
                    </ConsoleButton>
                  )}
                </div>
                <pre className="text-[11px] p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-[var(--fb-border)] max-h-36 overflow-y-auto whitespace-pre-wrap">
                  {scanMarkdown}
                </pre>
                {scanQuestions.length > 0 && (
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {scanQuestions.map((question, index) => (
                      <div key={`${index}_${question.prompt.slice(0, 20)}`} className="rounded-lg border border-[var(--fb-border)] p-2 text-[11px]">
                        <p className="font-semibold">{index + 1}. {question.prompt}</p>
                        {question.promptHindi && <p lang="hi">{question.promptHindi}</p>}
                        {question.options?.map((option, optionIndex) => (
                          <p key={optionIndex}>
                            {String.fromCharCode(65 + optionIndex)}. {option}
                            {question.optionsHindi?.[optionIndex] ? <span lang="hi"> / {question.optionsHindi[optionIndex]}</span> : null}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: REVIEW / GRADE SUBMITTED ATTEMPT                           */}
      {/* ================================================================= */}
      {reviewAttemptId && (() => {
        const attempt = testAttempts.find(a => a.id === reviewAttemptId);
        if (!attempt) return null;
        const paper = testPapers.find(p => p.id === attempt.testPaperId);
        const student = students.find(st => st.id === attempt.studentId);
        const paperQs = (paper?.questionIds || [])
          .map(id => questions.find(q => q.id === id))
          .filter((q): q is QuestionItem => Boolean(q));
        const subjectiveIds = new Set(paperQs.filter(q => q.type === 'short_answer' || q.type === 'long_answer').map(q => q.id));
        return (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#1E1F20] rounded-2xl border border-[var(--fb-border)] max-w-3xl w-full p-5 space-y-4 max-h-[92vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">Review Attempt: {student?.name || attempt.studentId}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {paper?.title || 'Test'} | Status: {attempt.status === 'submitted' ? 'Needs manual review' : 'Graded'} | Auto score: {attempt.score ?? 0}/{attempt.maxScore}
                  </p>
                </div>
                <button onClick={() => setReviewAttemptId(null)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>

              <div className="space-y-2.5">
                {paperQs.map((q, idx) => {
                  const ans = attempt.answers[q.id] || '';
                  const isSubjective = subjectiveIds.has(q.id);
                  const isCorrect = !isSubjective && q.correctAnswer && ans.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                  const wasMarked = (attempt.markedForReview || []).includes(q.id);
                  return (
                    <div key={q.id} className={`p-3 rounded-xl border text-xs space-y-1.5 ${isSubjective ? 'border-amber-300/70 bg-amber-50/40 dark:bg-amber-950/10' : 'border-[var(--fb-border)]'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold">Q{idx + 1}. {q.prompt}</div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 shrink-0">{q.type.replace('_',' ')} | {q.marks}m</span>
                      </div>
                      <div className="text-[11px]"><span className="font-semibold text-slate-600 dark:text-slate-300">Student answer:</span> <span className={isSubjective ? 'text-slate-800 dark:text-slate-200' : (isCorrect ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-rose-700 dark:text-rose-300 font-semibold')}>{ans || 'Unanswered'}</span></div>
                      {q.correctAnswer && <div className="text-[11px]"><span className="font-semibold text-slate-600 dark:text-slate-300">Expected/Key:</span> <span className="text-emerald-700 dark:text-emerald-300">{q.correctAnswer}</span></div>}
                      {q.solution && <div className="text-[11px] text-slate-500"><span className="font-semibold">Solution:</span> {q.solution}</div>}
                      {wasMarked && <div className="text-[10px] font-semibold text-violet-700 dark:text-violet-300">Marked for review by student</div>}
                      {isSubjective && <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">Subjective | award marks by adjusting final score below.</div>}
                    </div>
                  );
                })}
                {paperQs.length === 0 && <p className="text-xs text-slate-500">Question details not available for this paper.</p>}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-3 border-t border-[var(--fb-border)]">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold mb-1">Final Score (out of {attempt.maxScore})</label>
                  <input
                    type="number"
                    min={0}
                    max={attempt.maxScore}
                    step="0.5"
                    value={reviewScore}
                    onChange={e => setReviewScore(e.target.value)}
                    className="w-full max-w-[180px] px-3 py-2 text-sm rounded-xl border border-[var(--fb-border)] bg-transparent"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">For subjective papers, add marks for correct subjective answers to the auto-scored objective total.</p>
                </div>
                <div className="flex items-center gap-2">
                  <ConsoleButton variant="secondary" size="sm" onClick={() => setReviewAttemptId(null)}>Close</ConsoleButton>
                  <ConsoleButton
                    variant="primary"
                    size="sm"
                    icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={async () => {
                      const val = Number(reviewScore);
                      if (Number.isNaN(val) || val < 0 || val > attempt.maxScore) {
                        showToast(`Enter a score between 0 and ${attempt.maxScore}.`, 'error');
                        return;
                      }
                      if (isLocalShowcaseSession) {
                        finalizeTestAttempt(attempt.id, val, 'Reviewed by teacher');
                        showToast('Attempt finalized and marks synced.', 'success');
                        setReviewAttemptId(null);
                        return;
                      }
                      try {
                        const result = await finalizeExamAttemptRemote({
                          attemptId: attempt.id,
                          finalScore: val,
                          teacherRemarks: 'Reviewed by teacher',
                        });
                        syncTestAttempt(result.attempt);
                        showToast('Attempt finalized and marks synced.', 'success');
                        setReviewAttemptId(null);
                      } catch (error: any) {
                        showToast(error?.message || 'Could not finalize attempt.', 'error');
                      }
                    }}
                  >
                    Finalize Marks
                  </ConsoleButton>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* MODAL: OFFLINE A4 PRINT QUESTION PAPER + ANSWER KEY               */}
      {/* ================================================================= */}
      {printPaper && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl max-w-3xl w-full p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between print:hidden border-b pb-3">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAnswerKey}
                    onChange={e => setIncludeAnswerKey(e.target.checked)}
                  />
                  Include Answer Key & Solutions
                </label>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={exportSetLabel}
                  onChange={e => setExportSetLabel(e.target.value as PaperSetLabel)}
                  className="px-2 py-1.5 text-xs rounded-lg border border-[var(--fb-border)] bg-white"
                  title="Question paper set"
                >
                  <option value="Set A">Set A</option>
                  <option value="Set B">Set B</option>
                  <option value="Set C">Set C</option>
                </select>
                <ConsoleButton
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    if (!printPaper) return;
                    const variant = generatePaperSet(
                      printPaper.sections && printPaper.sections.length > 0
                        ? printPaper.sections
                        : [{ title: 'Questions', questionIds: printPaper.questionIds }],
                      questions,
                      printPaper.id,
                      exportSetLabel
                    );
                    try {
                      await downloadPaperDocx(
                        { ...printPaper, sections: variant.sections, questionIds: variant.sections.flatMap(section => section.questionIds) },
                        variant.questions,
                        {
                          name: currentOrg.name,
                          logoUrl: currentOrg.logoUrl,
                          tagline: currentOrg.tagline,
                          address: currentOrg.address,
                          phone: currentOrg.phone,
                          logoText: currentOrg.logoText,
                        },
                        exportSetLabel,
                        includeAnswerKey
                      );
                    } catch (error: any) {
                      showToast(error?.message || 'Could not create the Word document.', 'error');
                    }
                  }}
                >
                  Download DOCX
                </ConsoleButton>
                <ConsoleButton
                  variant="primary"
                  size="sm"
                  icon={<Printer className="w-3.5 h-3.5" />}
                  onClick={async () => {
                    await window.document.fonts.ready;
                    window.print();
                  }}
                >
                  Print / Save PDF
                </ConsoleButton>
                <ConsoleButton variant="secondary" size="sm" onClick={() => setPrintPaper(null)}>
                  Close
                </ConsoleButton>
              </div>
            </div>

            {/* Printable A4 Sheet */}
            <div className="space-y-4 printable-area relative">
              {printVisualStyle?.watermarkText && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-45 text-4xl font-black text-slate-400/20 pointer-events-none whitespace-nowrap">
                  {printVisualStyle.watermarkText}
                </div>
              )}
              <div className="border-b-2 border-slate-900 pb-3">
                <div className={`flex items-center gap-3 ${printVisualStyle?.logoPlacement === 'center' ? 'flex-col' : printVisualStyle?.logoPlacement === 'right' ? 'flex-row-reverse' : ''}`}>
                  {currentOrg.logoUrl ? (
                    <img src={currentOrg.logoUrl} alt={`${currentOrg.name} logo`} className="w-14 h-14 object-contain" />
                  ) : (
                    <div className="w-14 h-14 rounded-full border-2 border-slate-900 flex items-center justify-center text-lg font-black">
                      {currentOrg.logoText?.slice(0, 3) || currentOrg.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1" style={{ textAlign: printVisualStyle?.headerAlignment || 'center' }}>
                    <h2 className="text-lg font-extrabold uppercase tracking-wide">{currentOrg.name}</h2>
                    <p className="text-xs text-slate-600">{currentOrg.tagline || currentOrg.address || currentOrg.city}</p>
                    {currentOrg.phone && <p className="text-[10px] text-slate-600">{currentOrg.phone}</p>}
                    {printVisualStyle?.headerText && <p className="text-[10px] font-semibold">{printVisualStyle.headerText}</p>}
                    <h3 className="text-sm font-bold mt-2">{printPaper.title}</h3>
                  </div>
                  <div className="w-14 h-14 border border-slate-700 flex items-end justify-center pb-1 text-[8px]">Photo</div>
                </div>
                <div className="grid grid-cols-3 gap-3 mt-3 text-xs font-semibold text-slate-700">
                  {printLayout?.includeCandidateDetails !== false && (
                    <>
                      <span>Name: __________________</span>
                      <span>Roll No: ______________</span>
                      <span>Subject: {printPaper.subject}</span>
                    </>
                  )}
                  <span>Time: {printPaper.durationMinutes} min</span>
                  <span>Set: {exportSetLabel}</span>
                  <span>Max Marks: {printPaper.totalMarks}</span>
                </div>
              </div>

              {printPaper.instructions && (
                <p className="text-[11px] italic text-slate-700 bg-slate-50 p-2.5 rounded-lg border">
                  <strong>Instructions:</strong> {printPaper.instructions}
                </p>
              )}

              <div className="space-y-5">
                {(printSet?.sections || []).map((section, sectionIndex) => (
                  <section key={`${section.title}_${sectionIndex}`} className="space-y-3">
                    <div className="border-y border-slate-700 py-1.5 text-center">
                      <strong className="text-xs uppercase">{section.title}</strong>
                      {section.instructions && (
                        <p className="text-[10px] font-normal mt-1">{section.instructions}</p>
                      )}
                    </div>
                    <div
                      className="grid gap-3"
                      style={{ gridTemplateColumns: `repeat(${printLayout?.columns === 2 ? 2 : 1}, minmax(0, 1fr))` }}
                    >
                      {section.questionIds.map((qid, localIndex) => {
                        const q = printSet?.questions.find(item => item.id === qid);
                        if (!q) return null;
                        return (
                          <div key={qid} className="text-xs space-y-1.5 break-inside-avoid">
                            <div className="flex justify-between font-semibold">
                              <span>
                                Q{localIndex + 1}. {q.prompt}
                              </span>
                              <span className="shrink-0 ml-3 text-slate-600">[{q.marks}m]</span>
                            </div>
                            {q.promptHindi && <p className="font-medium" lang="hi">{q.promptHindi}</p>}
                            {q.options && q.options.length > 0 && (
                              <div className="grid grid-cols-2 gap-1.5 pl-4 text-[11px] text-slate-800">
                                {q.options.map((opt, oIdx) => (
                                  <div key={oIdx}>
                                    ({String.fromCharCode(65 + oIdx)}) {opt}
                                    {q.optionsHindi?.[oIdx] ? <span lang="hi"> / {q.optionsHindi[oIdx]}</span> : null}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>

              {printLayout?.includeAnswerGrid && (
                <div className="pt-4 border-t border-slate-500 break-before-page">
                  <h4 className="text-xs font-extrabold uppercase mb-2">Answer Grid / उत्तर तालिका</h4>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[10px]">
                    {printSet?.sections.flatMap(section => section.questionIds).map((qid, idx) => {
                      const q = printSet.questions.find(item => item.id === qid);
                      if (!q || q.type !== 'mcq') return null;
                      return <div key={qid}>Q{idx + 1}: ○ A　○ B　○ C　○ D</div>;
                    })}
                  </div>
                </div>
              )}

              {includeAnswerKey && (
                <div className="pt-4 border-t-2 border-dashed border-slate-400 space-y-2 break-before-page">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider">
                    Answer Key & Solutions | {printPaper.title}
                  </h4>
                  <div className="space-y-1.5 text-[11px]">
                    {printSet?.sections.flatMap(section => section.questionIds).map((qid, idx) => {
                      const q = printSet.questions.find(item => item.id === qid);
                      if (!q) return null;
                      return (
                        <div key={qid}>
                          <strong>Q{idx + 1}:</strong> {q.correctAnswer || 'N/A'}
                          {q.correctAnswerHindi ? <span lang="hi"> / {q.correctAnswerHindi}</span> : null}
                          {q.solution ? <span className="text-slate-600"> | {q.solution}</span> : null}
                          {q.solutionHindi ? <span className="text-slate-600" lang="hi"> / {q.solutionHindi}</span> : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {printVisualStyle?.footerText && (
                <div className="pt-3 border-t border-slate-400 text-center text-[9px] text-slate-600">
                  {printVisualStyle.footerText}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
