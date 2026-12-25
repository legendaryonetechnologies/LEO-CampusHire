import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  AlertTriangle,
  Edit2,
  Archive,
  RotateCcw,
  CalendarClock,
  List,
  Download,
} from 'lucide-react';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { detectInterviewConflicts } from '@/lib/calculations';
import { exportToCsv } from '@/lib/exports';
import { formatDate, formatTimeRange, hasPermission } from '@/lib/utils';
import { interviewFormSchema } from '@/lib/validation';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  statusTone,
} from '@/components/ui/primitives';
import { ROUND_TYPES, type InterviewOutcome, type InterviewRound, type InterviewRoundType } from '@/types/models';

export function InterviewsPage() {
  const [searchParams] = useSearchParams();
  const {
    interviews,
    students,
    drives,
    settings,
    activeRole,
    addInterview,
    updateInterview,
    archiveInterview,
  } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [viewMode, setViewMode] = useState<'list' | 'schedule'>('list');
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InterviewRound | null>(null);
  const [allowOverride, setAllowOverride] = useState(false);

  const [form, setForm] = useState({
    driveId: drives.find((d) => !d.archived)?.id ?? '',
    roundType: 'Technical Interview' as InterviewRoundType,
    candidateId: students.find((s) => !s.archived)?.id ?? '',
    panelLabel: 'Panel A — Cloud & UI',
    slotStart: '2026-12-26T10:00',
    slotEnd: '2026-12-26T10:45',
    scoreNote: '',
    outcome: 'Scheduled' as InterviewOutcome,
    locationNote: 'Seminar Hall 1',
    remarks: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s.studentAlias])), [students]);
  const driveMap = useMemo(() => Object.fromEntries(drives.map((d) => [d.id, d.company])), [drives]);

  const canCreate = hasPermission(activeRole, 'interviews', 'create');
  const canEdit = hasPermission(activeRole, 'interviews', 'edit');
  const canArchive = hasPermission(activeRole, 'interviews', 'archive');
  const canExport = hasPermission(activeRole, 'interviews', 'export');

  const liveConflicts = useMemo(() => {
    if (!formOpen) return [];
    return detectInterviewConflicts(
      {
        id: editing?.id ?? '__new__',
        driveId: form.driveId,
        panelLabel: form.panelLabel,
        candidateId: form.candidateId,
        slotStart: form.slotStart,
        slotEnd: form.slotEnd,
        outcome: form.outcome,
      },
      interviews,
      studentMap
    );
  }, [formOpen, form, editing, interviews, studentMap]);

  const openCreate = () => {
    setEditing(null);
    setAllowOverride(false);
    setForm({
      driveId: drives.find((d) => !d.archived)?.id ?? '',
      roundType: 'Technical Interview',
      candidateId: students.find((s) => !s.archived)?.id ?? '',
      panelLabel: 'Panel A — Cloud & UI',
      slotStart: '2026-12-26T10:00',
      slotEnd: '2026-12-26T10:45',
      scoreNote: '',
      outcome: 'Scheduled',
      locationNote: 'Seminar Hall 1',
      remarks: '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (slot: InterviewRound) => {
    setEditing(slot);
    setAllowOverride(false);
    setForm({
      driveId: slot.driveId,
      roundType: slot.roundType,
      candidateId: slot.candidateId,
      panelLabel: slot.panelLabel,
      slotStart: slot.slotStart,
      slotEnd: slot.slotEnd,
      scoreNote: slot.scoreNote !== null ? String(slot.scoreNote) : '',
      outcome: slot.outcome,
      locationNote: slot.locationNote,
      remarks: slot.remarks,
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = interviewFormSchema.safeParse({
      ...form,
      scoreNote: form.scoreNote.trim() === '' ? null : Number(form.scoreNote),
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

    const res = editing
      ? updateInterview(editing.id, parsed.data, allowOverride)
      : addInterview(parsed.data, allowOverride);

    if (!res.ok) {
      pushToast({ variant: 'error', title: 'Schedule conflict', description: res.error });
      return;
    }
    pushToast({
      variant: 'success',
      title: editing ? 'Interview updated' : 'Interview scheduled',
      description: `${res.data?.refId} — ${res.data?.outcome}`,
    });
    setFormOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews
      .filter((i) => {
        if (!showArchived && i.archived) return false;
        if (showArchived && !i.archived) return false;
        if (outcomeFilter !== 'ALL' && i.outcome !== outcomeFilter) return false;
        if (q) {
          return (
            i.refId.toLowerCase().includes(q) ||
            i.panelLabel.toLowerCase().includes(q) ||
            (studentMap[i.candidateId] ?? '').toLowerCase().includes(q) ||
            (driveMap[i.driveId] ?? '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.slotStart.localeCompare(b.slotStart));
  }, [interviews, search, outcomeFilter, showArchived, studentMap, driveMap]);

  const scheduleByDate = useMemo(() => {
    const map = new Map<string, InterviewRound[]>();
    for (const s of filtered) {
      const day = s.slotStart.slice(0, 10);
      const list = map.get(day) ?? [];
      list.push(s);
      map.set(day, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const columns: DataColumn<InterviewRound>[] = [
    { key: 'refId', label: 'Ref ID', sortable: true, render: (r) => <span className="font-mono text-[11px] font-semibold text-royal-700 dark:text-blue-400">{r.refId}</span> },
    { key: 'driveId', label: 'Drive', sortable: true, sortValue: (r) => driveMap[r.driveId] ?? '', render: (r) => driveMap[r.driveId] ?? '—' },
    { key: 'roundType', label: 'Round', sortable: true, render: (r) => <Badge tone="indigo">{r.roundType}</Badge> },
    { key: 'candidateId', label: 'Candidate', sortable: true, sortValue: (r) => studentMap[r.candidateId] ?? '', render: (r) => <span className="font-semibold text-slate-900 dark:text-white">{studentMap[r.candidateId] ?? '—'}</span> },
    { key: 'panelLabel', label: 'Panel', sortable: true, render: (r) => r.panelLabel },
    {
      key: 'slotStart',
      label: 'Time Slot',
      sortable: true,
      render: (r) => (
        <div className="text-[11px]">
          <div className="font-medium">{formatDate(r.slotStart, settings.dateFormat)}</div>
          <div className="text-slate-500">{formatTimeRange(r.slotStart, r.slotEnd)}</div>
        </div>
      ),
    },
    { key: 'scoreNote', label: 'Score', sortable: true, sortValue: (r) => r.scoreNote ?? -1, render: (r) => (r.scoreNote !== null ? <span className="font-semibold">{r.scoreNote}/100</span> : '—') },
    { key: 'outcome', label: 'Outcome', sortable: true, render: (r) => <Badge tone={statusTone(r.outcome)}>{r.outcome}</Badge> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          {canEdit && !r.archived && (
            <Button variant="ghost" size="xs" title="Edit / record outcome" onClick={() => openEdit(r)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {canArchive && (
            <Button
              variant="ghost"
              size="xs"
              title={r.archived ? 'Restore' : 'Archive'}
              onClick={() => {
                archiveInterview(r.id, !r.archived);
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
      'leo-campushire-interviews.csv',
      ['Ref ID', 'Drive', 'Round Type', 'Candidate', 'Panel', 'Start', 'End', 'Score', 'Outcome', 'Remarks'],
      filtered.map((r) => [
        r.refId,
        driveMap[r.driveId] ?? '',
        r.roundType,
        studentMap[r.candidateId] ?? '',
        r.panelLabel,
        r.slotStart,
        r.slotEnd,
        r.scoreNote ?? '',
        r.outcome,
        r.remarks,
      ])
    );
    pushToast({ variant: 'success', title: `Exported ${filtered.length} interview slot(s)` });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Interview Rounds"
        description="Schedule interview slots with automated panel and candidate overlap conflict checks."
        badge={<Badge tone="teal">{filtered.length} slots</Badge>}
        actions={
          <>
            <div className="flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === 'list' ? 'bg-royal-600 text-white' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'}`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('schedule')}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === 'schedule' ? 'bg-royal-600 text-white' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'}`}
              >
                <CalendarClock className="h-3.5 w-3.5" /> Agenda
              </button>
            </div>
            {canExport && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Schedule Slot
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search candidate, panel, drive, ref ID..." className="h-8 pl-8 text-xs" />
        </div>
        <Select className="h-8 w-40 text-xs" value={outcomeFilter} onChange={(e) => setOutcomeFilter(e.target.value)}>
          <option value="ALL">All Outcomes</option>
          {['Scheduled', 'Completed', 'Pass', 'Hold', 'No Show', 'Reject', 'Cancelled'].map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </Select>
        <Button variant={showArchived ? 'teal' : 'outline'} size="xs" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Viewing Archived' : 'Show Archived'}
        </Button>
      </div>

      {viewMode === 'list' ? (
        <DataTable data={filtered} columns={columns} />
      ) : (
        <div className="space-y-4">
          {scheduleByDate.map(([day, slots]) => (
            <div key={day} className="space-y-2">
              <h3 className="font-display text-sm font-bold text-royal-900 dark:text-white">
                {formatDate(day, 'DD MMM YYYY')} ({slots.length} slot{slots.length === 1 ? '' : 's'})
              </h3>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {slots.map((s) => (
                  <Card key={s.id} className="p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] text-royal-600">{s.refId}</span>
                        <div className="font-semibold text-slate-900 dark:text-white">{studentMap[s.candidateId]}</div>
                        <div className="text-[11px] text-slate-500">{driveMap[s.driveId]}</div>
                      </div>
                      <Badge tone={statusTone(s.outcome)}>{s.outcome}</Badge>
                    </div>
                    <div className="mt-2 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      <div>Round: <strong>{s.roundType}</strong></div>
                      <div>Panel: {s.panelLabel}</div>
                      <div>Time: {formatTimeRange(s.slotStart, s.slotEnd)}</div>
                      {s.scoreNote !== null && <div>Score: <strong>{s.scoreNote}/100</strong></div>}
                    </div>
                    {canEdit && !s.archived && (
                      <div className="mt-2 flex justify-end border-t border-slate-100 pt-2 dark:border-slate-800">
                        <Button variant="outline" size="xs" onClick={() => openEdit(s)}>Update Outcome</Button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Interview — ${editing.refId}` : 'Schedule Interview Slot'}
        subtitle="Real-time overlap detection checks both panel and candidate schedules."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>
              {editing ? 'Save Update' : 'Schedule Interview'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {liveConflicts.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                {liveConflicts.length} Schedule Conflict(s) Detected
              </div>
              <ul className="mt-1 list-disc pl-5 text-[11px]">
                {liveConflicts.map((c, idx) => <li key={idx}>{c.message}</li>)}
              </ul>
              <label className="mt-2 flex items-center gap-2 font-medium">
                <input type="checkbox" checked={allowOverride} onChange={(e) => setAllowOverride(e.target.checked)} />
                Allow override (e.g., batch written test in shared auditorium)
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Drive" required>
              <Select value={form.driveId} onChange={(e) => setForm({ ...form, driveId: e.target.value })}>
                {drives.filter((d) => !d.archived).map((d) => (
                  <option key={d.id} value={d.id}>{d.company}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Candidate" required>
              <Select value={form.candidateId} onChange={(e) => setForm({ ...form, candidateId: e.target.value })}>
                {students.filter((s) => !s.archived).map((s) => (
                  <option key={s.id} value={s.id}>{s.studentAlias} ({s.rollNumber})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Round Type" required>
              <Select value={form.roundType} onChange={(e) => setForm({ ...form, roundType: e.target.value as InterviewRoundType })}>
                {ROUND_TYPES.map((rt) => <option key={rt} value={rt}>{rt}</option>)}
              </Select>
            </FormField>
            <FormField label="Panel Label" required error={errors.panelLabel}>
              <Input value={form.panelLabel} onChange={(e) => setForm({ ...form, panelLabel: e.target.value })} />
            </FormField>
            <FormField label="Start Time" required error={errors.slotStart}>
              <Input type="datetime-local" value={form.slotStart} onChange={(e) => setForm({ ...form, slotStart: e.target.value })} />
            </FormField>
            <FormField label="End Time" required error={errors.slotEnd}>
              <Input type="datetime-local" value={form.slotEnd} onChange={(e) => setForm({ ...form, slotEnd: e.target.value })} />
            </FormField>
            <FormField label="Score Note (0–100)" error={errors.scoreNote}>
              <Input type="number" min="0" max="100" value={form.scoreNote} onChange={(e) => setForm({ ...form, scoreNote: e.target.value })} placeholder="Leave blank if pending" />
            </FormField>
            <FormField label="Outcome" required>
              <Select value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value as InterviewOutcome })}>
                {['Scheduled', 'Completed', 'Pass', 'Hold', 'No Show', 'Reject', 'Cancelled'].map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Room / Location Note" className="sm:col-span-2">
              <Input value={form.locationNote} onChange={(e) => setForm({ ...form, locationNote: e.target.value })} />
            </FormField>
            <FormField label="Remarks" className="sm:col-span-2">
              <Textarea rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}
