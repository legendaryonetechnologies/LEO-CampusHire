import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  AlertTriangle,
  Edit2,
  Archive,
  RotateCcw,
  Download,
  Award,
  CheckCircle2,
  TrendingUp,
  Printer,
} from 'lucide-react';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { parsePackageLpa } from '@/lib/calculations';
import { exportToCsv, openPrintableReport } from '@/lib/exports';
import { formatDate, formatInrLpa, hasPermission } from '@/lib/utils';
import { offerFormSchema } from '@/lib/validation';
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
import { ROLE_OPTIONS, type OfferRecord, type OfferStatus } from '@/types/models';

export function OffersPage() {
  const [searchParams] = useSearchParams();
  const {
    offers,
    students,
    drives,
    settings,
    activeRole,
    addOffer,
    updateOffer,
    archiveOffer,
  } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OfferRecord | null>(null);
  const [form, setForm] = useState({
    studentId: students.find((s) => !s.archived)?.id ?? '',
    driveId: drives.find((d) => !d.archived)?.id ?? '',
    role: ROLE_OPTIONS[0],
    packageLabel: '₹6.5 LPA',
    offerStatus: 'Extended' as OfferStatus,
    acceptanceDate: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const driveMap = useMemo(() => Object.fromEntries(drives.map((d) => [d.id, d])), [drives]);

  const canCreate = hasPermission(activeRole, 'offers', 'create');
  const canEdit = hasPermission(activeRole, 'offers', 'edit');
  const canArchive = hasPermission(activeRole, 'offers', 'archive');
  const canExport = hasPermission(activeRole, 'offers', 'export');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return offers.filter((o) => {
      if (!showArchived && o.archived) return false;
      if (showArchived && !o.archived) return false;
      if (statusFilter !== 'ALL' && o.offerStatus !== statusFilter) return false;
      if (q) {
        return (
          o.refId.toLowerCase().includes(q) ||
          o.role.toLowerCase().includes(q) ||
          (studentMap[o.studentId]?.studentAlias ?? '').toLowerCase().includes(q) ||
          (driveMap[o.driveId]?.company ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [offers, search, statusFilter, showArchived, studentMap, driveMap]);

  const summary = useMemo(() => {
    const active = offers.filter((o) => !o.archived && o.offerStatus !== 'Revoked');
    const accepted = active.filter((o) => o.offerStatus === 'Accepted').length;
    const duplicates = active.filter((o) => o.duplicateFlag).length;
    const packages = active.map((o) => o.packageLpa).filter((p) => p > 0);
    const avg = packages.length > 0 ? packages.reduce((a, b) => a + b, 0) / packages.length : 0;
    const max = packages.length > 0 ? Math.max(...packages) : 0;
    return { total: active.length, accepted, duplicates, avg, max };
  }, [offers]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      studentId: students.find((s) => !s.archived)?.id ?? '',
      driveId: drives.find((d) => !d.archived)?.id ?? '',
      role: ROLE_OPTIONS[0],
      packageLabel: '₹6.5 LPA',
      offerStatus: 'Extended',
      acceptanceDate: '',
      notes: '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (o: OfferRecord) => {
    setEditing(o);
    setForm({
      studentId: o.studentId,
      driveId: o.driveId,
      role: o.role,
      packageLabel: o.packageLabel,
      offerStatus: o.offerStatus,
      acceptanceDate: o.acceptanceDate,
      notes: o.notes,
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lpa = parsePackageLpa(form.packageLabel);
    const parsed = offerFormSchema.safeParse({
      ...form,
      packageLpa: lpa,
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

    const res = editing ? updateOffer(editing.id, parsed.data) : addOffer(parsed.data);
    if (!res.ok) {
      pushToast({ variant: 'error', title: 'Could not save offer', description: res.error });
      return;
    }
    if (res.warning) {
      pushToast({ variant: 'warning', title: 'Offer recorded (duplicate flagged)', description: res.warning });
    } else {
      pushToast({ variant: 'success', title: editing ? 'Offer updated' : 'Offer recorded', description: `${res.data?.refId}` });
    }
    setFormOpen(false);
  };

  const columns: DataColumn<OfferRecord>[] = [
    { key: 'refId', label: 'Ref ID', sortable: true, render: (r) => <span className="font-mono text-[11px] font-semibold text-royal-700 dark:text-blue-400">{r.refId}</span> },
    {
      key: 'studentId',
      label: 'Student',
      sortable: true,
      sortValue: (r) => studentMap[r.studentId]?.studentAlias ?? '',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{studentMap[r.studentId]?.studentAlias ?? '—'}</div>
          <div className="text-[10px] text-slate-500">{studentMap[r.studentId]?.branch} · {studentMap[r.studentId]?.rollNumber}</div>
        </div>
      ),
    },
    { key: 'driveId', label: 'Drive', sortable: true, sortValue: (r) => driveMap[r.driveId]?.company ?? '', render: (r) => driveMap[r.driveId]?.company ?? '—' },
    { key: 'role', label: 'Role', sortable: true, render: (r) => r.role },
    { key: 'packageLpa', label: 'Package', sortable: true, sortValue: (r) => r.packageLpa, render: (r) => <span className="font-semibold text-teal-700 dark:text-teal-400">{r.packageLabel}</span> },
    {
      key: 'offerStatus',
      label: 'Offer Status',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-1">
          <Badge tone={statusTone(r.offerStatus)}>{r.offerStatus}</Badge>
          {r.duplicateFlag && <Badge tone="amber"><AlertTriangle className="h-3 w-3" /> Duplicate</Badge>}
        </div>
      ),
    },
    { key: 'acceptanceDate', label: 'Acceptance Date', sortable: true, render: (r) => formatDate(r.acceptanceDate, settings.dateFormat) },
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
                archiveOffer(r.id, !r.archived);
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

  const handlePrint = () => {
    openPrintableReport({
      title: 'Placement Offer Register (Demo)',
      subtitle: `Filtered view — ${filtered.length} offer record(s)`,
      settings,
      summaryItems: [
        { label: 'Active Offers', value: String(summary.total) },
        { label: 'Accepted', value: String(summary.accepted) },
        { label: 'Duplicate Flags', value: String(summary.duplicates) },
        { label: 'Avg Package', value: formatInrLpa(summary.avg, settings.currencySymbol) },
      ],
      headers: ['Ref ID', 'Student', 'Drive', 'Role', 'Package', 'Status', 'Duplicate Flag', 'Acceptance Date'],
      rows: filtered.map((o) => [
        o.refId,
        studentMap[o.studentId]?.studentAlias ?? '',
        driveMap[o.driveId]?.company ?? '',
        o.role,
        o.packageLabel,
        o.offerStatus,
        o.duplicateFlag ? 'Yes' : 'No',
        formatDate(o.acceptanceDate, settings.dateFormat),
      ]),
    });
  };

  const handleExport = () => {
    exportToCsv(
      'leo-campushire-offers.csv',
      ['Ref ID', 'Student', 'Branch', 'Drive', 'Role', 'Package Label', 'Package LPA', 'Status', 'Duplicate Flag', 'Acceptance Date', 'Notes'],
      filtered.map((o) => [
        o.refId,
        studentMap[o.studentId]?.studentAlias ?? '',
        studentMap[o.studentId]?.branch ?? '',
        driveMap[o.driveId]?.company ?? '',
        o.role,
        o.packageLabel,
        o.packageLpa,
        o.offerStatus,
        o.duplicateFlag ? 'Yes' : 'No',
        o.acceptanceDate,
        o.notes,
      ])
    );
    pushToast({ variant: 'success', title: `Exported ${filtered.length} offer(s)` });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Offers & Reports"
        description="Offer register with automatic duplicate-offer flagging and student status synchronization upon acceptance."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={handlePrint}>
                  <Printer className="h-3.5 w-3.5" /> Print / PDF
                </Button>
                <Button variant="outline" size="sm" onClick={handleExport}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
              </>
            )}
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Record Offer
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Offers" value={summary.total} sublabel="Excluding revoked/archived" icon={Award} accent="royal" />
        <StatCard label="Accepted Offers" value={summary.accepted} sublabel="Auto-synced to Placed status" icon={CheckCircle2} accent="emerald" />
        <StatCard label="Average / Highest Package" value={formatInrLpa(summary.avg, settings.currencySymbol)} sublabel={`Highest: ${formatInrLpa(summary.max, settings.currencySymbol)}`} icon={TrendingUp} accent="teal" />
        <StatCard label="Duplicate Flags" value={summary.duplicates} sublabel="Multi-offer policy alerts" icon={AlertTriangle} accent="amber" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student, drive, role, ref ID..." className="h-8 pl-8 text-xs" />
        </div>
        <Select className="h-8 w-40 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          {['Extended', 'Accepted', 'Declined', 'Revoked', 'On Hold'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Button variant={showArchived ? 'teal' : 'outline'} size="xs" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Viewing Archived' : 'Show Archived'}
        </Button>
      </div>

      <DataTable data={filtered} columns={columns} />

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Offer — ${editing.refId}` : 'Record Placement Offer'}
        subtitle="Simulated local offer record — not an official employment contract."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit}>{editing ? 'Save Changes' : 'Record Offer'}</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Student" required>
            <Select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              {students.filter((s) => !s.archived).map((s) => (
                <option key={s.id} value={s.id}>{s.studentAlias} ({s.rollNumber})</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Company Drive" required>
            <Select value={form.driveId} onChange={(e) => setForm({ ...form, driveId: e.target.value })}>
              {drives.filter((d) => !d.archived).map((d) => (
                <option key={d.id} value={d.id}>{d.company}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Role" required error={errors.role}>
            <Input list="offer-roles" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
            <datalist id="offer-roles">
              {ROLE_OPTIONS.map((r) => <option key={r} value={r} />)}
            </datalist>
          </FormField>
          <FormField label="Package Label (INR)" required error={errors.packageLabel} hint="e.g., ₹8.5 LPA">
            <Input value={form.packageLabel} onChange={(e) => setForm({ ...form, packageLabel: e.target.value })} />
          </FormField>
          <FormField label="Offer Status" required>
            <Select value={form.offerStatus} onChange={(e) => setForm({ ...form, offerStatus: e.target.value as OfferStatus })}>
              <option value="Extended">Extended</option>
              <option value="Accepted">Accepted</option>
              <option value="On Hold">On Hold</option>
              <option value="Declined">Declined</option>
              <option value="Revoked">Revoked</option>
            </Select>
          </FormField>
          <FormField label="Acceptance Date">
            <Input type="date" value={form.acceptanceDate} onChange={(e) => setForm({ ...form, acceptanceDate: e.target.value })} />
          </FormField>
          <FormField label="Notes" className="sm:col-span-2">
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
