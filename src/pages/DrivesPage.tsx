import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  CalendarDays,
  List,
  Copy,
  Edit2,
  Eye,
  Archive,
  RotateCcw,
  Download,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { evaluateEligibility } from '@/lib/calculations';
import { exportToCsv } from '@/lib/exports';
import { formatDate, hasPermission } from '@/lib/utils';
import { driveFormSchema } from '@/lib/validation';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  statusTone,
} from '@/components/ui/primitives';
import { ROLE_OPTIONS, type CompanyDrive, type DriveStatus } from '@/types/models';

export function DrivesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    drives,
    students,
    offers,
    registrations,
    settings,
    activeRole,
    addDrive,
    updateDrive,
    duplicateDrive,
    archiveDrive,
  } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyDrive | null>(null);
  const [detailDrive, setDetailDrive] = useState<CompanyDrive | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CompanyDrive | null>(null);

  const [form, setForm] = useState({
    company: '',
    roles: [ROLE_OPTIONS[0]] as string[],
    openings: '10',
    applicationCutoff: '2027-01-05',
    driveStartDate: '2027-01-08',
    driveEndDate: '2027-01-09',
    location: 'Chennai (Demo Campus)',
    coordinator: settings.placementOfficerName,
    packageLabel: '₹6.5 LPA',
    industry: 'IT & Software',
    description: '',
    status: 'Open' as DriveStatus,
    minCgpa: String(settings.policies.defaultMinCgpa),
    allowedBranches: ['CSE', 'IT', 'ECE'] as string[],
    allowedProgrammes: ['B.E.', 'B.Tech'] as string[],
    allowedYears: ['Final Year (4th)'] as string[],
    requiredSkills: '',
    maxActiveOffers: String(settings.policies.maxOffersPerStudent),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const canCreate = hasPermission(activeRole, 'drives', 'create');
  const canEdit = hasPermission(activeRole, 'drives', 'edit');
  const canArchive = hasPermission(activeRole, 'drives', 'archive');
  const canExport = hasPermission(activeRole, 'drives', 'export');

  useEffect(() => {
    if (searchParams.get('new') === '1' && canCreate) {
      openCreate();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    const q = searchParams.get('search');
    if (q) setSearch(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      company: '',
      roles: [ROLE_OPTIONS[0]],
      openings: '10',
      applicationCutoff: '2027-01-05',
      driveStartDate: '2027-01-08',
      driveEndDate: '2027-01-09',
      location: 'Chennai (Demo Campus)',
      coordinator: settings.placementOfficerName,
      packageLabel: '₹6.5 LPA',
      industry: 'IT & Software',
      description: '',
      status: 'Open',
      minCgpa: String(settings.policies.defaultMinCgpa),
      allowedBranches: ['CSE', 'IT', 'ECE'],
      allowedProgrammes: ['B.E.', 'B.Tech'],
      allowedYears: ['Final Year (4th)'],
      requiredSkills: '',
      maxActiveOffers: String(settings.policies.maxOffersPerStudent),
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (d: CompanyDrive) => {
    setEditing(d);
    setForm({
      company: d.company,
      roles: d.roles,
      openings: String(d.openings),
      applicationCutoff: d.applicationCutoff,
      driveStartDate: d.driveStartDate,
      driveEndDate: d.driveEndDate,
      location: d.location,
      coordinator: d.coordinator,
      packageLabel: d.packageLabel,
      industry: d.industry,
      description: d.description,
      status: d.status,
      minCgpa: String(d.criteria.minCgpa),
      allowedBranches: d.criteria.allowedBranches,
      allowedProgrammes: d.criteria.allowedProgrammes,
      allowedYears: d.criteria.allowedYears,
      requiredSkills: d.criteria.requiredSkills.join(', '),
      maxActiveOffers: String(d.criteria.maxActiveOffers),
    });
    setErrors({});
    setFormOpen(true);
  };

  const toggleMulti = (field: 'roles' | 'allowedBranches' | 'allowedProgrammes' | 'allowedYears', val: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(val)
        ? prev[field].filter((x) => x !== val)
        : [...prev[field], val],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = driveFormSchema.safeParse({
      company: form.company,
      roles: form.roles,
      openings: Number(form.openings),
      applicationCutoff: form.applicationCutoff,
      driveStartDate: form.driveStartDate,
      driveEndDate: form.driveEndDate,
      location: form.location,
      coordinator: form.coordinator,
      packageLabel: form.packageLabel,
      industry: form.industry,
      description: form.description,
      status: form.status,
      criteria: {
        minCgpa: Number(form.minCgpa),
        allowedBranches: form.allowedBranches,
        allowedProgrammes: form.allowedProgrammes,
        allowedYears: form.allowedYears,
        requiredSkills: form.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        maxActiveOffers: Number(form.maxActiveOffers),
      },
    });

    if (!parsed.success) {
      const nextErrs: Record<string, string> = {};
      parsed.error.issues.forEach((iss) => {
        const key = String(iss.path[0] ?? '');
        if (key && !nextErrs[key]) nextErrs[key] = iss.message;
      });
      setErrors(nextErrs);
      return;
    }

    const res = editing ? updateDrive(editing.id, parsed.data) : addDrive(parsed.data);
    if (!res.ok) {
      pushToast({ variant: 'error', title: 'Could not save drive', description: res.error });
      return;
    }
    pushToast({
      variant: 'success',
      title: editing ? 'Drive updated' : 'Drive created',
      description: `${res.data?.refId} — ${res.data?.company}`,
    });
    setFormOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drives.filter((d) => {
      if (!showArchived && d.archived) return false;
      if (showArchived && !d.archived) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (q) {
        return (
          d.refId.toLowerCase().includes(q) ||
          d.company.toLowerCase().includes(q) ||
          d.location.toLowerCase().includes(q) ||
          d.roles.some((r) => r.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [drives, search, statusFilter, showArchived]);

  const calendarGroups = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => a.driveStartDate.localeCompare(b.driveStartDate));
    const map = new Map<string, CompanyDrive[]>();
    for (const d of sorted) {
      const key = d.driveStartDate.slice(0, 7); // YYYY-MM
      const list = map.get(key) ?? [];
      list.push(d);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const eligibleCounts = useMemo(() => {
    const map: Record<string, number> = {};
    const activeStudents = students.filter((s) => !s.archived);
    for (const d of drives) {
      map[d.id] = activeStudents.filter((st) => evaluateEligibility(st, d, offers).eligible).length;
    }
    return map;
  }, [drives, students, offers]);

  const columns: DataColumn<CompanyDrive>[] = [
    {
      key: 'refId',
      label: 'Ref ID',
      sortable: true,
      render: (r) => <span className="font-mono text-[11px] font-semibold text-royal-700 dark:text-blue-400">{r.refId}</span>,
    },
    {
      key: 'company',
      label: 'Company',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{r.company}</div>
          <div className="text-[10px] text-slate-500">{r.location} · {r.packageLabel}</div>
        </div>
      ),
    },
    {
      key: 'roles',
      label: 'Roles',
      render: (r) => <span className="text-[11px]">{r.roles.slice(0, 2).join(', ')}{r.roles.length > 2 ? ` +${r.roles.length - 2}` : ''}</span>,
    },
    { key: 'openings', label: 'Openings', sortable: true, sortValue: (r) => r.openings, render: (r) => <span className="font-semibold">{r.openings}</span> },
    {
      key: 'criteria',
      label: 'Criteria',
      render: (r) => (
        <div className="text-[11px]">
          <span>CGPA ≥ {r.criteria.minCgpa.toFixed(1)}</span>
          <div className="text-[10px] text-teal-700 dark:text-teal-400">{eligibleCounts[r.id] ?? 0} eligible now</div>
        </div>
      ),
    },
    { key: 'applicationCutoff', label: 'Cutoff', sortable: true, render: (r) => formatDate(r.applicationCutoff, settings.dateFormat) },
    { key: 'driveStartDate', label: 'Drive Dates', sortable: true, render: (r) => `${formatDate(r.driveStartDate, settings.dateFormat)}${r.driveEndDate !== r.driveStartDate ? ` – ${formatDate(r.driveEndDate, settings.dateFormat)}` : ''}` },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="xs" title="View drive details" onClick={() => setDetailDrive(r)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canEdit && !r.archived && (
            <Button variant="ghost" size="xs" title="Edit drive" onClick={() => openEdit(r)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {canCreate && !r.archived && (
            <Button
              variant="ghost"
              size="xs"
              title="Duplicate as draft"
              onClick={() => {
                const res = duplicateDrive(r.id);
                if (res.ok) pushToast({ variant: 'success', title: 'Drive duplicated', description: `${res.data?.refId} created as Draft.` });
              }}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          )}
          {canArchive && (
            <Button variant="ghost" size="xs" title={r.archived ? 'Restore' : 'Archive'} onClick={() => setArchiveTarget(r)}>
              {r.archived ? <RotateCcw className="h-3.5 w-3.5 text-teal-600" /> : <Archive className="h-3.5 w-3.5 text-slate-500" />}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const handleExport = () => {
    exportToCsv(
      'leo-campushire-drives.csv',
      ['Ref ID', 'Company', 'Roles', 'Openings', 'Min CGPA', 'Branches', 'Cutoff', 'Start Date', 'End Date', 'Package', 'Status'],
      filtered.map((d) => [
        d.refId,
        d.company,
        d.roles.join('; '),
        d.openings,
        d.criteria.minCgpa,
        d.criteria.allowedBranches.join('; '),
        d.applicationCutoff,
        d.driveStartDate,
        d.driveEndDate,
        d.packageLabel,
        d.status,
      ])
    );
    pushToast({ variant: 'success', title: `Exported ${filtered.length} drive(s)` });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Companies & Drives"
        description="Configure placement drives, explicit non-discriminatory eligibility rules, and browse the drive calendar."
        badge={<Badge tone="teal">{filtered.length} drives</Badge>}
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
                onClick={() => setViewMode('calendar')}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === 'calendar' ? 'bg-royal-600 text-white' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'}`}
              >
                <CalendarDays className="h-3.5 w-3.5" /> Calendar
              </button>
            </div>
            {canExport && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> New Drive
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search company, role, location, ref ID..." className="h-8 pl-8 text-xs" />
        </div>
        <Select className="h-8 w-40 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Open">Open</option>
          <option value="Shortlisting">Shortlisting</option>
          <option value="Interviewing">Interviewing</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </Select>
        <Button variant={showArchived ? 'teal' : 'outline'} size="xs" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Viewing Archived' : 'Show Archived'}
        </Button>
      </div>

      {viewMode === 'list' ? (
        <DataTable data={filtered} columns={columns} onRowClick={(r) => setDetailDrive(r)} />
      ) : (
        <div className="space-y-4">
          {calendarGroups.length === 0 ? (
            <Card className="p-10 text-center text-xs text-slate-500">No drives match current filter.</Card>
          ) : (
            calendarGroups.map(([ym, list]) => {
              const monthLabel = new Date(`${ym}-01T00:00:00`).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
              return (
                <div key={ym} className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-royal-900 dark:text-white">{monthLabel}</h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {list.map((d) => (
                      <Card key={d.id} className="flex flex-col justify-between p-4 hover:border-royal-300 transition-colors">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-[10px] font-semibold text-royal-600">{d.refId}</span>
                              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">{d.company}</h4>
                            </div>
                            <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{d.roles.join(', ')}</p>
                          <div className="mt-3 space-y-1 text-[11px] text-slate-500">
                            <div>📅 Drive: {formatDate(d.driveStartDate, settings.dateFormat)} – {formatDate(d.driveEndDate, settings.dateFormat)}</div>
                            <div>⏰ Cutoff: {formatDate(d.applicationCutoff, settings.dateFormat)}</div>
                            <div>📍 {d.location}</div>
                            <div>💼 {d.openings} openings · {d.packageLabel}</div>
                            <div className="text-teal-700 dark:text-teal-400 font-medium">
                              ✓ CGPA ≥ {d.criteria.minCgpa.toFixed(1)} · {eligibleCounts[d.id] ?? 0} eligible student(s)
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                          <Button variant="outline" size="xs" onClick={() => setDetailDrive(d)}>Details</Button>
                          <Button variant="teal" size="xs" onClick={() => navigate(`/registrations?drive=${d.id}`)}>Shortlists</Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Create/Edit Drive Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Drive — ${editing.refId}` : 'Create Company Placement Drive'}
        subtitle="Define drive dates, roles, and explicit, transparent eligibility criteria."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>{editing ? 'Save Changes' : 'Create Drive'}</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField label="Company Name" required error={errors.company} className="sm:col-span-2">
              <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="e.g., Zoho Demo Technologies" />
            </FormField>
            <FormField label="Drive Status" required>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as DriveStatus })}>
                <option value="Draft">Draft</option>
                <option value="Open">Open</option>
                <option value="Shortlisting">Shortlisting</option>
                <option value="Interviewing">Interviewing</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </Select>
            </FormField>
            <FormField label="Openings" required error={errors.openings}>
              <Input type="number" min="1" value={form.openings} onChange={(e) => setForm({ ...form, openings: e.target.value })} />
            </FormField>
            <FormField label="Package Label" required error={errors.packageLabel}>
              <Input value={form.packageLabel} onChange={(e) => setForm({ ...form, packageLabel: e.target.value })} placeholder="₹7.5 LPA" />
            </FormField>
            <FormField label="Coordinator" required error={errors.coordinator}>
              <Input value={form.coordinator} onChange={(e) => setForm({ ...form, coordinator: e.target.value })} />
            </FormField>
            <FormField label="Application Cutoff" required error={errors.applicationCutoff}>
              <Input type="date" value={form.applicationCutoff} onChange={(e) => setForm({ ...form, applicationCutoff: e.target.value })} />
            </FormField>
            <FormField label="Drive Start Date" required error={errors.driveStartDate}>
              <Input type="date" value={form.driveStartDate} onChange={(e) => setForm({ ...form, driveStartDate: e.target.value })} />
            </FormField>
            <FormField label="Drive End Date" required error={errors.driveEndDate}>
              <Input type="date" value={form.driveEndDate} onChange={(e) => setForm({ ...form, driveEndDate: e.target.value })} />
            </FormField>
            <FormField label="Location" required error={errors.location} className="sm:col-span-2">
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </FormField>
            <FormField label="Industry">
              <Input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            </FormField>
          </div>

          <FormField label="Target Roles" required error={errors.roles}>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_OPTIONS.map((role) => {
                const active = form.roles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleMulti('roles', role)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 transition-colors cursor-pointer ${
                      active
                        ? 'bg-royal-600 text-white ring-royal-600'
                        : 'bg-slate-50 text-slate-600 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </FormField>

          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 dark:border-teal-900 dark:bg-teal-950/20 space-y-3">
            <h3 className="text-xs font-bold text-teal-900 dark:text-teal-300">
              Explicit Eligibility Criteria (Rule Engine)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Minimum CGPA (0–10)">
                <Input type="number" step="0.1" min="0" max="10" value={form.minCgpa} onChange={(e) => setForm({ ...form, minCgpa: e.target.value })} />
              </FormField>
              <FormField label="Max Active Offers Allowed">
                <Input type="number" min="1" max="5" value={form.maxActiveOffers} onChange={(e) => setForm({ ...form, maxActiveOffers: e.target.value })} />
              </FormField>
              <FormField label="Required Skills (optional)" hint="Comma-separated">
                <Input value={form.requiredSkills} onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })} placeholder="React, SQL" />
              </FormField>
            </div>
            <FormField label="Allowed Branches (leave empty for all)">
              <div className="flex flex-wrap gap-1.5">
                {settings.branches.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => toggleMulti('allowedBranches', b)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium ring-1 cursor-pointer ${
                      form.allowedBranches.includes(b)
                        ? 'bg-teal-600 text-white ring-teal-600'
                        : 'bg-white text-slate-600 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </FormField>
            <FormField label="Allowed Programmes">
              <div className="flex flex-wrap gap-1.5">
                {settings.programmes.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleMulti('allowedProgrammes', p)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium ring-1 cursor-pointer ${
                      form.allowedProgrammes.includes(p)
                        ? 'bg-royal-600 text-white ring-royal-600'
                        : 'bg-white text-slate-600 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </FormField>
          </div>

          <FormField label="Drive Description / Notes">
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </FormField>
        </form>
      </Modal>

      {/* Drive Detail Drawer */}
      <Drawer
        open={Boolean(detailDrive)}
        onClose={() => setDetailDrive(null)}
        title={detailDrive?.company ?? ''}
        subtitle={detailDrive ? `${detailDrive.refId} · ${detailDrive.location} · ${detailDrive.packageLabel}` : ''}
        footer={
          detailDrive && (
            <Button variant="teal" size="sm" onClick={() => { navigate(`/registrations?drive=${detailDrive.id}`); setDetailDrive(null); }}>
              <Users className="h-3.5 w-3.5" /> View Registrations
            </Button>
          )
        }
      >
        {detailDrive && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div><span className="text-slate-500">Status</span><div><Badge tone={statusTone(detailDrive.status)}>{detailDrive.status}</Badge></div></div>
              <div><span className="text-slate-500">Openings</span><div className="font-bold">{detailDrive.openings}</div></div>
              <div><span className="text-slate-500">Cutoff</span><div className="font-semibold">{formatDate(detailDrive.applicationCutoff, settings.dateFormat)}</div></div>
              <div><span className="text-slate-500">Drive Dates</span><div className="font-semibold">{formatDate(detailDrive.driveStartDate, settings.dateFormat)} – {formatDate(detailDrive.driveEndDate, settings.dateFormat)}</div></div>
              <div className="col-span-2"><span className="text-slate-500">Coordinator</span><div className="font-semibold">{detailDrive.coordinator}</div></div>
              <div className="col-span-2"><span className="text-slate-500">Roles</span><div className="mt-1 flex flex-wrap gap-1">{detailDrive.roles.map((r) => <Badge key={r} tone="blue">{r}</Badge>)}</div></div>
            </div>

            <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3 dark:border-teal-900 dark:bg-teal-950/20">
              <div className="flex items-center justify-between">
                <span className="font-bold text-teal-900 dark:text-teal-300">Eligibility Rule Summary</span>
                <Badge tone="teal">{eligibleCounts[detailDrive.id] ?? 0} students qualify</Badge>
              </div>
              <ul className="mt-2 space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-teal-600" /> Minimum CGPA: <strong>≥ {detailDrive.criteria.minCgpa.toFixed(1)}</strong></li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-teal-600" /> Branches: <strong>{detailDrive.criteria.allowedBranches.join(', ') || 'All'}</strong></li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-teal-600" /> Programmes: <strong>{detailDrive.criteria.allowedProgrammes.join(', ') || 'All'}</strong></li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-teal-600" /> Active Offer Limit: <strong>&lt; {detailDrive.criteria.maxActiveOffers}</strong></li>
                {detailDrive.criteria.requiredSkills.length > 0 && (
                  <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-teal-600" /> Required Skills: <strong>{detailDrive.criteria.requiredSkills.join(', ')}</strong></li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 font-bold uppercase tracking-wide text-slate-500">
                Registered / Listed Candidates ({registrations.filter((r) => r.driveId === detailDrive.id && !r.archived).length})
              </h3>
              <div className="space-y-1.5">
                {registrations.filter((r) => r.driveId === detailDrive.id && !r.archived).map((r) => {
                  const st = students.find((x) => x.id === r.studentId);
                  return (
                    <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                      <div>
                        <div className="font-semibold">{st?.studentAlias ?? 'Student'}</div>
                        <div className="text-[10px] text-slate-500">{r.refId} · {r.round}</div>
                      </div>
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={archiveTarget?.archived ? 'Restore Drive?' : 'Archive Drive?'}
        message={`Historical registrations and offers linked to ${archiveTarget?.company} will remain intact.`}
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'}
        danger={!archiveTarget?.archived}
        onConfirm={() => {
          if (!archiveTarget) return;
          archiveDrive(archiveTarget.id, !archiveTarget.archived);
          pushToast({ variant: 'success', title: archiveTarget.archived ? 'Drive restored' : 'Drive archived' });
        }}
      />
    </div>
  );
}
