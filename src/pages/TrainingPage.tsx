import React, { useMemo, useState } from 'react';
import { Plus, Search, Edit2, Archive, RotateCcw, Download } from 'lucide-react';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { exportToCsv } from '@/lib/exports';
import { formatDate, hasPermission } from '@/lib/utils';
import { trainingFormSchema } from '@/lib/validation';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import {
  Badge,
  Button,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
  statusTone,
} from '@/components/ui/primitives';
import { GraduationCap, CheckCircle2, ClipboardCheck } from 'lucide-react';
import type { AttendanceStatus, CompletionStatus, TrainingAssessment } from '@/types/models';

export function TrainingPage() {
  const {
    training,
    students,
    settings,
    activeRole,
    addTraining,
    updateTraining,
    archiveTraining,
  } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [search, setSearch] = useState('');
  const [completionFilter, setCompletionFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TrainingAssessment | null>(null);
  const [form, setForm] = useState({
    course: 'DSA & Problem Solving Bootcamp',
    studentId: students.find((s) => !s.archived)?.id ?? '',
    sessionDate: '2026-12-25',
    attendance: 'Present' as AttendanceStatus,
    score: '80',
    skill: 'DSA',
    completion: 'In Progress' as CompletionStatus,
    trainerName: 'Senthil Kumar M',
    remarks: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s.studentAlias])), [students]);
  const canCreate = hasPermission(activeRole, 'training', 'create');
  const canEdit = hasPermission(activeRole, 'training', 'edit');
  const canArchive = hasPermission(activeRole, 'training', 'archive');
  const canExport = hasPermission(activeRole, 'training', 'export');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return training.filter((t) => {
      if (!showArchived && t.archived) return false;
      if (showArchived && !t.archived) return false;
      if (completionFilter !== 'ALL' && t.completion !== completionFilter) return false;
      if (q) {
        return (
          t.refId.toLowerCase().includes(q) ||
          t.course.toLowerCase().includes(q) ||
          t.skill.toLowerCase().includes(q) ||
          (studentMap[t.studentId] ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [training, search, completionFilter, showArchived, studentMap]);

  const stats = useMemo(() => {
    const active = training.filter((t) => !t.archived);
    const completed = active.filter((t) => t.completion === 'Completed').length;
    const scored = active.filter((t) => t.score !== null).map((t) => t.score as number);
    const avgScore = scored.length > 0 ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : 0;
    const present = active.filter((t) => t.attendance === 'Present').length;
    return { total: active.length, completed, avgScore, present };
  }, [training]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      course: 'DSA & Problem Solving Bootcamp',
      studentId: students.find((s) => !s.archived)?.id ?? '',
      sessionDate: '2026-12-25',
      attendance: 'Present',
      score: '',
      skill: 'DSA',
      completion: 'In Progress',
      trainerName: 'Senthil Kumar M',
      remarks: '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (t: TrainingAssessment) => {
    setEditing(t);
    setForm({
      course: t.course,
      studentId: t.studentId,
      sessionDate: t.sessionDate,
      attendance: t.attendance,
      score: t.score !== null ? String(t.score) : '',
      skill: t.skill,
      completion: t.completion,
      trainerName: t.trainerName,
      remarks: t.remarks,
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = trainingFormSchema.safeParse({
      ...form,
      score: form.score.trim() === '' ? null : Number(form.score),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      parsed.error.issues.forEach((iss) => {
        const key = String(iss.path[0] ?? '');
        if (key && !next[key]) next[key] = iss.message;
      });
      setErrors(next);
      return;
    }

    const res = editing ? updateTraining(editing.id, parsed.data) : addTraining(parsed.data);
    if (res.ok) {
      pushToast({ variant: 'success', title: editing ? 'Training record updated' : 'Training record added' });
      setFormOpen(false);
    }
  };

  const columns: DataColumn<TrainingAssessment>[] = [
    { key: 'refId', label: 'Ref ID', sortable: true, render: (r) => <span className="font-mono text-[11px] font-semibold text-royal-700 dark:text-blue-400">{r.refId}</span> },
    { key: 'course', label: 'Course', sortable: true, render: (r) => <span className="font-semibold text-slate-900 dark:text-white">{r.course}</span> },
    { key: 'studentId', label: 'Student', sortable: true, sortValue: (r) => studentMap[r.studentId] ?? '', render: (r) => studentMap[r.studentId] ?? '—' },
    { key: 'sessionDate', label: 'Session Date', sortable: true, render: (r) => formatDate(r.sessionDate, settings.dateFormat) },
    { key: 'attendance', label: 'Attendance', sortable: true, render: (r) => <Badge tone={statusTone(r.attendance)}>{r.attendance}</Badge> },
    { key: 'score', label: 'Score', sortable: true, sortValue: (r) => r.score ?? -1, render: (r) => (r.score !== null ? <span className="font-semibold">{r.score}/100</span> : '—') },
    { key: 'skill', label: 'Skill', sortable: true, render: (r) => <Badge tone="teal">{r.skill}</Badge> },
    { key: 'completion', label: 'Completion', sortable: true, render: (r) => <Badge tone={statusTone(r.completion)}>{r.completion}</Badge> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          {canEdit && !r.archived && (
            <Button variant="ghost" size="xs" onClick={() => openEdit(r)}><Edit2 className="h-3.5 w-3.5" /></Button>
          )}
          {canArchive && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                archiveTraining(r.id, !r.archived);
                pushToast({ variant: 'success', title: r.archived ? 'Restored' : 'Archived' });
              }}
            >
              {r.archived ? <RotateCcw className="h-3.5 w-3.5 text-teal-600" /> : <Archive className="h-3.5 w-3.5 text-slate-500" />}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const handleExport = () => {
    exportToCsv(
      'leo-campushire-training.csv',
      ['Ref ID', 'Course', 'Student', 'Date', 'Attendance', 'Score', 'Skill', 'Completion', 'Trainer', 'Remarks'],
      filtered.map((t) => [t.refId, t.course, studentMap[t.studentId] ?? '', t.sessionDate, t.attendance, t.score ?? '', t.skill, t.completion, t.trainerName, t.remarks])
    );
    pushToast({ variant: 'success', title: `Exported ${filtered.length} training record(s)` });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Training & Assessments"
        description="Track training sessions, attendance, and recorded assessment scores only (no simulated certifications)."
        actions={
          <>
            {canExport && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add Record
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Sessions Logged" value={stats.total} sublabel={`${stats.present} marked Present`} icon={GraduationCap} accent="royal" />
        <StatCard label="Completed Modules" value={stats.completed} sublabel={`${stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}% completion rate`} icon={CheckCircle2} accent="emerald" />
        <StatCard label="Average Recorded Score" value={`${stats.avgScore}/100`} sublabel="Across graded assessments" icon={ClipboardCheck} accent="teal" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search course, student, skill..." className="h-8 pl-8 text-xs" />
        </div>
        <Select className="h-8 w-40 text-xs" value={completionFilter} onChange={(e) => setCompletionFilter(e.target.value)}>
          <option value="ALL">All Completion</option>
          <option value="Not Started">Not Started</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </Select>
        <Button variant={showArchived ? 'teal' : 'outline'} size="xs" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Viewing Archived' : 'Show Archived'}
        </Button>
      </div>

      <DataTable data={filtered} columns={columns} />

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Training — ${editing.refId}` : 'Add Training & Assessment Record'}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>{editing ? 'Save Changes' : 'Create Record'}</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Course Name" required error={errors.course} className="sm:col-span-2">
            <Input value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} />
          </FormField>
          <FormField label="Student" required>
            <Select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              {students.filter((s) => !s.archived).map((s) => (
                <option key={s.id} value={s.id}>{s.studentAlias} ({s.rollNumber})</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Session Date" required error={errors.sessionDate}>
            <Input type="date" value={form.sessionDate} onChange={(e) => setForm({ ...form, sessionDate: e.target.value })} />
          </FormField>
          <FormField label="Attendance" required>
            <Select value={form.attendance} onChange={(e) => setForm({ ...form, attendance: e.target.value as AttendanceStatus })}>
              <option value="Scheduled">Scheduled</option>
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
              <option value="Excused">Excused</option>
            </Select>
          </FormField>
          <FormField label="Score (0–100)" error={errors.score}>
            <Input type="number" min="0" max="100" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} placeholder="Optional" />
          </FormField>
          <FormField label="Skill Area" required error={errors.skill}>
            <Input value={form.skill} onChange={(e) => setForm({ ...form, skill: e.target.value })} />
          </FormField>
          <FormField label="Completion" required>
            <Select value={form.completion} onChange={(e) => setForm({ ...form, completion: e.target.value as CompletionStatus })}>
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </Select>
          </FormField>
          <FormField label="Trainer Name" required error={errors.trainerName} className="sm:col-span-2">
            <Input value={form.trainerName} onChange={(e) => setForm({ ...form, trainerName: e.target.value })} />
          </FormField>
          <FormField label="Remarks" className="sm:col-span-2">
            <Textarea rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
