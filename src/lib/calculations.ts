import type {
  CompanyDrive,
  CriteriaEvaluation,
  InterviewRound,
  OfferRecord,
  Registration,
  RuleCheckItem,
  StudentProfile,
  TrainingAssessment,
} from '@/types/models';
import { nowIso } from './utils';

/**
 * Evaluates a student against a drive's explicit, non-discriminatory eligibility rules.
 * Every check is transparently recorded so coordinators and students can inspect the exact reason.
 */
export function evaluateEligibility(
  student: StudentProfile,
  drive: CompanyDrive,
  existingOffers: OfferRecord[] = []
): CriteriaEvaluation {
  const checks: RuleCheckItem[] = [];

  // 1. Active student status check
  const activePass = !student.archived && (student.status === 'Active' || student.status === 'Placed');
  checks.push({
    rule: 'Student Status',
    expected: 'Active (or Placed if allowed)',
    actual: student.archived ? 'Archived' : student.status,
    passed: activePass,
  });

  // 2. Minimum CGPA threshold
  const cgpaPass = student.cgpa >= drive.criteria.minCgpa;
  checks.push({
    rule: 'Minimum CGPA',
    expected: `≥ ${drive.criteria.minCgpa.toFixed(1)}`,
    actual: student.cgpa.toFixed(2),
    passed: cgpaPass,
  });

  // 3. Branch eligibility
  const branchList = drive.criteria.allowedBranches;
  const branchPass =
    branchList.length === 0 ||
    branchList.map((b) => b.toLowerCase()).includes(student.branch.toLowerCase());
  checks.push({
    rule: 'Eligible Branch',
    expected: branchList.length > 0 ? branchList.join(', ') : 'All Branches',
    actual: student.branch,
    passed: branchPass,
  });

  // 4. Programme eligibility
  const progList = drive.criteria.allowedProgrammes;
  const progPass =
    progList.length === 0 ||
    progList.map((p) => p.toLowerCase()).includes(student.programme.toLowerCase());
  checks.push({
    rule: 'Eligible Programme',
    expected: progList.length > 0 ? progList.join(', ') : 'All Programmes',
    actual: student.programme,
    passed: progPass,
  });

  // 5. Academic year eligibility
  const yearList = drive.criteria.allowedYears;
  const yearPass =
    yearList.length === 0 ||
    yearList.map((y) => y.toLowerCase()).includes(student.year.toLowerCase());
  checks.push({
    rule: 'Eligible Year',
    expected: yearList.length > 0 ? yearList.join(', ') : 'All Years',
    actual: student.year,
    passed: yearPass,
  });

  // 6. Required skills check (if drive specifies required skills, at least all listed must match)
  const reqSkills = drive.criteria.requiredSkills.filter(Boolean);
  if (reqSkills.length > 0) {
    const studentSkillsLower = new Set(student.skillTags.map((s) => s.trim().toLowerCase()));
    const missing = reqSkills.filter((sk) => !studentSkillsLower.has(sk.trim().toLowerCase()));
    checks.push({
      rule: 'Required Skills',
      expected: reqSkills.join(', '),
      actual: missing.length === 0 ? 'All matched' : `Missing: ${missing.join(', ')}`,
      passed: missing.length === 0,
    });
  }

  // 7. Existing active offers policy
  const activeOffersForStudent = existingOffers.filter(
    (o) =>
      !o.archived &&
      o.studentId === student.id &&
      (o.offerStatus === 'Accepted' || o.offerStatus === 'Extended')
  );
  const maxAllowed = drive.criteria.maxActiveOffers;
  const offersPass = activeOffersForStudent.length < maxAllowed;
  checks.push({
    rule: 'Active Offer Limit',
    expected: `< ${maxAllowed} active offer(s)`,
    actual: `${activeOffersForStudent.length} active offer(s)`,
    passed: offersPass,
  });

  const failedChecks = checks.filter((c) => !c.passed);
  const eligible = failedChecks.length === 0;
  const summary = eligible
    ? 'Meets all configured eligibility rules'
    : `Not eligible: ${failedChecks.map((f) => f.rule).join(', ')}`;

  return {
    eligible,
    checks,
    summary,
    evaluatedAt: nowIso(),
  };
}

export interface ConflictDetail {
  type: 'panel' | 'candidate';
  conflictingRefId: string;
  conflictingSlot: string;
  message: string;
}

/**
 * Checks whether a proposed interview slot overlaps with any existing non-cancelled interview
 * on the same panel OR for the same candidate.
 */
