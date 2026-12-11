import assert from 'node:assert/strict';
import { resetLocalShowcaseData } from './src/lib/showcaseDemo';

class MemoryStorage {
  private readonly values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
}

{
  const storage = new MemoryStorage();
  storage.setItem('vidyaos_students', '[]');
  storage.setItem('vidyaos_deleted_student_ids', '["student-1"]');
  storage.setItem('vidyaos_test_paper_1', '{"answers":[]}');
  storage.setItem('vidyaos_auth_session', '{"loginMethod":"demo_preset"}');
  storage.setItem('vidyaos_theme', 'dark');
  storage.setItem('vidyaos_orgs', '[]');
  storage.setItem('vidyaos_current_org_id', 'wrong-org');

  resetLocalShowcaseData(storage, true);

  assert.equal(storage.getItem('vidyaos_students'), null);
  assert.equal(storage.getItem('vidyaos_deleted_student_ids'), null);
  assert.equal(storage.getItem('vidyaos_test_paper_1'), null);
  assert.notEqual(storage.getItem('vidyaos_auth_session'), null);
  assert.equal(storage.getItem('vidyaos_theme'), 'dark');
  assert.notEqual(storage.getItem('vidyaos_orgs'), '[]');
  assert.equal(storage.getItem('vidyaos_current_org_id'), 'org-apex');
  console.log('✓ Showcase reset clears local sample data but preserves the session and preferences.');
}

{
  const storage = new MemoryStorage();
  storage.setItem('vidyaos_students', '[]');

  assert.throws(() => resetLocalShowcaseData(storage, false), /local demo session/);
  assert.equal(storage.getItem('vidyaos_students'), '[]');
  console.log('✓ Showcase reset refuses to run outside a local demo session.');
}
