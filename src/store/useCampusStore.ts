import { create } from 'zustand';
import { createSeedState } from '@/data/seed';
import {
  detectInterviewConflicts,
  evaluateEligibility,
  findDuplicateOffers,
  type ConflictDetail,
} from '@/lib/calculations';
import { generateId, generateRefId, nowIso } from '@/lib/utils';
import { backupPayloadSchema } from '@/lib/validation';
import {
  ROLE_DEFINITIONS,
  SCHEMA_VERSION,
  type ActivityEntry,
  type CampusHireStateData,
  type CompanyDrive,
  type InstituteSettings,
  type InterviewRound,
  type ModuleKey,
  type NotificationItem,
  type OfferRecord,
  type Registration,
  type RoleId,
  type StudentProfile,
  type TrainingAssessment,
} from '@/types/models';

const STORAGE_KEY = 'leo_campushire_state_v1';

function loadInitialState(): CampusHireStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as CampusHireStateData;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.students)) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

function saveState(data: CampusHireStateData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota exceeded or unavailable in private mode
  }
}

function extractData(state: CampusStore): CampusHireStateData {
  return {
    schemaVersion: state.schemaVersion,
    students: state.students,
    drives: state.drives,
    registrations: state.registrations,
    interviews: state.interviews,
    training: state.training,
    offers: state.offers,
    activity: state.activity,
    notifications: state.notifications,
    settings: state.settings,
    activeRole: state.activeRole,
  };
}

function appendActivity(
  state: CampusStore,
  module: ModuleKey,
  action: string,
  entityRefId: string,
  summary: string
): ActivityEntry[] {
  const roleDef = ROLE_DEFINITIONS[state.activeRole];
  const entry: ActivityEntry = {
    id: generateId('act'),
    timestamp: nowIso(),
    actorRole: state.activeRole,
    actorName: roleDef.defaultUserName,
    module,
    action,
    entityRefId,
    summary,
  };
  return [entry, ...state.activity].slice(0, 200);
}

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
  conflicts?: ConflictDetail[];
  warning?: string;
}

interface CampusStore extends CampusHireStateData {
  // Role & Settings
  setActiveRole: (role: RoleId) => void;
  updateSettings: (partial: Partial<InstituteSettings>) => void;
  toggleTheme: () => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addNotification: (item: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>) => void;

