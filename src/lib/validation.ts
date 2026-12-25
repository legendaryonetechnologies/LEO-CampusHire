import { z } from 'zod';

export const studentFormSchema = z.object({
  studentAlias: z.string().trim().min(2, 'Student alias is required (min 2 characters)'),
  rollNumber: z
    .string()
    .trim()
    .min(3, 'Roll number is required')
    .max(24, 'Roll number is too long'),
  programme: z.string().trim().min(2, 'Programme is required'),
  branch: z.string().trim().min(2, 'Branch is required'),
  year: z.string().trim().min(1, 'Year is required'),
  cgpa: z
    .number({ invalid_type_error: 'CGPA must be a number' })
    .min(0, 'CGPA cannot be negative')
    .max(10, 'CGPA cannot exceed 10.0'),
  skillTags: z.array(z.string().trim().min(1)).default([]),
  resumeNote: z.string().trim().max(500).default(''),
  emailDemo: z.string().trim().email('Enter a valid demo email').or(z.literal('')).default(''),
  phoneDemo: z.string().trim().max(20).default(''),
  status: z.enum(['Active', 'Placed', 'Higher Studies', 'Opted Out', 'Archived']),
});

export const driveFormSchema = z
  .object({
    company: z.string().trim().min(2, 'Company name is required'),
    roles: z.array(z.string().trim().min(1)).min(1, 'Select or add at least one role'),
    openings: z.number().int().min(1, 'At least 1 opening required').max(5000),
    applicationCutoff: z.string().min(10, 'Application cutoff date is required'),
    driveStartDate: z.string().min(10, 'Drive start date is required'),
    driveEndDate: z.string().min(10, 'Drive end date is required'),
    location: z.string().trim().min(2, 'Location is required'),
    coordinator: z.string().trim().min(2, 'Coordinator is required'),
    packageLabel: z.string().trim().min(1, 'Package label is required'),
    industry: z.string().trim().default('IT & Software'),
    description: z.string().trim().max(800).default(''),
    status: z.enum(['Draft', 'Open', 'Shortlisting', 'Interviewing', 'Completed', 'Cancelled', 'Archived']),
    criteria: z.object({
      minCgpa: z.number().min(0).max(10),
      allowedBranches: z.array(z.string()),
      allowedProgrammes: z.array(z.string()),
      allowedYears: z.array(z.string()),
      requiredSkills: z.array(z.string()),
      maxActiveOffers: z.number().int().min(1).max(5),
    }),
  })
  .refine((data) => data.driveEndDate >= data.driveStartDate, {
    message: 'Drive end date cannot be earlier than start date',
    path: ['driveEndDate'],
  });

export const registrationFormSchema = z.object({
  driveId: z.string().min(1, 'Select a company drive'),
  studentId: z.string().min(1, 'Select a student'),
  registered: z.boolean(),
  round: z.string().trim().min(1, 'Round stage is required'),
  status: z.enum([
    'Eligible',
    'Not Eligible',
    'Registered',
    'Shortlisted',
    'Under Review',
    'Waitlisted',
    'Withdrawn',
    'Selected',
    'Not Selected',
  ]),
  note: z.string().trim().max(600).default(''),
  overrideByCoordinator: z.boolean().optional(),
});

export const interviewFormSchema = z
  .object({
    driveId: z.string().min(1, 'Select a drive'),
    roundType: z.enum([
      'Aptitude Test',
      'Coding Round',
      'Technical Interview',
      'Group Discussion',
      'HR Interview',
      'Final Round',
    ]),
    candidateId: z.string().min(1, 'Select a candidate'),
    panelLabel: z.string().trim().min(2, 'Panel label is required'),
    slotStart: z.string().min(10, 'Start time is required'),
    slotEnd: z.string().min(10, 'End time is required'),
    scoreNote: z.number().min(0, 'Score cannot be negative').max(100, 'Score cannot exceed 100').nullable(),
    outcome: z.enum(['Scheduled', 'Completed', 'Pass', 'Hold', 'No Show', 'Reject', 'Cancelled']),
    locationNote: z.string().trim().max(120).default(''),
    remarks: z.string().trim().max(500).default(''),
  })
  .refine((d) => new Date(d.slotEnd).getTime() > new Date(d.slotStart).getTime(), {
    message: 'End time must be after start time',
    path: ['slotEnd'],
  });

export const trainingFormSchema = z.object({
  course: z.string().trim().min(2, 'Course name is required'),
  studentId: z.string().min(1, 'Select a student'),
  sessionDate: z.string().min(10, 'Session date is required'),
  attendance: z.enum(['Scheduled', 'Present', 'Absent', 'Excused']),
  score: z.number().min(0, 'Score cannot be negative').max(100, 'Score cannot exceed 100').nullable(),
  skill: z.string().trim().min(1, 'Skill area is required'),
  completion: z.enum(['Not Started', 'In Progress', 'Completed']),
  trainerName: z.string().trim().min(2, 'Trainer name is required'),
  remarks: z.string().trim().max(500).default(''),
});

export const offerFormSchema = z.object({
  studentId: z.string().min(1, 'Select a student'),
  driveId: z.string().min(1, 'Select a drive'),
  role: z.string().trim().min(2, 'Role is required'),
  packageLabel: z.string().trim().min(1, 'Package label is required'),
  packageLpa: z.number().min(0, 'Package must be nonnegative').max(200),
  offerStatus: z.enum(['Extended', 'Accepted', 'Declined', 'Revoked', 'On Hold']),
  acceptanceDate: z.string().default(''),
  notes: z.string().trim().max(500).default(''),
});

export const backupPayloadSchema = z.object({
  schemaVersion: z.number().int().min(1),
  students: z.array(z.object({ id: z.string(), refId: z.string(), studentAlias: z.string() }).passthrough()),
  drives: z.array(z.object({ id: z.string(), refId: z.string(), company: z.string() }).passthrough()),
  registrations: z.array(z.object({ id: z.string(), refId: z.string(), driveId: z.string(), studentId: z.string() }).passthrough()),
  interviews: z.array(z.object({ id: z.string(), refId: z.string(), driveId: z.string(), candidateId: z.string() }).passthrough()),
  training: z.array(z.object({ id: z.string(), refId: z.string(), studentId: z.string() }).passthrough()),
  offers: z.array(z.object({ id: z.string(), refId: z.string(), studentId: z.string(), driveId: z.string() }).passthrough()),
  activity: z.array(z.any()).default([]),
  notifications: z.array(z.any()).default([]),
  settings: z.object({ instituteName: z.string() }).passthrough(),
  activeRole: z.string().optional(),
});
