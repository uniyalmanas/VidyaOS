/**
 * Onboarding and ID sequencing validation for Students, Faculty, and Parents.
 * Run with: npx tsx test-onboarding.ts
 */
import assert from 'node:assert/strict';
import type { Student, Teacher, Batch, FeeInvoice } from './src/types';
import {
  normalizeStudents,
  getNextStudentIntegerId,
  normalizeAndDeduplicateTeachers,
  getNextTeacherIntegerId
} from './src/lib/onboarding';

console.log('--- Starting Onboarding & ID System Validation ---');

// ============================================================================
// 1. STUDENT ONBOARDING & INTEGER ID TESTS
// ============================================================================

function createMockStudent(overrides: Partial<Student> = {}): Student {
  const id = overrides.id || `stud-${Math.random().toString(36).substring(2, 8)}`;
  return {
    id,
    orgId: overrides.orgId || 'org-test-1',
    branchId: 'branch-1',
    enrollmentNo: `TEST/2026/${id}`,
    rollNo: overrides.rollNo || id,
    name: overrides.name || 'Test Student',
    gender: 'Male',
    classGrade: overrides.classGrade || 'Class 10',
    board: 'CBSE',
    schoolName: 'Public School',
    dateOfBirth: '2011-01-01',
    admissionDate: '2026-04-01',
    phone: '+91 98765 43210',
    address: 'Dehradun',
    avatar: 'https://avatar.test',
    batchIds: overrides.batchIds || [],
    guardian: overrides.guardian || {
      fatherName: 'Test Father',
      fatherPhone: '+91 98765 43210',
      parentUserId: 'user-parent-1'
    },
    status: 'active',
    ...overrides
  };
}

// Test 1.1: Ensure initial students without integerId get sequential integer IDs starting from 1
{
  const rawStudents = [
    createMockStudent({ id: 's1', name: 'Alice', rollNo: '10-A-01' }),
    createMockStudent({ id: 's2', name: 'Bob', rollNo: '10-A-02' }),
    createMockStudent({ id: 's3', name: 'Charlie', rollNo: '10-A-03' })
  ];

  const normalized = normalizeStudents(rawStudents);
  assert.equal(normalized.length, 3);
  assert.equal(normalized[0].integerId, 1);
  assert.equal(normalized[0].rollNo, '1');
  assert.equal(normalized[1].integerId, 2);
  assert.equal(normalized[1].rollNo, '2');
  assert.equal(normalized[2].integerId, 3);
  assert.equal(normalized[2].rollNo, '3');
  console.log('✓ 1.1: Students receive sequential integer IDs starting from 1.');
}

// Test 1.2: Multi-tenant student ID isolation
{
  const mixedStudents = [
    createMockStudent({ id: 's-org1-a', orgId: 'org-alpha', name: 'Alpha Student 1' }),
    createMockStudent({ id: 's-org1-b', orgId: 'org-alpha', name: 'Alpha Student 2' }),
    createMockStudent({ id: 's-org2-a', orgId: 'org-beta', name: 'Beta Student 1' }),
    createMockStudent({ id: 's-org2-b', orgId: 'org-beta', name: 'Beta Student 2' })
  ];

  const normalized = normalizeStudents(mixedStudents);
  const orgAlpha = normalized.filter(s => s.orgId === 'org-alpha');
  const orgBeta = normalized.filter(s => s.orgId === 'org-beta');

  assert.equal(orgAlpha[0].integerId, 1);
  assert.equal(orgAlpha[1].integerId, 2);
  assert.equal(orgBeta[0].integerId, 1, 'Beta center starts independently at 1');
  assert.equal(orgBeta[1].integerId, 2, 'Beta center second student is 2');
  console.log('✓ 1.2: Multi-tenant student ID isolation verified: both centers start at 1.');
}

