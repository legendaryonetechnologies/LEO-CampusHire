export type RoleId =
  | 'placement_officer'
  | 'dept_coordinator'
  | 'recruiter_demo'
  | 'student_demo'
  | 'trainer';

export type ModuleKey =
  | 'dashboard'
  | 'students'
  | 'drives'
  | 'registrations'
  | 'interviews'
  | 'training'
  | 'offers'
  | 'reports'
  | 'settings';

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'archive' | 'export';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  description: string;
  defaultUserName: string;
  defaultDepartment: string;
  permissions: Record<ModuleKey, PermissionAction[]>;
}

export type StudentStatus = 'Active' | 'Placed' | 'Higher Studies' | 'Opted Out' | 'Archived';

export interface StudentProfile {
  id: string;
  refId: string;
  studentAlias: string;
  rollNumber: string;
  programme: string;
  branch: string;
  year: string;
  cgpa: number;
  skillTags: string[];
  resumeNote: string;
  emailDemo: string;
  phoneDemo: string;
  status: StudentStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EligibilityCriteria {
  minCgpa: number;
  allowedBranches: string[];
  allowedProgrammes: string[];
  allowedYears: string[];
  requiredSkills: string[];
  maxActiveOffers: number;
}

export type DriveStatus =
  | 'Draft'
  | 'Open'
  | 'Shortlisting'
  | 'Interviewing'
  | 'Completed'
  | 'Cancelled'
  | 'Archived';

export interface CompanyDrive {
  id: string;
  refId: string;
  company: string;
  roles: string[];
  openings: number;
  criteria: EligibilityCriteria;
  applicationCutoff: string; // YYYY-MM-DD
  driveStartDate: string; // YYYY-MM-DD
  driveEndDate: string; // YYYY-MM-DD
  location: string;
  coordinator: string;
  packageLabel: string;
  industry: string;
  description: string;
  status: DriveStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RuleCheckItem {
  rule: string;
  expected: string;
  actual: string;
  passed: boolean;
}

export interface CriteriaEvaluation {
  eligible: boolean;
  checks: RuleCheckItem[];
  summary: string;
  evaluatedAt: string;
}

export type RegistrationStatus =
  | 'Eligible'
  | 'Not Eligible'
  | 'Registered'
  | 'Shortlisted'
  | 'Under Review'
  | 'Waitlisted'
  | 'Withdrawn'
  | 'Selected'
  | 'Not Selected';

export interface Registration {
  id: string;
  refId: string;
  driveId: string;
  studentId: string;
  criteriaCheck: CriteriaEvaluation;
  registered: boolean;
  round: string;
  status: RegistrationStatus;
  note: string;
  overrideByCoordinator?: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InterviewRoundType =
  | 'Aptitude Test'
  | 'Coding Round'
  | 'Technical Interview'
  | 'Group Discussion'
  | 'HR Interview'
  | 'Final Round';

export type InterviewOutcome =
  | 'Scheduled'
  | 'Completed'
  | 'Pass'
  | 'Hold'
  | 'No Show'
  | 'Reject'
  | 'Cancelled';

export interface InterviewRound {
  id: string;
  refId: string;
  driveId: string;
  roundType: InterviewRoundType;
  candidateId: string; // StudentProfile.id
  panelLabel: string;
  slotStart: string; // ISO datetime local YYYY-MM-DDTHH:mm
  slotEnd: string; // ISO datetime local YYYY-MM-DDTHH:mm
  scoreNote: number | null; // 0..100 nonnegative
  outcome: InterviewOutcome;
  locationNote: string;
  remarks: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AttendanceStatus = 'Scheduled' | 'Present' | 'Absent' | 'Excused';
export type CompletionStatus = 'Not Started' | 'In Progress' | 'Completed';

export interface TrainingAssessment {
  id: string;
  refId: string;
  course: string;
  studentId: string;
  sessionDate: string; // YYYY-MM-DD
  attendance: AttendanceStatus;
  score: number | null; // 0..100 nonnegative
  skill: string;
  completion: CompletionStatus;
  trainerName: string;
  remarks: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type OfferStatus = 'Extended' | 'Accepted' | 'Declined' | 'Revoked' | 'On Hold';

export interface OfferRecord {
  id: string;
  refId: string;
  studentId: string;
  driveId: string;
  role: string;
  packageLabel: string;
  packageLpa: number;
  offerStatus: OfferStatus;
  acceptanceDate: string; // YYYY-MM-DD or ''
  duplicateFlag: boolean;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  actorRole: RoleId;
  actorName: string;
  module: ModuleKey;
  action: string;
  entityRefId: string;
  summary: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  module: ModuleKey;
  linkTo: string;
  severity: 'info' | 'warning' | 'success';
  read: boolean;
  createdAt: string;
}

export interface ReferencePrefixes {
  student: string;
  drive: string;
  registration: string;
  interview: string;
  training: string;
  offer: string;
}

export interface InstituteSettings {
  instituteName: string;
  campusLocation: string;
  placementOfficerName: string;
  contactEmail: string;
  contactPhone: string;
  website: string;
  academicYear: string;
  branches: string[];
  programmes: string[];
  years: string[];
  operatingHours: string;
  holidays: string[]; // YYYY-MM-DD
  refPrefixes: ReferencePrefixes;
  policies: {
    allowDuplicateActiveOffers: boolean;
    defaultMinCgpa: number;
    maxOffersPerStudent: number;
    requireRuleOverrideNote: boolean;
    interviewSlotMinutes: number;
  };
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY';
  currencySymbol: string;
  theme: 'light' | 'dark';
  language: 'en-IN';
  notificationsEnabled: boolean;
}

export interface CampusHireStateData {
  schemaVersion: number;
  students: StudentProfile[];
  drives: CompanyDrive[];
  registrations: Registration[];
  interviews: InterviewRound[];
  training: TrainingAssessment[];
  offers: OfferRecord[];
  activity: ActivityEntry[];
  notifications: NotificationItem[];
  settings: InstituteSettings;
  activeRole: RoleId;
}

export const ROLE_DEFINITIONS: Record<RoleId, RoleDefinition> = {
  placement_officer: {
    id: 'placement_officer',
    label: 'Placement Officer',
    description: 'Full placement administration (default demo admin).',
    defaultUserName: 'Dr. Kavitha Subramanian',
    defaultDepartment: 'Training & Placement Cell',
    permissions: {
      dashboard: ['view', 'export'],
      students: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      drives: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      registrations: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      interviews: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      training: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      offers: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      reports: ['view', 'export'],
      settings: ['view', 'edit', 'approve', 'export'],
    },
  },
  dept_coordinator: {
    id: 'dept_coordinator',
    label: 'Department Coordinator',
    description: 'Coordinates department students, rule reviews, and drive shortlists.',
    defaultUserName: 'Prof. Aravindhan Natarajan',
    defaultDepartment: 'Computer Science & Engg.',
    permissions: {
      dashboard: ['view'],
      students: ['view', 'create', 'edit', 'export'],
      drives: ['view', 'edit'],
      registrations: ['view', 'create', 'edit', 'approve', 'export'],
      interviews: ['view', 'create', 'edit', 'export'],
      training: ['view', 'export'],
      offers: ['view', 'export'],
      reports: ['view', 'export'],
      settings: ['view'],
    },
  },
  recruiter_demo: {
    id: 'recruiter_demo',
    label: 'Recruiter Demo',
    description: 'Views assigned drives, shortlisted candidates, and interview outcomes.',
    defaultUserName: 'Meenakshi Sundaram (Recruiter Demo)',
    defaultDepartment: 'External Partner (Simulated)',
    permissions: {
      dashboard: ['view'],
      students: ['view'],
      drives: ['view'],
      registrations: ['view', 'approve'],
      interviews: ['view', 'create', 'edit'],
      training: [],
      offers: ['view', 'create', 'export'],
      reports: ['view'],
      settings: [],
    },
  },
  student_demo: {
    id: 'student_demo',
    label: 'Student Demo',
    description: 'Read-only view of drives, eligibility, training, and own offers.',
    defaultUserName: 'Karthik Rajendran (Demo)',
    defaultDepartment: 'B.E. CSE — Final Year',
    permissions: {
      dashboard: ['view'],
      students: ['view'],
      drives: ['view'],
      registrations: ['view', 'create'],
      interviews: ['view'],
      training: ['view'],
      offers: ['view'],
      reports: [],
      settings: [],
    },
  },
  trainer: {
    id: 'trainer',
    label: 'Trainer',
    description: 'Manages training schedules, attendance, and recorded assessments.',
    defaultUserName: 'Senthil Kumar M',
    defaultDepartment: 'Placement Readiness & Soft Skills',
    permissions: {
      dashboard: ['view'],
      students: ['view'],
      drives: ['view'],
      registrations: ['view'],
      interviews: ['view'],
      training: ['view', 'create', 'edit', 'archive', 'export'],
      offers: ['view'],
      reports: ['view', 'export'],
      settings: [],
    },
  },
};

export const ROUND_TYPES: InterviewRoundType[] = [
  'Aptitude Test',
  'Coding Round',
  'Technical Interview',
  'Group Discussion',
  'HR Interview',
  'Final Round',
];

export const ROLE_OPTIONS = [
  'Software Engineer Trainee',
  'Associate Full-Stack Developer',
  'Data Analyst Trainee',
  'Embedded Systems Engineer',
  'QA Automation Engineer',
  'Cloud Support Associate',
  'Graduate Engineer Trainee (GET)',
  'UI/UX Designer Trainee',
  'Cybersecurity Analyst',
  'Business Analyst',
];

export const SCHEMA_VERSION = 1;
