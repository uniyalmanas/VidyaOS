import type { Student, Teacher } from '../types';

/**
 * Normalizes student records:
 * 1. Ensures every student has a unique fallback `userId`.
 * 2. Assigns or preserves consecutive unique integer IDs starting from 1 per organization.
 * 3. Keeps `rollNo` aligned with the integer ID if numeric.
 */
export function normalizeStudents(list: Student[]): Student[] {
  const withUserIds = list.map(s => {
    if (s.userId) return s;
    const cleanDigits = (s.phone || '').replace(/[^0-9]/g, '').slice(-10);
    return {
      ...s,
      userId: `user-stud-${cleanDigits || s.id}-${Math.random().toString(36).substring(2, 6)}`
    };
  });

  const usedPerOrg = new Map<string, Set<number>>();
  withUserIds.forEach(s => {
    const org = s.orgId || 'org-default';
    if (!usedPerOrg.has(org)) usedPerOrg.set(org, new Set<number>());
    if (typeof s.integerId === 'number' && s.integerId > 0 && !usedPerOrg.get(org)!.has(s.integerId)) {
      usedPerOrg.get(org)!.add(s.integerId);
    }
  });

  const nextPerOrg = new Map<string, number>();

  return withUserIds.map(s => {
    const org = s.orgId || 'org-default';
    const used = usedPerOrg.get(org)!;
    let nextId = nextPerOrg.get(org) || 1;
    let intId = s.integerId;

    if (typeof intId !== 'number' || intId <= 0) {
      while (used.has(nextId)) {
        nextId++;
      }
      intId = nextId;
      used.add(intId);
      nextId++;
      nextPerOrg.set(org, nextId);
    }

    return {
      ...s,
      integerId: intId,
      rollNo: (s.rollNo && /^\d+$/.test(s.rollNo)) ? s.rollNo : String(intId)
    };
  });
}

/**
 * Calculates the next unique integer ID for a new student in an organization.
 */
export function getNextStudentIntegerId(existingStudents: Student[], orgId: string): number {
  const orgStudents = existingStudents.filter(s => s.orgId === orgId);
  return orgStudents.reduce((max, s) => {
    const val = s.integerId || (s.rollNo && /^\d+$/.test(s.rollNo) ? parseInt(s.rollNo, 10) : 0);
    return Math.max(max, val || 0);
  }, 0) + 1;
}

/**
 * Scans teachers list:
 * 1. Identifies duplicates with identical phone numbers or names within the same coaching center.
 * 2. Merges batch assignments into canonical record and assigns distinct non-shared userIds.
 * 3. Assigns and guarantees unique consecutive integer IDs starting from 1 per organization.
 */
export function normalizeAndDeduplicateTeachers(rawTeachers: Teacher[]): { cleaned: Teacher[]; removed: Teacher[] } {
  const seenPhone = new Map<string, Teacher>();
  const seenName = new Map<string, Teacher>();
  const cleaned: Teacher[] = [];
  const removed: Teacher[] = [];

  rawTeachers.forEach(t => {
    const cleanDigits = (t.phone || '').replace(/[^0-9]/g, '').slice(-10);
    const cleanName = (t.name || '').trim().toLowerCase();
    const phoneKey = cleanDigits ? `${t.orgId}::${cleanDigits}` : null;
    const nameKey = cleanName ? `${t.orgId}::${cleanName}` : null;

    let canonical: Teacher | undefined;
    if (phoneKey && seenPhone.has(phoneKey)) {
      canonical = seenPhone.get(phoneKey);
    } else if (nameKey && seenName.has(nameKey)) {
      canonical = seenName.get(nameKey);
    }

    if (canonical) {
      canonical.assignedBatchIds = Array.from(new Set([
        ...(canonical.assignedBatchIds || []),
        ...(t.assignedBatchIds || [])
      ]));
      removed.push(t);
    } else {
      const safeTeacher: Teacher = {
        ...t,
        userId: t.userId || `user-teach-${cleanDigits || t.id}-${Math.random().toString(36).substring(2, 6)}`
      };
      if (phoneKey) seenPhone.set(phoneKey, safeTeacher);
      if (nameKey) seenName.set(nameKey, safeTeacher);
      cleaned.push(safeTeacher);
    }
  });

  const usedPerOrg = new Map<string, Set<number>>();
  cleaned.forEach(t => {
    const org = t.orgId || 'org-default';
    if (!usedPerOrg.has(org)) usedPerOrg.set(org, new Set<number>());
    if (typeof t.integerId === 'number' && t.integerId > 0 && !usedPerOrg.get(org)!.has(t.integerId)) {
      usedPerOrg.get(org)!.add(t.integerId);
    }
  });

  const nextPerOrg = new Map<string, number>();
  const withIntegerIds = cleaned.map(t => {
    const org = t.orgId || 'org-default';
    const used = usedPerOrg.get(org)!;
    let nextId = nextPerOrg.get(org) || 1;
    let intId = t.integerId;

    if (typeof intId !== 'number' || intId <= 0) {
      while (used.has(nextId)) {
        nextId++;
      }
      intId = nextId;
      used.add(intId);
      nextId++;
      nextPerOrg.set(org, nextId);
    }

    return {
      ...t,
      integerId: intId
    };
  });

  return { cleaned: withIntegerIds, removed };
}

/**
 * Calculates the next unique integer ID for a new faculty member in an organization.
 */
export function getNextTeacherIntegerId(existingTeachers: Teacher[], orgId: string): number {
  const orgTeachers = existingTeachers.filter(t => t.orgId === orgId);
  return orgTeachers.reduce((max, t) => Math.max(max, t.integerId || 0), 0) + 1;
}
