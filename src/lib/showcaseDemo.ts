import { MOCK_ORGANIZATIONS } from '../data/mockData';

const SHOWCASE_DATA_KEYS = [
  'vidyaos_students',
  'vidyaos_batches',
  'vidyaos_deleted_student_ids',
  'vidyaos_deleted_batch_ids',
  'vidyaos_invoices',
  'vidyaos_attendance',
  'vidyaos_teachers',
  'vidyaos_exams',
  'vidyaos_results',
  'vidyaos_assignments',
  'vidyaos_materials',
  'vidyaos_timetable',
  'vidyaos_questions',
  'vidyaos_test_papers',
  'vidyaos_test_series',
  'vidyaos_test_attempts',
  'vidyaos_exam_folders',
  'vidyaos_exam_documents',
  'vidyaos_inquiries',
  'vidyaos_expenses',
  'vidyaos_leaves',
  'vidyaos_issued_documents',
  'vidyaos_ptm_events',
  'vidyaos_ptm_slots',
  'vidyaos_syllabus',
  'vidyaos_audit_logs'
] as const;

export function resetLocalShowcaseData(
  storage: Pick<Storage, 'length' | 'key' | 'removeItem' | 'setItem'>,
  isLocalDemoSession: boolean
): void {
  if (!isLocalDemoSession) {
    throw new Error('Showcase data can only be reset in a local demo session.');
  }

  SHOWCASE_DATA_KEYS.forEach(key => storage.removeItem(key));
  storage.setItem('vidyaos_orgs', JSON.stringify(MOCK_ORGANIZATIONS));
  storage.setItem('vidyaos_current_org_id', MOCK_ORGANIZATIONS[0].id);

  const testAttemptKeys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key?.startsWith('vidyaos_test_')) testAttemptKeys.push(key);
  }
  testAttemptKeys.forEach(key => storage.removeItem(key));
}