export function detectInterviewConflicts(
  candidate: Pick<InterviewRound, 'id' | 'driveId' | 'panelLabel' | 'candidateId' | 'slotStart' | 'slotEnd' | 'outcome'>,
  existingInterviews: InterviewRound[],
  studentMap?: Record<string, string>
): ConflictDetail[] {
  if (candidate.outcome === 'Cancelled') return [];
  const start = new Date(candidate.slotStart).getTime();
  const end = new Date(candidate.slotEnd).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return [];

  const conflicts: ConflictDetail[] = [];

  for (const item of existingInterviews) {
    if (item.archived || item.id === candidate.id || item.outcome === 'Cancelled') continue;
    const itemStart = new Date(item.slotStart).getTime();
    const itemEnd = new Date(item.slotEnd).getTime();
    if (Number.isNaN(itemStart) || Number.isNaN(itemEnd)) continue;

    const overlaps = start < itemEnd && end > itemStart;
    if (!overlaps) continue;

    const slotLabel = `${item.slotStart.replace('T', ' ')} to ${item.slotEnd.slice(11, 16)}`;

    if (item.panelLabel.trim().toLowerCase() === candidate.panelLabel.trim().toLowerCase()) {
      conflicts.push({
        type: 'panel',
        conflictingRefId: item.refId,
        conflictingSlot: slotLabel,
        message: `Panel "${item.panelLabel}" is already booked (${item.refId}: ${slotLabel}).`,
      });
    }

    if (item.candidateId === candidate.candidateId) {
      const name = studentMap?.[item.candidateId] ?? 'Candidate';
      conflicts.push({
        type: 'candidate',
        conflictingRefId: item.refId,
        conflictingSlot: slotLabel,
        message: `${name} already has an interview scheduled (${item.refId}: ${slotLabel}).`,
      });
    }
  }

  return conflicts;
}

/**
 * Checks whether a student already holds an active/accepted/extended offer.
 */
export function findDuplicateOffers(
  studentId: string,
  driveId: string,
  existingOffers: OfferRecord[],
  excludeOfferId?: string
): { isSameDriveDuplicate: boolean; otherActiveOffers: OfferRecord[] } {
  const relevant = existingOffers.filter(
    (o) =>
      !o.archived &&
      o.id !== excludeOfferId &&
      o.studentId === studentId &&
      (o.offerStatus === 'Extended' || o.offerStatus === 'Accepted' || o.offerStatus === 'On Hold')
  );
  return {
    isSameDriveDuplicate: relevant.some((o) => o.driveId === driveId),
    otherActiveOffers: relevant,
  };
}

export interface DashboardMetrics {
  totalActiveStudents: number;
  eligibleByRulesStudents: number;
  totalRegistrations: number;
  shortlistedCount: number;
  interviewSlotsTotal: number;
  interviewsCompleted: number;
  offersRecorded: number;
  offersAccepted: number;
  uniquePlacedStudents: number;
  trainingTotal: number;
  trainingCompletedCount: number;
  trainingCompletionRate: number;
  averagePackageLpa: number;
  highestPackageLpa: number;
  funnel: Array<{ stage: string; count: number; color: string }>;
}

