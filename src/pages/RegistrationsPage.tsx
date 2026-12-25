import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Eye,
  Archive,
  RotateCcw,
  Columns3,
  List,
  Download,
} from 'lucide-react';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { evaluateEligibility } from '@/lib/calculations';
import { exportToCsv } from '@/lib/exports';
import { formatDate, hasPermission } from '@/lib/utils';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import {
  Badge,
  Button,
  Card,
  Drawer,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  statusTone,
} from '@/components/ui/primitives';
import type { Registration, RegistrationStatus } from '@/types/models';

const KANBAN_STATUSES: RegistrationStatus[] = [
  'Registered',
  'Under Review',
  'Shortlisted',
  'Waitlisted',
  'Selected',
];

export function RegistrationsPage() {
  const [searchParams] = useSearchParams();
  const {
    registrations,
    students,
    drives,
    offers,
    settings,
    activeRole,
    addRegistration,
    updateRegistration,
    reEvaluateRegistration,
    archiveRegistration,
  } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [driveFilter, setDriveFilter] = useState(searchParams.get('drive') ?? 'ALL');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailReg, setDetailReg] = useState<Registration | null>(null);

  const [form, setForm] = useState({
    driveId: drives.find((d) => !d.archived)?.id ?? '',
    studentId: students.find((s) => !s.archived)?.id ?? '',
    registered: true,
    round: 'Registration',
    status: 'Registered' as RegistrationStatus,
    note: '',
    overrideByCoordinator: false,
  });

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const driveMap = useMemo(() => Object.fromEntries(drives.map((d) => [d.id, d])), [drives]);

  const canCreate = hasPermission(activeRole, 'registrations', 'create');
  const canApprove = hasPermission(activeRole, 'registrations', 'approve');
  const canArchive = hasPermission(activeRole, 'registrations', 'archive');
  const canExport = hasPermission(activeRole, 'registrations', 'export');

  const liveEval = useMemo(() => {
    const stu = studentMap[form.studentId];
    const drv = driveMap[form.driveId];
    if (!stu || !drv) return null;
    return evaluateEligibility(stu, drv, offers);
  }, [form.studentId, form.driveId, studentMap, driveMap, offers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter((r) => {
      if (!showArchived && r.archived) return false;
      if (showArchived && !r.archived) return false;
      if (driveFilter !== 'ALL' && r.driveId !== driveFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (q) {
        const stu = studentMap[r.studentId];
        const drv = driveMap[r.driveId];
        return (
          r.refId.toLowerCase().includes(q) ||
          (stu?.studentAlias ?? '').toLowerCase().includes(q) ||
          (stu?.rollNumber ?? '').toLowerCase().includes(q) ||
          (drv?.company ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [registrations, search, driveFilter, statusFilter, showArchived, studentMap, driveMap]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.overrideByCoordinator && settings.policies.requireRuleOverrideNote && form.note.trim().length < 5) {
      pushToast({ variant: 'error', title: 'Override note required', description: 'Explain the coordinator review reason (min 5 characters).' });
      return;
    }
    const res = addRegistration(form);
    if (!res.ok) {
      pushToast({ variant: 'error', title: 'Registration blocked', description: res.error });
      return;
    }
    pushToast({ variant: 'success', title: 'Registration saved', description: `${res.data?.refId}` });
    setCreateOpen(false);
  };

  const handleStageUpdate = (reg: Registration, nextStatus: RegistrationStatus, nextRound?: string) => {
    const res = updateRegistration(reg.id, {
      status: nextStatus,
      round: nextRound ?? reg.round,
    });
    if (res.ok) {
      pushToast({ variant: 'success', title: `Updated ${reg.refId}`, description: `Status → ${nextStatus}` });
      if (detailReg?.id === reg.id && res.data) setDetailReg(res.data);
    }
  };

  const columns: DataColumn<Registration>[] = [
    { key: 'refId', label: 'Ref ID', sortable: true, render: (r) => <span className="font-mono text-[11px] font-semibold text-royal-700 dark:text-blue-400">{r.refId}</span> },
    {
      key: 'driveId',
      label: 'Drive',
      sortable: true,
      sortValue: (r) => driveMap[r.driveId]?.company ?? '',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{driveMap[r.driveId]?.company ?? 'Unknown'}</div>
          <div className="text-[10px] text-slate-500">{driveMap[r.driveId]?.refId}</div>
        </div>
      ),
    },
    {
      key: 'studentId',
      label: 'Student',
      sortable: true,
      sortValue: (r) => studentMap[r.studentId]?.studentAlias ?? '',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{studentMap[r.studentId]?.studentAlias ?? 'Unknown'}</div>
          <div className="text-[10px] text-slate-500">{studentMap[r.studentId]?.rollNumber} · CGPA {studentMap[r.studentId]?.cgpa.toFixed(2)}</div>
        </div>
      ),
    },
    {
      key: 'criteriaCheck',
      label: 'Rule Check',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.criteriaCheck.eligible ? (
            <Badge tone="green"><CheckCircle2 className="h-3 w-3" /> Passed</Badge>
          ) : (
            <Badge tone="rose"><XCircle className="h-3 w-3" /> Rule Fail</Badge>
          )}
          {r.overrideByCoordinator && <Badge tone="amber">Override</Badge>}
        </div>
      ),
    },
    { key: 'registered', label: 'Registered', render: (r) => (r.registered ? <Badge tone="blue">Yes</Badge> : <Badge tone="slate">No</Badge>) },
    { key: 'round', label: 'Round', sortable: true, render: (r) => r.round },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
    { key: 'updatedAt', label: 'Updated', sortable: true, render: (r) => <span className="text-[11px] text-slate-500">{formatDate(r.updatedAt, settings.dateFormat)}</span> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="xs" title="Inspect rule check" onClick={() => setDetailReg(r)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canApprove && !r.archived && (
            <Button
              variant="ghost"
              size="xs"
              title="Re-evaluate rules"
              onClick={() => {
                const res = reEvaluateRegistration(r.id);
                if (res.ok) pushToast({ variant: 'info', title: 'Rules re-evaluated', description: res.data?.criteriaCheck.summary });
              }}
            >
              <RefreshCw className="h-3.5 w-3.5 text-teal-600" />
            </Button>
          )}
          {canArchive && (
            <Button
              variant="ghost"
              size="xs"
              title={r.archived ? 'Restore' : 'Archive'}
              onClick={() => {
                archiveRegistration(r.id, !r.archived);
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
      'leo-campushire-registrations.csv',
      ['Ref ID', 'Drive', 'Student', 'Roll No', 'Rule Eligible', 'Summary', 'Registered', 'Round', 'Status', 'Note'],
      filtered.map((r) => [
        r.refId,
        driveMap[r.driveId]?.company ?? '',
        studentMap[r.studentId]?.studentAlias ?? '',
        studentMap[r.studentId]?.rollNumber ?? '',
        r.criteriaCheck.eligible ? 'Yes' : 'No',
        r.criteriaCheck.summary,
        r.registered ? 'Yes' : 'No',
        r.round,
        r.status,
        r.note,
      ])
    );
    pushToast({ variant: 'success', title: `Exported ${filtered.length} registration(s)` });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Registration & Shortlists"
        description="Transparent rule-engine checks with zero discriminatory scoring. Coordinators may review and document waivers."
        badge={<Badge tone="blue">{filtered.length} records</Badge>}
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
                onClick={() => setViewMode('kanban')}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === 'kanban' ? 'bg-royal-600 text-white' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'}`}
              >
                <Columns3 className="h-3.5 w-3.5" /> Pipeline
              </button>
            </div>
            {canExport && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Register Student
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student, drive, ref ID..." className="h-8 pl-8 text-xs" />
        </div>
        <Select className="h-8 w-48 text-xs" value={driveFilter} onChange={(e) => setDriveFilter(e.target.value)}>
          <option value="ALL">All Drives</option>
          {drives.filter((d) => !d.archived).map((d) => (
            <option key={d.id} value={d.id}>{d.company}</option>
          ))}
        </Select>
        <Select className="h-8 w-40 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          {['Eligible', 'Not Eligible', 'Registered', 'Shortlisted', 'Under Review', 'Waitlisted', 'Selected', 'Withdrawn', 'Not Selected'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Button variant={showArchived ? 'teal' : 'outline'} size="xs" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Viewing Archived' : 'Show Archived'}
        </Button>
      </div>

      {viewMode === 'list' ? (
        <DataTable data={filtered} columns={columns} onRowClick={(r) => setDetailReg(r)} />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {KANBAN_STATUSES.map((colStatus) => {
            const items = filtered.filter((r) => r.status === colStatus);
            return (
              <div key={colStatus} className="rounded-xl border border-slate-200 bg-slate-100/60 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{colStatus}</span>
                  <Badge tone={statusTone(colStatus)}>{items.length}</Badge>
                </div>
                <div className="space-y-2">
                  {items.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 py-6 text-center text-[11px] text-slate-400 dark:border-slate-700">
                      Empty
                    </div>
                  ) : (
                    items.map((r) => (
                      <Card key={r.id} className="p-2.5 text-xs">
                        <button type="button" onClick={() => setDetailReg(r)} className="w-full text-left cursor-pointer">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] text-royal-600">{r.refId}</span>
                            {r.criteriaCheck.eligible ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-rose-500" />
                            )}
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                            {studentMap[r.studentId]?.studentAlias}
                          </div>
                          <div className="truncate text-[10px] text-slate-500">
                            {driveMap[r.driveId]?.company}
                          </div>
                          <div className="mt-1 text-[10px] text-slate-400">{r.round}</div>
                        </button>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Register Student Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register Student for Drive"
        subtitle="Explicit eligibility rules are evaluated automatically before registration."
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate}>Save Registration</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Company Drive" required>
              <Select value={form.driveId} onChange={(e) => setForm({ ...form, driveId: e.target.value })}>
                {drives.filter((d) => !d.archived).map((d) => (
                  <option key={d.id} value={d.id}>{d.company} ({d.refId})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Student" required>
              <Select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                {students.filter((s) => !s.archived).map((s) => (
                  <option key={s.id} value={s.id}>{s.studentAlias} ({s.rollNumber} · {s.cgpa})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Round Stage" required>
              <Select value={form.round} onChange={(e) => setForm({ ...form, round: e.target.value })}>
                <option value="Registration">Registration</option>
                <option value="Screening">Screening</option>
                <option value="Aptitude Test">Aptitude Test</option>
                <option value="Coding Round">Coding Round</option>
                <option value="Technical Interview">Technical Interview</option>
                <option value="HR Interview">HR Interview</option>
                <option value="Final Round">Final Round</option>
              </Select>
            </FormField>
            <FormField label="Initial Status" required>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RegistrationStatus })}>
                <option value="Registered">Registered</option>
                <option value="Eligible">Eligible</option>
                <option value="Under Review">Under Review</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Not Eligible">Not Eligible</option>
              </Select>
            </FormField>
          </div>

          {liveEval && (
            <div className={`rounded-xl border p-3 text-xs ${liveEval.eligible ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/20' : 'border-rose-200 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/20'}`}>
              <div className="mb-1.5 flex items-center justify-between font-semibold">
                <span>{liveEval.eligible ? 'All Eligibility Rules Passed' : 'Eligibility Rule Check Failed'}</span>
                <Badge tone={liveEval.eligible ? 'green' : 'rose'}>{liveEval.eligible ? 'Eligible' : 'Review Required'}</Badge>
              </div>
              <div className="space-y-1">
                {liveEval.checks.map((c) => (
                  <div key={c.rule} className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5">
                      {c.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5 text-rose-600" />}
                      <strong>{c.rule}</strong> ({c.expected})
                    </span>
                    <span className={c.passed ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300 font-semibold'}>
                      {c.actual}
                    </span>
                  </div>
                ))}
              </div>
              {!liveEval.eligible && canApprove && (
                <label className="mt-2.5 flex items-center gap-2 border-t border-rose-200 pt-2 text-[11px] font-medium dark:border-rose-800">
                  <input
                    type="checkbox"
                    checked={form.overrideByCoordinator}
                    onChange={(e) => setForm({ ...form, overrideByCoordinator: e.target.checked, status: e.target.checked ? 'Under Review' : 'Not Eligible' })}
                  />
                  Coordinator override (record under review with documented reason below)
                </label>
              )}
            </div>
          )}

          <FormField label="Coordinator / Registration Note" required={form.overrideByCoordinator}>
            <Textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Optional notes or justification for coordinator waiver..." />
          </FormField>
        </form>
      </Modal>

      {/* Rule Breakdown Detail Drawer */}
      <Drawer
        open={Boolean(detailReg)}
        onClose={() => setDetailReg(null)}
        title={detailReg ? `Registration ${detailReg.refId}` : ''}
        subtitle={detailReg ? `${studentMap[detailReg.studentId]?.studentAlias ?? ''} → ${driveMap[detailReg.driveId]?.company ?? ''}` : ''}
      >
        {detailReg && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <div className="text-[11px] text-slate-500">Current Stage & Status</div>
                <div className="mt-1 flex items-center gap-2">
                  <Badge tone="indigo">{detailReg.round}</Badge>
                  <Badge tone={statusTone(detailReg.status)}>{detailReg.status}</Badge>
                  {detailReg.overrideByCoordinator && <Badge tone="amber">Coordinator Override</Badge>}
                </div>
              </div>
              {canApprove && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    const res = reEvaluateRegistration(detailReg.id);
                    if (res.ok && res.data) {
                      setDetailReg(res.data);
                      pushToast({ variant: 'info', title: 'Rule check refreshed' });
                    }
                  }}
                >
                  <RefreshCw className="h-3 w-3" /> Re-evaluate
                </Button>
              )}
            </div>

            <div>
              <h3 className="mb-2 font-bold uppercase tracking-wide text-slate-500">
                Explicit Rule Evaluation Breakdown
              </h3>
              <div className="space-y-1.5">
                {detailReg.criteriaCheck.checks.map((c) => (
                  <div
                    key={c.rule}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                      c.passed
                        ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20'
                        : 'border-rose-200 bg-rose-50/50 dark:border-rose-900 dark:bg-rose-950/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold">
                        {c.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5 text-rose-600" />}
                        {c.rule}
                      </div>
                      <div className="text-[10px] text-slate-500">Expected: {c.expected}</div>
                    </div>
                    <span className="font-semibold">{c.actual}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500">Notes</div>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{detailReg.note || 'No notes recorded.'}</p>
            </div>

            {canApprove && !detailReg.archived && (
              <div>
                <h3 className="mb-2 font-bold uppercase tracking-wide text-slate-500">Stage Transitions</h3>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" size="xs" onClick={() => handleStageUpdate(detailReg, 'Shortlisted', 'Technical Interview')}>
                    Shortlist
                  </Button>
                  <Button variant="teal" size="xs" onClick={() => handleStageUpdate(detailReg, 'Selected', 'Final Round')}>
                    Mark Selected
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => handleStageUpdate(detailReg, 'Waitlisted')}>
                    Waitlist
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => handleStageUpdate(detailReg, 'Under Review')}>
                    Flag Under Review
                  </Button>
                  <Button variant="danger" size="xs" onClick={() => handleStageUpdate(detailReg, 'Not Selected')}>
                    Not Selected
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