  // Students
  addStudent: (input: Omit<StudentProfile, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<StudentProfile>;
  updateStudent: (id: string, input: Partial<Omit<StudentProfile, 'id' | 'refId' | 'createdAt'>>) => ActionResult<StudentProfile>;
  archiveStudent: (id: string, archived: boolean) => ActionResult;
  bulkImportStudents: (rows: Array<Omit<StudentProfile, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>>) => { added: number; skippedDuplicates: number };

  // Drives
  addDrive: (input: Omit<CompanyDrive, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<CompanyDrive>;
  updateDrive: (id: string, input: Partial<Omit<CompanyDrive, 'id' | 'refId' | 'createdAt'>>) => ActionResult<CompanyDrive>;
  duplicateDrive: (id: string) => ActionResult<CompanyDrive>;
  archiveDrive: (id: string, archived: boolean) => ActionResult;

  // Registrations & Shortlists
  addRegistration: (input: {
    driveId: string;
    studentId: string;
    registered: boolean;
    round: string;
    status: Registration['status'];
    note: string;
    overrideByCoordinator?: boolean;
  }) => ActionResult<Registration>;
  updateRegistration: (
    id: string,
    input: Partial<Pick<Registration, 'registered' | 'round' | 'status' | 'note' | 'overrideByCoordinator'>>
  ) => ActionResult<Registration>;
  reEvaluateRegistration: (id: string) => ActionResult<Registration>;
  archiveRegistration: (id: string, archived: boolean) => ActionResult;

  // Interviews
  addInterview: (
    input: Omit<InterviewRound, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>,
    allowConflictOverride?: boolean
  ) => ActionResult<InterviewRound>;
  updateInterview: (
    id: string,
    input: Partial<Omit<InterviewRound, 'id' | 'refId' | 'createdAt'>>,
    allowConflictOverride?: boolean
  ) => ActionResult<InterviewRound>;
  archiveInterview: (id: string, archived: boolean) => ActionResult;

  // Training
  addTraining: (input: Omit<TrainingAssessment, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<TrainingAssessment>;
  updateTraining: (id: string, input: Partial<Omit<TrainingAssessment, 'id' | 'refId' | 'createdAt'>>) => ActionResult<TrainingAssessment>;
  archiveTraining: (id: string, archived: boolean) => ActionResult;

  // Offers
  addOffer: (input: Omit<OfferRecord, 'id' | 'refId' | 'duplicateFlag' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<OfferRecord>;
  updateOffer: (id: string, input: Partial<Omit<OfferRecord, 'id' | 'refId' | 'createdAt'>>) => ActionResult<OfferRecord>;
  archiveOffer: (id: string, archived: boolean) => ActionResult;

  // Backup / Restore / Reset
  restoreFromBackup: (jsonObj: unknown) => ActionResult;
  resetDemoData: () => void;
  getBackupPayload: () => CampusHireStateData;
}

export const useCampusStore = create<CampusStore>((set, get) => {
  const initial = loadInitialState();

  const commit = (updater: (s: CampusStore) => Partial<CampusStore>) => {
    set((s) => {
      const patch = updater(s);
      const next = { ...s, ...patch };
      saveState(extractData(next));
      return patch;
    });
  };

  return {
    ...initial,

    setActiveRole: (role) => {
      commit((s) => ({
        activeRole: role,
        activity: appendActivity(
          s,
          'settings',
          'Switched Role',
          role,
          `Switched demo persona to ${ROLE_DEFINITIONS[role].label}.`
        ),
      }));
    },

    updateSettings: (partial) => {
      commit((s) => {
        const nextSettings = {
          ...s.settings,
          ...partial,
          policies: {
            ...s.settings.policies,
            ...(partial.policies ?? {}),
          },
          refPrefixes: {
            ...s.settings.refPrefixes,
            ...(partial.refPrefixes ?? {}),
          },
        };
        return {
          settings: nextSettings,
          activity: appendActivity(s, 'settings', 'Updated Settings', 'CONFIG', 'Updated institute profile or placement settings.'),
        };
      });
    },

    toggleTheme: () => {
      commit((s) => ({
        settings: {
          ...s.settings,
          theme: s.settings.theme === 'dark' ? 'light' : 'dark',
        },
      }));
    },

    markNotificationRead: (id) => {
      commit((s) => ({
        notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },

    markAllNotificationsRead: () => {
      commit((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, read: true })),
      }));
    },

    addNotification: (item) => {
      commit((s) => ({
        notifications: [
          { ...item, id: generateId('ntf'), read: false, createdAt: nowIso() },
          ...s.notifications,
        ].slice(0, 40),
      }));
    },

    // --- STUDENTS ---
    addStudent: (input) => {
      const state = get();
      const dup = state.students.find(
        (st) => st.rollNumber.trim().toLowerCase() === input.rollNumber.trim().toLowerCase() && !st.archived
      );
      if (dup) {
        return { ok: false, error: `Roll number "${input.rollNumber}" already exists (${dup.refId}).` };
      }
      const refId = generateRefId(state.settings.refPrefixes.student, state.students.map((x) => x.refId));
      const now = nowIso();
      const record: StudentProfile = {
        ...input,
        id: generateId('stu'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((s) => ({
        students: [record, ...s.students],
        activity: appendActivity(s, 'students', 'Created Student', refId, `Added student profile ${record.studentAlias} (${record.rollNumber}).`),
      }));
      return { ok: true, data: record };
    },

    updateStudent: (id, input) => {
      const state = get();
      const target = state.students.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Student not found.' };
      if (input.rollNumber) {
        const dup = state.students.find(
          (st) =>
            st.id !== id &&
            !st.archived &&
            st.rollNumber.trim().toLowerCase() === input.rollNumber!.trim().toLowerCase()
        );
        if (dup) {
          return { ok: false, error: `Roll number "${input.rollNumber}" is already assigned to ${dup.studentAlias} (${dup.refId}).` };
        }
      }
      const updated: StudentProfile = { ...target, ...input, updatedAt: nowIso() };
      commit((s) => ({
        students: s.students.map((x) => (x.id === id ? updated : x)),
        activity: appendActivity(s, 'students', 'Updated Student', updated.refId, `Updated profile for ${updated.studentAlias}.`),
      }));
      return { ok: true, data: updated };
    },

    archiveStudent: (id, archived) => {
      const target = get().students.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Student not found.' };
      commit((s) => ({
        students: s.students.map((x) =>
          x.id === id ? { ...x, archived, status: archived ? 'Archived' : 'Active', updatedAt: nowIso() } : x
        ),
        activity: appendActivity(
          s,
          'students',
          archived ? 'Archived Student' : 'Restored Student',
          target.refId,
          `${archived ? 'Archived' : 'Restored'} ${target.studentAlias} (${target.rollNumber}).`
        ),
      }));
      return { ok: true };
    },

    bulkImportStudents: (rows) => {
      const state = get();
      const existingRolls = new Set(state.students.map((s) => s.rollNumber.trim().toLowerCase()));
      const existingRefs = state.students.map((s) => s.refId);
      const newRecords: StudentProfile[] = [];
      let skippedDuplicates = 0;
      const now = nowIso();

      for (const r of rows) {
        const key = r.rollNumber.trim().toLowerCase();
        if (!key || existingRolls.has(key)) {
          skippedDuplicates += 1;
          continue;
        }
        existingRolls.add(key);
        const refId = generateRefId(state.settings.refPrefixes.student, existingRefs);
        existingRefs.push(refId);
        newRecords.push({
          ...r,
          id: generateId('stu'),
          refId,
          archived: false,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (newRecords.length > 0) {
        commit((s) => ({
          students: [...newRecords, ...s.students],
          activity: appendActivity(
            s,
            'students',
            'CSV Import',
            `BATCH-${newRecords.length}`,
            `Imported ${newRecords.length} student(s) via CSV (${skippedDuplicates} duplicate(s) skipped).`
          ),
        }));
      }
      return { added: newRecords.length, skippedDuplicates };
    },

    // --- DRIVES ---
    addDrive: (input) => {
      const state = get();
      const refId = generateRefId(state.settings.refPrefixes.drive, state.drives.map((x) => x.refId));
      const now = nowIso();
      const record: CompanyDrive = {
        ...input,
        id: generateId('drv'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((s) => ({
        drives: [record, ...s.drives],
        activity: appendActivity(s, 'drives', 'Created Drive', refId, `Created drive for ${record.company} (${record.openings} openings).`),
      }));
      return { ok: true, data: record };
    },

    updateDrive: (id, input) => {
      const target = get().drives.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Drive not found.' };
      const updated: CompanyDrive = { ...target, ...input, updatedAt: nowIso() };
      commit((s) => ({
        drives: s.drives.map((x) => (x.id === id ? updated : x)),
        activity: appendActivity(s, 'drives', 'Updated Drive', updated.refId, `Updated drive ${updated.company} (Status: ${updated.status}).`),
      }));
      return { ok: true, data: updated };
    },

    duplicateDrive: (id) => {
      const state = get();
      const source = state.drives.find((x) => x.id === id);
      if (!source) return { ok: false, error: 'Drive not found.' };
      const refId = generateRefId(state.settings.refPrefixes.drive, state.drives.map((x) => x.refId));
      const now = nowIso();
      const copy: CompanyDrive = {
        ...source,
        id: generateId('drv'),
        refId,
        company: `${source.company} (Copy)`,
        status: 'Draft',
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((s) => ({
        drives: [copy, ...s.drives],
        activity: appendActivity(s, 'drives', 'Duplicated Drive', refId, `Duplicated ${source.refId} into draft ${refId}.`),
      }));
      return { ok: true, data: copy };
    },

    archiveDrive: (id, archived) => {
      const target = get().drives.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Drive not found.' };
      commit((s) => ({
        drives: s.drives.map((x) =>
          x.id === id ? { ...x, archived, status: archived ? 'Archived' : 'Open', updatedAt: nowIso() } : x
        ),
        activity: appendActivity(
          s,
          'drives',
          archived ? 'Archived Drive' : 'Restored Drive',
          target.refId,
          `${archived ? 'Archived' : 'Restored'} drive ${target.company}.`
        ),
      }));
      return { ok: true };
    },

    // --- REGISTRATIONS ---
    addRegistration: (input) => {
      const state = get();
      const student = state.students.find((x) => x.id === input.studentId);
      const drive = state.drives.find((x) => x.id === input.driveId);
      if (!student || !drive) return { ok: false, error: 'Selected student or drive does not exist.' };

      const existing = state.registrations.find(
        (r) => !r.archived && r.driveId === input.driveId && r.studentId === input.studentId
      );
      if (existing) {
        return { ok: false, error: `${student.studentAlias} is already registered/listed for ${drive.company} (${existing.refId}).` };
      }

      const evaluation = evaluateEligibility(student, drive, state.offers);
      if (!evaluation.eligible && input.registered && !input.overrideByCoordinator) {
        return {
          ok: false,
          error: `Student fails explicit rule(s): ${evaluation.summary}. Enable Coordinator Override with a note to proceed.`,
        };
      }

      const refId = generateRefId(state.settings.refPrefixes.registration, state.registrations.map((x) => x.refId));
      const now = nowIso();
      const record: Registration = {
        id: generateId('reg'),
        refId,
        driveId: input.driveId,
        studentId: input.studentId,
        criteriaCheck: evaluation,
        registered: input.registered,
        round: input.round,
        status: input.status,
        note: input.note,
        overrideByCoordinator: input.overrideByCoordinator,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      commit((s) => ({
        registrations: [record, ...s.registrations],
        activity: appendActivity(
          s,
          'registrations',
          'Created Registration',
          refId,
          `${student.studentAlias} → ${drive.company} (${record.status}${record.overrideByCoordinator ? ', override' : ''}).`
        ),
      }));
      return { ok: true, data: record };
    },

    updateRegistration: (id, input) => {
      const state = get();
      const target = state.registrations.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Registration record not found.' };
      const updated: Registration = { ...target, ...input, updatedAt: nowIso() };
      const stu = state.students.find((x) => x.id === updated.studentId);
      const drv = state.drives.find((x) => x.id === updated.driveId);
      commit((s) => ({
        registrations: s.registrations.map((x) => (x.id === id ? updated : x)),
        activity: appendActivity(
          s,
          'registrations',
          'Updated Stage/Status',
          updated.refId,
          `${stu?.studentAlias ?? 'Student'} @ ${drv?.company ?? 'Drive'} → ${updated.status} (${updated.round}).`
        ),
      }));
      return { ok: true, data: updated };
    },

    reEvaluateRegistration: (id) => {
      const state = get();
      const target = state.registrations.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Registration record not found.' };
      const stu = state.students.find((x) => x.id === target.studentId);
      const drv = state.drives.find((x) => x.id === target.driveId);
      if (!stu || !drv) return { ok: false, error: 'Linked student or drive missing.' };
      const criteriaCheck = evaluateEligibility(stu, drv, state.offers);
      const updated: Registration = { ...target, criteriaCheck, updatedAt: nowIso() };
      commit((s) => ({
        registrations: s.registrations.map((x) => (x.id === id ? updated : x)),
        activity: appendActivity(
          s,
          'registrations',
          'Re-evaluated Rules',
          updated.refId,
          `Re-evaluated eligibility rules for ${stu.studentAlias} on ${drv.company}: ${criteriaCheck.eligible ? 'Eligible' : 'Not Eligible'}.`
        ),
      }));
      return { ok: true, data: updated };
    },

    archiveRegistration: (id, archived) => {
      const target = get().registrations.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Registration not found.' };
      commit((s) => ({
        registrations: s.registrations.map((x) => (x.id === id ? { ...x, archived, updatedAt: nowIso() } : x)),
        activity: appendActivity(
          s,
          'registrations',
          archived ? 'Archived Registration' : 'Restored Registration',
          target.refId,
          `${archived ? 'Archived' : 'Restored'} registration ${target.refId}.`
        ),
      }));
      return { ok: true };
    },

    // --- INTERVIEWS ---
    addInterview: (input, allowConflictOverride = false) => {
      const state = get();
      const studentMap = Object.fromEntries(state.students.map((s) => [s.id, s.studentAlias]));
      const conflicts = detectInterviewConflicts({ ...input, id: '__new__' }, state.interviews, studentMap);
      if (conflicts.length > 0 && !allowConflictOverride) {
        return {
          ok: false,
          error: 'Schedule conflict detected. Resolve the overlap or adjust the slot.',
          conflicts,
        };
      }
      const refId = generateRefId(state.settings.refPrefixes.interview, state.interviews.map((x) => x.refId));
      const now = nowIso();
      const record: InterviewRound = {
        ...input,
        id: generateId('int'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      const stu = studentMap[record.candidateId] ?? 'Candidate';
      commit((s) => ({
        interviews: [record, ...s.interviews],
        activity: appendActivity(
          s,
          'interviews',
          'Scheduled Interview',
          refId,
          `Scheduled ${record.roundType} for ${stu} (${record.panelLabel}).`
        ),
      }));
      return { ok: true, data: record, conflicts: conflicts.length ? conflicts : undefined };
    },

    updateInterview: (id, input, allowConflictOverride = false) => {
      const state = get();
      const target = state.interviews.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Interview slot not found.' };
      const merged: InterviewRound = { ...target, ...input, updatedAt: nowIso() };
      const studentMap = Object.fromEntries(state.students.map((s) => [s.id, s.studentAlias]));
      const conflicts = detectInterviewConflicts(merged, state.interviews, studentMap);
      if (conflicts.length > 0 && !allowConflictOverride) {
        return {
          ok: false,
          error: 'Schedule conflict detected for the updated time/panel.',
          conflicts,
        };
      }
      commit((s) => ({
        interviews: s.interviews.map((x) => (x.id === id ? merged : x)),
        activity: appendActivity(
          s,
          'interviews',
          'Updated Interview',
          merged.refId,
          `Updated ${merged.roundType} for ${studentMap[merged.candidateId] ?? 'Candidate'} → Outcome: ${merged.outcome}.`
        ),
      }));
      return { ok: true, data: merged, conflicts: conflicts.length ? conflicts : undefined };
    },

    archiveInterview: (id, archived) => {
      const target = get().interviews.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Interview not found.' };
      commit((s) => ({
        interviews: s.interviews.map((x) => (x.id === id ? { ...x, archived, updatedAt: nowIso() } : x)),
        activity: appendActivity(
          s,
          'interviews',
          archived ? 'Archived Interview' : 'Restored Interview',
          target.refId,
          `${archived ? 'Archived' : 'Restored'} interview ${target.refId}.`
        ),
      }));
      return { ok: true };
    },

    // --- TRAINING ---
    addTraining: (input) => {
      const state = get();
      const refId = generateRefId(state.settings.refPrefixes.training, state.training.map((x) => x.refId));
      const now = nowIso();
      const record: TrainingAssessment = {
        ...input,
        id: generateId('trn'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      const stu = state.students.find((x) => x.id === record.studentId)?.studentAlias ?? 'Student';
      commit((s) => ({
        training: [record, ...s.training],
        activity: appendActivity(s, 'training', 'Added Training Record', refId, `Recorded "${record.course}" for ${stu} (${record.attendance}).`),
      }));
      return { ok: true, data: record };
    },

    updateTraining: (id, input) => {
      const state = get();
      const target = state.training.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Training record not found.' };
      const updated: TrainingAssessment = { ...target, ...input, updatedAt: nowIso() };
      commit((s) => ({
        training: s.training.map((x) => (x.id === id ? updated : x)),
        activity: appendActivity(
          s,
          'training',
          'Updated Training',
          updated.refId,
          `Updated ${updated.course} (${updated.attendance}, Completion: ${updated.completion}${updated.score !== null ? `, Score: ${updated.score}` : ''}).`
        ),
      }));
      return { ok: true, data: updated };
    },

    archiveTraining: (id, archived) => {
      const target = get().training.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Training record not found.' };
      commit((s) => ({
        training: s.training.map((x) => (x.id === id ? { ...x, archived, updatedAt: nowIso() } : x)),
        activity: appendActivity(
          s,
          'training',
          archived ? 'Archived Training' : 'Restored Training',
          target.refId,
          `${archived ? 'Archived' : 'Restored'} training record ${target.refId}.`
        ),
      }));
      return { ok: true };
    },

    // --- OFFERS ---
    addOffer: (input) => {
      const state = get();
      const stu = state.students.find((x) => x.id === input.studentId);
      const drv = state.drives.find((x) => x.id === input.driveId);
      if (!stu || !drv) return { ok: false, error: 'Selected student or drive does not exist.' };

      const dupCheck = findDuplicateOffers(input.studentId, input.driveId, state.offers);
      if (dupCheck.isSameDriveDuplicate) {
        return {
          ok: false,
          error: `${stu.studentAlias} already has an active offer from ${drv.company}. Edit the existing offer instead.`,
        };
      }

      const duplicateFlag = dupCheck.otherActiveOffers.length > 0;
      const refId = generateRefId(state.settings.refPrefixes.offer, state.offers.map((x) => x.refId));
      const now = nowIso();
      const record: OfferRecord = {
        ...input,
        id: generateId('ofr'),
        refId,
        duplicateFlag,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      const shouldMarkPlaced = record.offerStatus === 'Accepted' && stu.status !== 'Placed';

      commit((s) => ({
        offers: [record, ...s.offers],
        students: shouldMarkPlaced
          ? s.students.map((st) => (st.id === stu.id ? { ...st, status: 'Placed', updatedAt: now } : st))
          : s.students,
        notifications: duplicateFlag
          ? [
              {
                id: generateId('ntf'),
                title: 'Duplicate Offer Flagged',
                message: `${stu.studentAlias} now holds multiple active offers (${record.refId} from ${drv.company}).`,
                module: 'offers' as const,
                linkTo: '/offers',
                severity: 'warning' as const,
                read: false,
                createdAt: now,
              },
              ...s.notifications,
            ].slice(0, 40)
          : s.notifications,
        activity: appendActivity(
          s,
          'offers',
          'Recorded Offer',
          refId,
          `Recorded ${record.offerStatus} offer for ${stu.studentAlias} at ${drv.company} (${record.packageLabel})${duplicateFlag ? ' [Duplicate Flagged]' : ''}.`
        ),
      }));

      return {
        ok: true,
        data: record,
        warning: duplicateFlag
          ? `Duplicate policy notice: ${stu.studentAlias} already holds ${dupCheck.otherActiveOffers.length} active offer(s). Offer saved with Duplicate Flag.`
          : undefined,
      };
    },

    updateOffer: (id, input) => {
      const state = get();
      const target = state.offers.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Offer record not found.' };
      const merged: OfferRecord = { ...target, ...input, updatedAt: nowIso() };
      const dupCheck = findDuplicateOffers(merged.studentId, merged.driveId, state.offers, id);
      merged.duplicateFlag = dupCheck.otherActiveOffers.length > 0 && ['Extended', 'Accepted', 'On Hold'].includes(merged.offerStatus);
      const stu = state.students.find((x) => x.id === merged.studentId);
      const drv = state.drives.find((x) => x.id === merged.driveId);
      const shouldMarkPlaced = merged.offerStatus === 'Accepted' && stu && stu.status !== 'Placed';

      commit((s) => ({
        offers: s.offers.map((x) => (x.id === id ? merged : x)),
        students: shouldMarkPlaced
          ? s.students.map((st) => (st.id === merged.studentId ? { ...st, status: 'Placed', updatedAt: nowIso() } : st))
          : s.students,
        activity: appendActivity(
          s,
          'offers',
          'Updated Offer',
          merged.refId,
          `Updated ${stu?.studentAlias ?? 'Student'} @ ${drv?.company ?? 'Drive'} offer → ${merged.offerStatus}.`
        ),
      }));
      return { ok: true, data: merged };
    },

    archiveOffer: (id, archived) => {
      const target = get().offers.find((x) => x.id === id);
      if (!target) return { ok: false, error: 'Offer not found.' };
      commit((s) => ({
        offers: s.offers.map((x) => (x.id === id ? { ...x, archived, updatedAt: nowIso() } : x)),
        activity: appendActivity(
          s,
          'offers',
          archived ? 'Archived Offer' : 'Restored Offer',
          target.refId,
          `${archived ? 'Archived' : 'Restored'} offer ${target.refId}.`
        ),
      }));
      return { ok: true };
    },

    restoreFromBackup: (jsonObj) => {
      const result = backupPayloadSchema.safeParse(jsonObj);
      if (!result.success) {
        return {
          ok: false,
          error: `Invalid backup format: ${result.error.issues[0]?.message ?? 'Schema mismatch.'}`,
        };
      }
      const data = result.data as unknown as CampusHireStateData;
      saveState(data);
      set({
        ...data,
        activity: [
          {
            id: generateId('act'),
            timestamp: nowIso(),
            actorRole: data.activeRole || 'placement_officer',
            actorName: ROLE_DEFINITIONS[data.activeRole || 'placement_officer'].defaultUserName,
            module: 'settings' as const,
            action: 'Restored Backup',
            entityRefId: 'BACKUP',
            summary: `Restored JSON backup (${data.students.length} students, ${data.drives.length} drives, ${data.offers.length} offers).`,
          },
          ...(data.activity || []),
        ].slice(0, 200),
      });
      return { ok: true };
    },

    resetDemoData: () => {
      const seed = createSeedState();
      saveState(seed);
      set({ ...seed });
    },

    getBackupPayload: () => extractData(get()),
  };
});