// Test 1.3: Incremental student admission preserves existing IDs and avoids collisions
{
  const existing = [
    createMockStudent({ id: 's1', integerId: 1, rollNo: '1', orgId: 'org-test-1' }),
    createMockStudent({ id: 's2', integerId: 2, rollNo: '2', orgId: 'org-test-1' })
  ];

  const nextIntegerId = getNextStudentIntegerId(existing, 'org-test-1');
  assert.equal(nextIntegerId, 3);

  const newlyAdmitted = createMockStudent({ id: 's3', integerId: nextIntegerId, rollNo: String(nextIntegerId), orgId: 'org-test-1' });
  const allStudents = [...existing, newlyAdmitted];
  const uniqueIds = new Set(allStudents.map(s => s.integerId));
  assert.equal(uniqueIds.size, 3, 'All integer IDs are unique');
  assert.deepEqual(Array.from(uniqueIds), [1, 2, 3]);
  console.log('✓ 1.3: Incremental student admission assigns unique next integer without collision.');
}

// ============================================================================
// 2. FACULTY ONBOARDING & DEDUPLICATION TESTS
// ============================================================================

function createMockTeacher(overrides: Partial<Teacher> = {}): Teacher {
  const id = overrides.id || `teach-${Math.random().toString(36).substring(2, 8)}`;
  return {
    id,
    orgId: overrides.orgId || 'org-test-1',
    branchId: 'branch-1',
    userId: overrides.userId || `user-${id}`,
    name: overrides.name || 'Test Faculty',
    phone: overrides.phone || '+91 94111 22334',
    email: overrides.email || `${id}@institute.com`,
    avatar: 'https://avatar.test',
    qualification: 'M.Sc., B.Ed',
    subjects: overrides.subjects || ['Mathematics'],
    assignedBatchIds: overrides.assignedBatchIds || [],
    joiningDate: '2025-06-01',
    status: 'active',
    ...overrides
  };
}

// Test 2.1: Initial faculty receives sequential integer IDs starting from 1
{
  const rawTeachers = [
    createMockTeacher({ id: 't1', name: 'Dr. Sharma', phone: '+91 98971 11111' }),
    createMockTeacher({ id: 't2', name: 'Prof. Verma', phone: '+91 98972 22222' }),
    createMockTeacher({ id: 't3', name: 'Ms. Gupta', phone: '+91 98973 33333' })
  ];

  const { cleaned, removed } = normalizeAndDeduplicateTeachers(rawTeachers);
  assert.equal(removed.length, 0);
  assert.equal(cleaned.length, 3);
  assert.equal(cleaned[0].integerId, 1);
  assert.equal(cleaned[1].integerId, 2);
  assert.equal(cleaned[2].integerId, 3);
  console.log('✓ 2.1: Faculty receives sequential integer IDs starting from 1.');
}

// Test 2.2: Faculty phone deduplication & batch merging
{
  const duplicateTeachers = [
    createMockTeacher({ id: 't1', name: 'Dr. Sharma', phone: '+91 98971 11111', assignedBatchIds: ['batch-a'] }),
    createMockTeacher({ id: 't1-dup', name: 'Dr. Sharma (Copy)', phone: '+91 98971 11111', assignedBatchIds: ['batch-b'] })
  ];

  const { cleaned, removed } = normalizeAndDeduplicateTeachers(duplicateTeachers);
  assert.equal(removed.length, 1, 'Duplicate record removed');
  assert.equal(cleaned.length, 1, 'Canonical record preserved');
  assert.deepEqual(cleaned[0].assignedBatchIds, ['batch-a', 'batch-b'], 'Batch assignments merged');
  assert.equal(cleaned[0].integerId, 1, 'Integer ID maintained');
  console.log('✓ 2.2: Duplicate faculty profiles safely merged without losing batch assignments.');
}

// Test 2.3: Multi-tenant faculty sequence isolation & getNextTeacherIntegerId
{
  const mixedFaculty = [
    createMockTeacher({ id: 'fa1', orgId: 'org-alpha', name: 'Alpha Faculty 1', phone: '+91 91111 00001' }),
    createMockTeacher({ id: 'fa2', orgId: 'org-alpha', name: 'Alpha Faculty 2', phone: '+91 91111 00002' }),
    createMockTeacher({ id: 'fb1', orgId: 'org-beta', name: 'Beta Faculty 1', phone: '+91 92222 00001' })
  ];

  const { cleaned } = normalizeAndDeduplicateTeachers(mixedFaculty);
  const alphaFaculty = cleaned.filter(t => t.orgId === 'org-alpha');
  const betaFaculty = cleaned.filter(t => t.orgId === 'org-beta');

  assert.equal(alphaFaculty[0].integerId, 1);
  assert.equal(alphaFaculty[1].integerId, 2);
  assert.equal(betaFaculty[0].integerId, 1, 'Beta faculty starts at 1');

  const nextAlphaId = getNextTeacherIntegerId(alphaFaculty, 'org-alpha');
  assert.equal(nextAlphaId, 3);

  const nextBetaId = getNextTeacherIntegerId(betaFaculty, 'org-beta');
  assert.equal(nextBetaId, 2);

  console.log('✓ 2.3: Multi-tenant faculty ID isolation verified.');
}

