import { describe, expect, it } from 'vitest';
import {
  computeBranchPlacementBreakdown,
  computeDashboardMetrics,
  detectInterviewConflicts,
  evaluateEligibility,
  findDuplicateOffers,
  parsePackageLpa,
} from '@/lib/calculations';
import { backupPayloadSchema } from '@/lib/validation';
import { createSeedState } from '@/data/seed';

describe('LEO CampusHire — Business Logic & Calculations', () => {
  const seed = createSeedState();

  it('evaluates explicit eligibility rules transparently (pass case)', () => {
    const priya = seed.students.find((s) => s.id === 'stu-2')!; // CSE, 9.15, React
    const freshworks = seed.drives.find((d) => d.id === 'drv-2')!; // minCgpa 7.5, CSE/IT/AI&DS, React
    const res = evaluateEligibility(priya, freshworks, []);
    expect(res.eligible).toBe(true);
    expect(res.checks.every((c) => c.passed)).toBe(true);
  });

  it('explains failed eligibility rules without discriminatory scoring (fail case)', () => {
    const keerthana = seed.students.find((s) => s.id === 'stu-11')!; // CSE, 6.18, no React
    const freshworks = seed.drives.find((d) => d.id === 'drv-2')!; // minCgpa 7.5, React required
    const res = evaluateEligibility(keerthana, freshworks, []);
    expect(res.eligible).toBe(false);
    const failed = res.checks.filter((c) => !c.passed).map((c) => c.rule);
    expect(failed).toContain('Minimum CGPA');
    expect(failed).toContain('Required Skills');
  });

  it('detects panel and candidate interview overlap conflicts', () => {
    const existing = seed.interviews; // stu-1 is booked 2026-12-25T10:00-10:45 on Panel A
    const conflicts = detectInterviewConflicts(
      {
        id: '__new__',
        driveId: 'drv-2',
        panelLabel: 'Panel A — Cloud & UI',
        candidateId: 'stu-1',
        slotStart: '2026-12-25T10:15',
        slotEnd: '2026-12-25T11:00',
        outcome: 'Scheduled',
      },
      existing,
      { 'stu-1': 'Karthik Rajendran' }
    );
    expect(conflicts.some((c) => c.type === 'panel')).toBe(true);
    expect(conflicts.some((c) => c.type === 'candidate')).toBe(true);
  });

  it('allows non-overlapping interview slots on same panel', () => {
    const conflicts = detectInterviewConflicts(
      {
        id: '__new__',
        driveId: 'drv-2',
        panelLabel: 'Panel A — Cloud & UI',
        candidateId: 'stu-4',
        slotStart: '2026-12-25T11:00',
        slotEnd: '2026-12-25T11:45',
        outcome: 'Scheduled',
      },
      seed.interviews
    );
    expect(conflicts).toHaveLength(0);
  });

  it('detects duplicate active offers across drives and same-drive duplicates', () => {
    const dupSame = findDuplicateOffers('stu-2', 'drv-5', seed.offers);
    expect(dupSame.isSameDriveDuplicate).toBe(true);

    const dupOther = findDuplicateOffers('stu-1', 'drv-1', seed.offers);
    expect(dupOther.isSameDriveDuplicate).toBe(false);
    expect(dupOther.otherActiveOffers.length).toBeGreaterThanOrEqual(1);
  });

  it('computes consistent dashboard metrics and placement funnel', () => {
    const metrics = computeDashboardMetrics({
      students: seed.students,
      drives: seed.drives,
      registrations: seed.registrations,
      interviews: seed.interviews,
      training: seed.training,
      offers: seed.offers,
    });
    expect(metrics.totalActiveStudents).toBe(18);
    expect(metrics.funnel).toHaveLength(6);
    expect(metrics.offersAccepted).toBeGreaterThan(0);
    expect(metrics.averagePackageLpa).toBeGreaterThan(0);
    expect(metrics.trainingCompletionRate).toBeGreaterThan(0);
  });

  it('computes branch placement breakdown correctly', () => {
    const rows = computeBranchPlacementBreakdown(seed.students, seed.offers);
    const cse = rows.find((r) => r.branch === 'CSE');
    expect(cse).toBeDefined();
    expect(cse!.placed).toBeGreaterThan(0);
    expect(cse!.rate).toBeGreaterThan(0);
  });

  it('parses INR LPA package strings safely', () => {
    expect(parsePackageLpa('₹10.5 LPA')).toBe(10.5);
    expect(parsePackageLpa('₹4.5 LPA')).toBe(4.5);
    expect(parsePackageLpa('7.2')).toBe(7.2);
  });

  it('validates exported JSON backup schema', () => {
    const result = backupPayloadSchema.safeParse(seed);
    expect(result.success).toBe(true);
    const bad = backupPayloadSchema.safeParse({ foo: 'bar' });
    expect(bad.success).toBe(false);
  });
});