export function computeDashboardMetrics(params: {
  students: StudentProfile[];
  drives: CompanyDrive[];
  registrations: Registration[];
  interviews: InterviewRound[];
  training: TrainingAssessment[];
  offers: OfferRecord[];
  branchFilter?: string;
  dateFrom?: string;
  dateTo?: string;
}): DashboardMetrics {
  const { students, drives, registrations, interviews, training, offers, branchFilter, dateFrom, dateTo } = params;

  const activeStudents = students.filter(
    (s) => !s.archived && (!branchFilter || branchFilter === 'ALL' || s.branch === branchFilter)
  );
  const studentIdSet = new Set(activeStudents.map((s) => s.id));

  const inRange = (dateStr: string) => {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const openDrives = drives.filter((d) => !d.archived && (d.status === 'Open' || d.status === 'Shortlisting' || d.status === 'Interviewing'));

  // Count distinct students who meet eligibility rules of at least one open/active drive
  const eligibleStudentIds = new Set<string>();
  for (const st of activeStudents) {
    for (const dr of openDrives) {
      if (evaluateEligibility(st, dr, offers).eligible) {
        eligibleStudentIds.add(st.id);
        break;
      }
    }
  }

  const filteredRegs = registrations.filter(
    (r) => !r.archived && studentIdSet.has(r.studentId) && inRange(r.createdAt)
  );
  const registeredRegs = filteredRegs.filter(
    (r) => r.registered && r.status !== 'Withdrawn' && r.status !== 'Not Eligible'
  );
  const shortlistedRegs = filteredRegs.filter(
    (r) => r.status === 'Shortlisted' || r.status === 'Selected' || r.status === 'Waitlisted'
  );

  const filteredInterviews = interviews.filter(
    (i) => !i.archived && studentIdSet.has(i.candidateId) && i.outcome !== 'Cancelled' && inRange(i.slotStart)
  );
  const completedInterviews = filteredInterviews.filter((i) =>
    ['Completed', 'Pass', 'Hold', 'Reject'].includes(i.outcome)
  );
  const interviewedStudents = new Set(filteredInterviews.map((i) => i.candidateId));

  const filteredOffers = offers.filter(
    (o) =>
      !o.archived &&
      studentIdSet.has(o.studentId) &&
      o.offerStatus !== 'Revoked' &&
      inRange(o.acceptanceDate || o.createdAt)
  );
  const acceptedOffers = filteredOffers.filter((o) => o.offerStatus === 'Accepted');
  const uniquePlacedStudents = new Set(
    filteredOffers.filter((o) => o.offerStatus === 'Accepted' || o.offerStatus === 'Extended').map((o) => o.studentId)
  ).size;

  const filteredTraining = training.filter(
    (t) => !t.archived && studentIdSet.has(t.studentId) && inRange(t.sessionDate)
  );
  const trainingCompletedCount = filteredTraining.filter((t) => t.completion === 'Completed').length;
  const trainingCompletionRate =
    filteredTraining.length > 0 ? Math.round((trainingCompletedCount / filteredTraining.length) * 100) : 0;

  const validPackages = filteredOffers.map((o) => o.packageLpa).filter((p) => p > 0);
  const averagePackageLpa =
    validPackages.length > 0
      ? Number((validPackages.reduce((a, b) => a + b, 0) / validPackages.length).toFixed(2))
      : 0;
  const highestPackageLpa = validPackages.length > 0 ? Math.max(...validPackages) : 0;

  const funnel = [
    { stage: 'Eligible', count: eligibleStudentIds.size, color: '#1d4ed8' },
    { stage: 'Registered', count: registeredRegs.length, color: '#2563eb' },
    { stage: 'Shortlisted', count: shortlistedRegs.length, color: '#0284c7' },
    { stage: 'Interviewed', count: interviewedStudents.size, color: '#0d9488' },
    { stage: 'Offers', count: filteredOffers.length, color: '#0f766e' },
    { stage: 'Accepted', count: acceptedOffers.length, color: '#115e59' },
  ];

  return {
    totalActiveStudents: activeStudents.length,
    eligibleByRulesStudents: eligibleStudentIds.size,
    totalRegistrations: registeredRegs.length,
    shortlistedCount: shortlistedRegs.length,
    interviewSlotsTotal: filteredInterviews.length,
    interviewsCompleted: completedInterviews.length,
    offersRecorded: filteredOffers.length,
    offersAccepted: acceptedOffers.length,
    uniquePlacedStudents,
    trainingTotal: filteredTraining.length,
    trainingCompletedCount,
    trainingCompletionRate,
    averagePackageLpa,
    highestPackageLpa,
    funnel,
  };
}

export function computeBranchPlacementBreakdown(
  students: StudentProfile[],
  offers: OfferRecord[]
): Array<{ branch: string; total: number; placed: number; offers: number; rate: number; avgLpa: number }> {
  const byBranch = new Map<string, { total: number; placedIds: Set<string>; offers: OfferRecord[] }>();

  for (const s of students) {
    if (s.archived) continue;
    const entry = byBranch.get(s.branch) ?? { total: 0, placedIds: new Set(), offers: [] };
    entry.total += 1;
    byBranch.set(s.branch, entry);
  }

  for (const o of offers) {
    if (o.archived || o.offerStatus === 'Revoked' || o.offerStatus === 'Declined') continue;
    const student = students.find((s) => s.id === o.studentId && !s.archived);
    if (!student) continue;
    const entry = byBranch.get(student.branch);
    if (!entry) continue;
    entry.offers.push(o);
    if (o.offerStatus === 'Accepted' || o.offerStatus === 'Extended') {
      entry.placedIds.add(student.id);
    }
  }

  return Array.from(byBranch.entries()).map(([branch, data]) => {
    const avgLpa =
      data.offers.length > 0
        ? Number((data.offers.reduce((sum, o) => sum + o.packageLpa, 0) / data.offers.length).toFixed(2))
        : 0;
    return {
      branch,
      total: data.total,
      placed: data.placedIds.size,
      offers: data.offers.length,
      rate: data.total > 0 ? Math.round((data.placedIds.size / data.total) * 100) : 0,
      avgLpa,
    };
  });
}

export function parsePackageLpa(label: string): number {
  const cleaned = label.replace(/,/g, '');
  const match = cleaned.match(/(\d+(\.\d+)?)/);
  if (!match) return 0;
  return parseFloat(match[1]);
}
