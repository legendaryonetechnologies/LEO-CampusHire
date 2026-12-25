import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Upload,
  Download,
  FileSpreadsheet,
  Search,
  Edit2,
  Eye,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import {
  Badge,
  Button,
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
import { studentFormSchema } from '@/lib/validation';
import { exportToCsv, exportToExcel } from '@/lib/exports';
import { formatDate, hasPermission, parseCsvText } from '@/lib/utils';
import type { StudentProfile, StudentStatus } from '@/types/models';

export function StudentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    students,
    registrations,
    interviews,
    training,
    offers,
    drives,
    settings,
    activeRole,
    addStudent,
    updateStudent,
    archiveStudent,
    bulkImportStudents,
  } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentProfile | null>(null);
  const [detailStudent, setDetailStudent] = useState<StudentProfile | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<StudentProfile | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);

  // Form state
  const [form, setForm] = useState({
    studentAlias: '',
    rollNumber: '',
    programme: settings.programmes[0] ?? 'B.E.',
    branch: settings.branches[0] ?? 'CSE',
    year: settings.years[0] ?? 'Final Year (4th)',
    cgpa: '7.5',
    skillTags: '',
    resumeNote: '',
    emailDemo: '',
    phoneDemo: '',
    status: 'Active' as StudentStatus,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // CSV Import state
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [csvMap, setCsvMap] = useState({
    studentAlias: '',
    rollNumber: '',
    programme: '',
    branch: '',
    year: '',
    cgpa: '',
    skillTags: '',
    resumeNote: '',
  });

  const canCreate = hasPermission(activeRole, 'students', 'create');
  const canEdit = hasPermission(activeRole, 'students', 'edit');
  const canArchive = hasPermission(activeRole, 'students', 'archive');
  const canExport = hasPermission(activeRole, 'students', 'export');

  useEffect(() => {
    if (searchParams.get('new') === '1' && canCreate) {
      openCreateModal();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    const q = searchParams.get('search');
    if (q) setSearch(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      studentAlias: '',
      rollNumber: '',
      programme: settings.programmes[0] ?? 'B.E.',
      branch: settings.branches[0] ?? 'CSE',
      year: settings.years[0] ?? 'Final Year (4th)',
      cgpa: '7.5',
      skillTags: '',
      resumeNote: '',
      emailDemo: '',
      phoneDemo: '',
      status: 'Active',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEditModal = (st: StudentProfile) => {
    setEditing(st);
    setForm({
      studentAlias: st.studentAlias,
      rollNumber: st.rollNumber,
      programme: st.programme,
      branch: st.branch,
      year: st.year,
      cgpa: String(st.cgpa),
      skillTags: st.skillTags.join(', '),
      resumeNote: st.resumeNote,
      emailDemo: st.emailDemo,
      phoneDemo: st.phoneDemo,
      status: st.status,
    });
    setErrors({});
    setFormOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (!showArchived && s.archived) return false;
      if (showArchived && !s.archived) return false;
      if (branchFilter !== 'ALL' && s.branch !== branchFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (q) {
        return (
          s.refId.toLowerCase().includes(q) ||
          s.studentAlias.toLowerCase().includes(q) ||
          s.rollNumber.toLowerCase().includes(q) ||
          s.branch.toLowerCase().includes(q) ||
          s.skillTags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [students, search, branchFilter, statusFilter, showArchived]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = studentFormSchema.safeParse({
      studentAlias: form.studentAlias,
      rollNumber: form.rollNumber,
      programme: form.programme,
      branch: form.branch,
      year: form.year,
      cgpa: Number(form.cgpa),
      skillTags: form.skillTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      resumeNote: form.resumeNote,
      emailDemo: form.emailDemo,
      phoneDemo: form.phoneDemo,
      status: form.status,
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

    const res = editing
      ? updateStudent(editing.id, parsed.data)
      : addStudent(parsed.data);

    if (!res.ok) {
      pushToast({ variant: 'error', title: 'Could not save student', description: res.error });
      return;
    }

    pushToast({
      variant: 'success',
      title: editing ? 'Student updated' : 'Student added',
      description: `${res.data?.refId} — ${res.data?.studentAlias}`,
    });
    setFormOpen(false);
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { headers, rows } = parseCsvText(text);
    setCsvHeaders(headers);
    setCsvRows(rows);

    const guess = (keywords: string[]) =>
      headers.find((h) => keywords.some((k) => h.toLowerCase().includes(k))) ?? '';

    setCsvMap({
      studentAlias: guess(['alias', 'name', 'student']),
      rollNumber: guess(['roll', 'reg', 'id']),
      programme: guess(['prog', 'degree']),
      branch: guess(['branch', 'dept']),
      year: guess(['year', 'batch']),
      cgpa: guess(['cgpa', 'gpa', 'score']),
      skillTags: guess(['skill', 'tag']),
      resumeNote: guess(['note', 'resume', 'summary']),
    });
  };

  const handleConfirmImport = () => {
    if (!csvMap.studentAlias || !csvMap.rollNumber) {
      pushToast({ variant: 'error', title: 'Map required columns', description: 'Student Alias and Roll Number columns are required.' });
      return;
    }
    const prepared = csvRows
      .map((r) => ({
        studentAlias: (r[csvMap.studentAlias] ?? '').trim(),
        rollNumber: (r[csvMap.rollNumber] ?? '').trim(),
        programme: (r[csvMap.programme] || settings.programmes[0] || 'B.E.').trim(),
        branch: (r[csvMap.branch] || settings.branches[0] || 'CSE').trim(),
        year: (r[csvMap.year] || settings.years[0] || 'Final Year (4th)').trim(),
        cgpa: Math.min(10, Math.max(0, parseFloat(r[csvMap.cgpa] || '7.0') || 7.0)),
        skillTags: (r[csvMap.skillTags] || '')
          .split(/[;|,]/)
          .map((t) => t.trim())
          .filter(Boolean),
        resumeNote: (r[csvMap.resumeNote] || 'Imported via demo CSV').trim(),
        emailDemo: '',
        phoneDemo: '',
        status: 'Active' as StudentStatus,
      }))
      .filter((x) => x.studentAlias.length >= 2 && x.rollNumber.length >= 2);

    const { added, skippedDuplicates } = bulkImportStudents(prepared);
    pushToast({
      variant: added > 0 ? 'success' : 'warning',
      title: `CSV Import Complete: ${added} added`,
      description: `${skippedDuplicates} duplicate/invalid row(s) skipped.`,
    });
    setCsvOpen(false);
    setCsvHeaders([]);
    setCsvRows([]);
  };

  const handleExport = (type: 'csv' | 'xlsx') => {
    const headers = ['Ref ID', 'Student Alias', 'Roll Number', 'Programme', 'Branch', 'Year', 'CGPA', 'Skills', 'Status', 'Last Updated'];
    const rows = filtered.map((s) => [
      s.refId,
      s.studentAlias,
      s.rollNumber,
      s.programme,
      s.branch,
      s.year,
      s.cgpa.toFixed(2),
      s.skillTags.join('; '),
      s.status,
      formatDate(s.updatedAt, settings.dateFormat),
    ]);
    if (type === 'csv') {
      exportToCsv('leo-campushire-students.csv', headers, rows);
    } else {
      exportToExcel('leo-campushire-students.xlsx', 'Students', headers, rows);
    }
    pushToast({ variant: 'success', title: `Exported ${filtered.length} student record(s)` });
  };

  const handleBulkArchive = () => {
    selectedIds.forEach((id) => archiveStudent(id, !showArchived));
    pushToast({
      variant: 'success',
      title: `${selectedIds.length} record(s) ${showArchived ? 'restored' : 'archived'}`,
    });
    setSelectedIds([]);
  };

  const columns: DataColumn<StudentProfile>[] = [
    {
      key: 'refId',
      label: 'Ref ID',
      sortable: true,
      render: (r) => <span className="font-mono text-[11px] font-semibold text-royal-700 dark:text-blue-400">{r.refId}</span>,
    },
    {
      key: 'studentAlias',
      label: 'Student Alias',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{r.studentAlias}</div>
          <div className="text-[10px] text-slate-500">{r.skillTags.slice(0, 3).join(', ') || 'No skills tagged'}</div>
        </div>
      ),
    },
    { key: 'rollNumber', label: 'Roll No', sortable: true, render: (r) => <span className="font-mono text-[11px]">{r.rollNumber}</span> },
    { key: 'programme', label: 'Programme', sortable: true, render: (r) => r.programme },
    { key: 'branch', label: 'Branch', sortable: true, render: (r) => <Badge tone="indigo">{r.branch}</Badge> },
    { key: 'year', label: 'Year', sortable: true, defaultHidden: true, render: (r) => r.year },
    {
      key: 'cgpa',
      label: 'CGPA',
      sortable: true,
      sortValue: (r) => r.cgpa,
      render: (r) => <span className="font-semibold tabular-nums">{r.cgpa.toFixed(2)}</span>,
    },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
    {
      key: 'updatedAt',
      label: 'Updated',
      sortable: true,
      render: (r) => <span className="text-[11px] text-slate-500">{formatDate(r.updatedAt, settings.dateFormat)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="xs" title="View details" onClick={() => setDetailStudent(r)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canEdit && !r.archived && (
            <Button variant="ghost" size="xs" title="Edit student" onClick={() => openEditModal(r)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {canArchive && (
            <Button
              variant="ghost"
              size="xs"
              title={r.archived ? 'Restore' : 'Archive'}
              onClick={() => setArchiveTarget(r)}
            >
              {r.archived ? <RotateCcw className="h-3.5 w-3.5 text-teal-600" /> : <Archive className="h-3.5 w-3.5 text-slate-500" />}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const driveMap = useMemo(() => Object.fromEntries(drives.map((d) => [d.id, d.company])), [drives]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Student Profiles"
        description="Fictional demo student records with CSV import mapping, duplicate checks, and linked placement history."
        badge={<Badge tone="blue">{filtered.length} shown</Badge>}
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <>
                <Button variant="outline" size="sm" onClick={() => setCsvOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Import CSV
                </Button>
                <Button variant="primary" size="sm" onClick={openCreateModal}>
                  <Plus className="h-3.5 w-3.5" /> Add Student
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alias, roll no, ref ID, skill..."
            className="h-8 pl-8 text-xs"
          />
        </div>
        <Select className="h-8 w-36 text-xs" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
          <option value="ALL">All Branches</option>
          {settings.branches.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </Select>
        <Select className="h-8 w-36 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Placed">Placed</option>
          <option value="Higher Studies">Higher Studies</option>
          <option value="Opted Out">Opted Out</option>
        </Select>
        <Button
          variant={showArchived ? 'teal' : 'outline'}
          size="xs"
          onClick={() => {
            setShowArchived((v) => !v);
            setSelectedIds([]);
          }}
        >
          {showArchived ? 'Viewing Archived' : 'Show Archived'}
        </Button>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        selectable={canArchive}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        onRowClick={(r) => setDetailStudent(r)}
        bulkActions={
          <Button variant="outline" size="xs" onClick={handleBulkArchive}>
            {showArchived ? 'Restore Selected' : 'Archive Selected'}
          </Button>
        }
      />

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Student — ${editing.refId}` : 'Add Fictional Student Profile'}
        subtitle="Demo records only — do not enter real personal or sensitive student data."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>
              {editing ? 'Save Changes' : 'Create Student'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Student Alias" required error={errors.studentAlias}>
            <Input value={form.studentAlias} onChange={(e) => setForm({ ...form, studentAlias: e.target.value })} placeholder="e.g., Meena Krishnan" />
          </FormField>
          <FormField label="Roll Number" required error={errors.rollNumber}>
            <Input value={form.rollNumber} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} placeholder="e.g., 23CSE099" />
          </FormField>
          <FormField label="Programme" required error={errors.programme}>
            <Select value={form.programme} onChange={(e) => setForm({ ...form, programme: e.target.value })}>
              {settings.programmes.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </FormField>
          <FormField label="Branch" required error={errors.branch}>
            <Select value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })}>
              {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </Select>
          </FormField>
          <FormField label="Year" required error={errors.year}>
            <Select value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })}>
              {settings.years.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </FormField>
          <FormField label="CGPA (0–10)" required error={errors.cgpa}>
            <Input type="number" step="0.01" min="0" max="10" value={form.cgpa} onChange={(e) => setForm({ ...form, cgpa: e.target.value })} />
          </FormField>
          <FormField label="Skill Tags" hint="Comma-separated (e.g., React, Java, SQL)" className="sm:col-span-2">
            <Input value={form.skillTags} onChange={(e) => setForm({ ...form, skillTags: e.target.value })} placeholder="React, TypeScript, SQL" />
          </FormField>
          <FormField label="Demo Email" error={errors.emailDemo}>
            <Input type="email" value={form.emailDemo} onChange={(e) => setForm({ ...form, emailDemo: e.target.value })} placeholder="alias@demo.local" />
          </FormField>
          <FormField label="Status" required>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}>
              <option value="Active">Active</option>
              <option value="Placed">Placed</option>
              <option value="Higher Studies">Higher Studies</option>
              <option value="Opted Out">Opted Out</option>
            </Select>
          </FormField>
          <FormField label="Resume Note" className="sm:col-span-2" error={errors.resumeNote}>
            <Textarea rows={3} value={form.resumeNote} onChange={(e) => setForm({ ...form, resumeNote: e.target.value })} placeholder="Brief summary of projects, workshops, and target roles..." />
          </FormField>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Import Fictional Students via CSV"
        subtitle="Preview column mappings, validate rows, and skip duplicate roll numbers automatically."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setCsvOpen(false)}>Cancel</Button>
            <Button variant="teal" disabled={csvRows.length === 0} onClick={handleConfirmImport}>
              Import {csvRows.length} Row(s)
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/50">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Upload a .csv file</p>
              <p className="text-[11px] text-slate-500">Include columns such as Alias, Roll Number, Programme, Branch, Year, CGPA, Skills.</p>
            </div>
            <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="text-xs" />
          </div>

          {csvHeaders.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(Object.keys(csvMap) as Array<keyof typeof csvMap>).map((field) => (
                  <FormField key={field} label={field} required={field === 'studentAlias' || field === 'rollNumber'}>
                    <Select
                      value={csvMap[field]}
                      onChange={(e) => setCsvMap({ ...csvMap, [field]: e.target.value })}
                    >
                      <option value="">— Skip / Default —</option>
                      {csvHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                    </Select>
                  </FormField>
                ))}
              </div>

              <div className="max-h-48 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                  <thead className="bg-slate-50 dark:bg-slate-950">
                    <tr>
                      {csvHeaders.map((h) => (
                        <th key={h} className="px-2.5 py-1.5 text-left font-semibold text-slate-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {csvRows.slice(0, 5).map((r, idx) => (
                      <tr key={idx}>
                        {csvHeaders.map((h) => (
                          <td key={h} className="px-2.5 py-1.5">{r[h]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500">Previewing first {Math.min(5, csvRows.length)} of {csvRows.length} rows.</p>
            </>
          )}
        </div>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailStudent)}
        onClose={() => setDetailStudent(null)}
        title={detailStudent?.studentAlias ?? ''}
        subtitle={detailStudent ? `${detailStudent.refId} · ${detailStudent.rollNumber} · ${detailStudent.programme} ${detailStudent.branch}` : ''}
        footer={
          detailStudent && canEdit && !detailStudent.archived ? (
            <Button variant="primary" size="sm" onClick={() => { openEditModal(detailStudent); setDetailStudent(null); }}>
              <Edit2 className="h-3.5 w-3.5" /> Edit Profile
            </Button>
          ) : undefined
        }
      >
        {detailStudent && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div><span className="text-slate-500">Year:</span> <div className="font-semibold">{detailStudent.year}</div></div>
              <div><span className="text-slate-500">CGPA:</span> <div className="font-semibold">{detailStudent.cgpa.toFixed(2)}</div></div>
              <div><span className="text-slate-500">Status:</span> <div className="mt-0.5"><Badge tone={statusTone(detailStudent.status)}>{detailStudent.status}</Badge></div></div>
              <div><span className="text-slate-500">Updated:</span> <div className="font-semibold">{formatDate(detailStudent.updatedAt, settings.dateFormat)}</div></div>
              <div className="col-span-2">
                <span className="text-slate-500">Skills:</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {detailStudent.skillTags.length > 0 ? detailStudent.skillTags.map((t) => <Badge key={t} tone="teal">{t}</Badge>) : <span className="text-slate-400">None</span>}
                </div>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500">Resume Note:</span>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{detailStudent.resumeNote || '—'}</p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wide text-slate-500">
                Linked Registrations ({registrations.filter((r) => r.studentId === detailStudent.id && !r.archived).length})
              </h3>
              <div className="space-y-1.5">
                {registrations.filter((r) => r.studentId === detailStudent.id && !r.archived).map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <div>
                      <div className="font-semibold">{driveMap[r.driveId] ?? 'Drive'}</div>
                      <div className="text-[10px] text-slate-500">{r.refId} · {r.round}</div>
                    </div>
                    <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wide text-slate-500">
                Interviews ({interviews.filter((i) => i.candidateId === detailStudent.id && !i.archived).length})
              </h3>
              <div className="space-y-1.5">
                {interviews.filter((i) => i.candidateId === detailStudent.id && !i.archived).map((i) => (
                  <div key={i.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <div>
                      <div className="font-semibold">{i.roundType} · {driveMap[i.driveId] ?? ''}</div>
                      <div className="text-[10px] text-slate-500">{i.panelLabel} · {i.scoreNote !== null ? `Score: ${i.scoreNote}` : 'Pending score'}</div>
                    </div>
                    <Badge tone={statusTone(i.outcome)}>{i.outcome}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wide text-slate-500">
                Training & Assessments ({training.filter((t) => t.studentId === detailStudent.id && !t.archived).length})
              </h3>
              <div className="space-y-1.5">
                {training.filter((t) => t.studentId === detailStudent.id && !t.archived).map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <div>
                      <div className="font-semibold">{t.course}</div>
                      <div className="text-[10px] text-slate-500">{t.skill} · {t.attendance} {t.score !== null ? `· ${t.score}/100` : ''}</div>
                    </div>
                    <Badge tone={statusTone(t.completion)}>{t.completion}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wide text-slate-500">
                Offers ({offers.filter((o) => o.studentId === detailStudent.id && !o.archived).length})
              </h3>
              <div className="space-y-1.5">
                {offers.filter((o) => o.studentId === detailStudent.id && !o.archived).map((o) => (
                  <div key={o.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <div>
                      <div className="font-semibold">{driveMap[o.driveId] ?? ''} — {o.role}</div>
                      <div className="text-[10px] text-slate-500">{o.refId} · {o.packageLabel}</div>
                    </div>
                    <Badge tone={statusTone(o.offerStatus)}>{o.offerStatus}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={archiveTarget?.archived ? 'Restore Student Profile?' : 'Archive Student Profile?'}
        message={
          archiveTarget?.archived
            ? `Restore ${archiveTarget?.studentAlias} back to active profiles.`
            : `Archive ${archiveTarget?.studentAlias}? Historical registrations, interviews, and offers remain preserved.`
        }
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'}
        danger={!archiveTarget?.archived}
        onConfirm={() => {
          if (!archiveTarget) return;
          archiveStudent(archiveTarget.id, !archiveTarget.archived);
          pushToast({ variant: 'success', title: archiveTarget.archived ? 'Student restored' : 'Student archived' });
        }}
      />
    </div>
  );
}