// ============================================================================
// 3. PARENT ONBOARDING & MULTI-CHILD LINKAGE TESTS
// ============================================================================

// Test 3.1: Parent with multiple children (e.g. Rajesh Sharma with Rahul and Priya)
{
  const child1 = createMockStudent({
    id: 'stud-1',
    name: 'Rahul Sharma',
    classGrade: 'Class 10',
    guardian: {
      fatherName: 'Rajesh Sharma',
      fatherPhone: '+91 98371 99887',
      parentUserId: 'user-parent-rajesh'
    }
  });

  const child2 = createMockStudent({
    id: 'stud-2',
    name: 'Priya Sharma',
    classGrade: 'Class 8',
    guardian: {
      fatherName: 'Rajesh Sharma',
      fatherPhone: '+91 98371 99887',
      parentUserId: 'user-parent-rajesh'
    }
  });

  const studentsList = [child1, child2];

  // Simulating parent grouping logic from PeopleDirectoryModule
  const parentMap = new Map<string, { name: string; phone: string; children: Student[] }>();
  studentsList.forEach(s => {
    const key = s.guardian.parentUserId || s.guardian.fatherPhone;
    let entry = parentMap.get(key);
    if (!entry) {
      entry = { name: s.guardian.fatherName, phone: s.guardian.fatherPhone, children: [] };
      parentMap.set(key, entry);
    }
    entry.children.push(s);
  });

  assert.equal(parentMap.size, 1, 'Only one aggregated parent entry created for multiple children');
  const rajesh = parentMap.get('user-parent-rajesh')!;
  assert.equal(rajesh.children.length, 2);
  assert.equal(rajesh.children[0].name, 'Rahul Sharma');
  assert.equal(rajesh.children[1].name, 'Priya Sharma');
  console.log('✓ 3.1: Parent with multiple children correctly groups all wards without duplicates.');
}

// Test 3.2: Fee status aggregation for parent with unpaid dues on one child
{
  const invoices: FeeInvoice[] = [
    {
      id: 'inv-1',
      orgId: 'org-test-1',
      branchId: 'branch-1',
      studentId: 'stud-1',
      invoiceNo: 'INV-1',
      monthYear: 'Nov 2026',
      title: 'Tuition Fee',
      amount: 2500,
      discount: 0,
      lateFee: 0,
      netAmount: 2500,
      paidAmount: 2500,
      dueDate: '2026-11-10',
      status: 'paid',
      payments: [],
      createdAt: '2026-11-01'
    },
    {
      id: 'inv-2',
      orgId: 'org-test-1',
      branchId: 'branch-1',
      studentId: 'stud-2',
      invoiceNo: 'INV-2',
      monthYear: 'Nov 2026',
      title: 'Tuition Fee',
      amount: 2000,
      discount: 0,
      lateFee: 0,
      netAmount: 2000,
      paidAmount: 0,
      dueDate: '2026-11-10',
      status: 'pending',
      payments: [],
      createdAt: '2026-11-01'
    }
  ];

  // Fee calculation per student
  const isFeeDueForStudent = (studentId: string) =>
    invoices.some(i => i.studentId === studentId && i.status !== 'paid');

  assert.equal(isFeeDueForStudent('stud-1'), false, 'Child 1 is paid');
  assert.equal(isFeeDueForStudent('stud-2'), true, 'Child 2 has dues');

  const parentHasDue = ['stud-1', 'stud-2'].some(isFeeDueForStudent);
  assert.equal(parentHasDue, true, 'Parent overview reflects unpaid due across any child');
  console.log('✓ 3.2: Parent fee dues accurately aggregate across all linked children.');
}

console.log('--- All Onboarding & ID System Tests Passed Successfully! ---');
