import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer, Users, ClipboardCheck, CalendarClock, Award, GraduationCap } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { computeBranchPlacementBreakdown, computeDashboardMetrics } from '@/lib/calculations';
import { exportToCsv, exportToExcel, openPrintableReport } from '@/lib/exports';
import { formatInrLpa, hasPermission } from '@/lib/utils';
import { Badge, Button, Card, Input, PageHeader, Select, StatCard } from '@/components/ui/primitives';

const PIE_COLORS = ['#1d4ed8', '#0d9488', '#f59e0b', '#e11d48', '#64748b'];

export function ReportsPage() {
  const { students, drives, registrations, interviews, training, offers, settings, activeRole } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [branchFilter, setBranchFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const canExport = hasPermission(activeRole, 'reports', 'export');

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        students,
        drives,
        registrations,
        interviews,
        training,
        offers,
        branchFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    [students, drives, registrations, interviews, training, offers, branchFilter, dateFrom, dateTo]
  );

  const branchBreakdown = useMemo(
    () =>
      computeBranchPlacementBreakdown(
        students.filter((s) => branchFilter === 'ALL' || s.branch === branchFilter),
        offers
      ),
    [students, offers, branchFilter]
  );

  const offerStatusDist = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of offers) {
      if (o.archived) continue;
      if (branchFilter !== 'ALL') {
        const st = students.find((s) => s.id === o.studentId);
        if (!st || st.branch !== branchFilter) continue;
      }
      counts.set(o.offerStatus, (counts.get(o.offerStatus) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [offers, students, branchFilter]);

  const handleExport = (type: 'csv' | 'xlsx' | 'print') => {
    const headers = ['Branch', 'Active Students', 'Placed / Extended', 'Offers Recorded', 'Placement Rate (%)', 'Avg Package (LPA)'];
    const rows = branchBreakdown.map((b) => [b.branch, b.total, b.placed, b.offers, b.rate, b.avgLpa]);
    const subtitle = `Branch: ${branchFilter === 'ALL' ? 'All Branches' : branchFilter}${dateFrom || dateTo ? ` · Range: ${dateFrom || 'Start'} to ${dateTo || 'Latest'}` : ''}`;

    if (type === 'csv') {
      exportToCsv('leo-campushire-cohort-report.csv', headers, rows);
      pushToast({ variant: 'success', title: 'CSV report exported' });
    } else if (type === 'xlsx') {
      exportToExcel('leo-campushire-cohort-report.xlsx', 'Cohort Summary', headers, rows);
      pushToast({ variant: 'success', title: 'Excel report exported' });
    } else {
      openPrintableReport({
        title: 'Campus Placement Cohort Report',
        subtitle,
        settings,
        summaryItems: [
          { label: 'Eligible-by-Rules', value: String(metrics.eligibleByRulesStudents) },
          { label: 'Registrations', value: String(metrics.totalRegistrations) },
          { label: 'Interview Slots', value: String(metrics.interviewSlotsTotal) },
          { label: 'Offers Recorded', value: String(metrics.offersRecorded) },
          { label: 'Training Completion', value: `${metrics.trainingCompletionRate}%` },
        ],
        headers,
        rows,
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Report Center"
        description="Cohort analytics computed live from stored records. Charts and exports always reflect the exact same active filters."
        badge={<Badge tone="teal">AY {settings.academicYear}</Badge>}
        actions={
          canExport ? (
            <>
              <Button variant="outline" size="sm" onClick={() => handleExport('print')}>
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
              <Button variant="primary" size="sm" onClick={() => handleExport('xlsx')}>
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
              </Button>
            </>
          ) : undefined
        }
      />

      {/* Shared Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-500">Branch</label>
          <Select className="h-8 w-40 text-xs" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
            <option value="ALL">All Branches</option>
            {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-500">From Date</label>
          <Input type="date" className="h-8 w-40 text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-500">To Date</label>
          <Input type="date" className="h-8 w-40 text-xs" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        {(branchFilter !== 'ALL' || dateFrom || dateTo) && (
          <Button variant="ghost" size="xs" onClick={() => { setBranchFilter('ALL'); setDateFrom(''); setDateTo(''); }}>
            Clear Filters
          </Button>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Eligible-by-Rules" value={metrics.eligibleByRulesStudents} sublabel={`${metrics.totalActiveStudents} active`} icon={Users} accent="royal" />
        <StatCard label="Registrations" value={metrics.totalRegistrations} sublabel={`${metrics.shortlistedCount} shortlisted`} icon={ClipboardCheck} accent="indigo" />
        <StatCard label="Interview Slots" value={metrics.interviewSlotsTotal} sublabel={`${metrics.interviewsCompleted} completed`} icon={CalendarClock} accent="teal" />
        <StatCard label="Offers Recorded" value={metrics.offersRecorded} sublabel={`Avg ${formatInrLpa(metrics.averagePackageLpa, settings.currencySymbol)}`} icon={Award} accent="emerald" />
        <StatCard label="Training Progress" value={`${metrics.trainingCompletionRate}%`} sublabel={`${metrics.trainingCompletedCount}/${metrics.trainingTotal} completed`} icon={GraduationCap} accent="amber" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="p-4 lg:col-span-7">
          <h2 className="mb-1 font-display text-sm font-bold text-slate-900 dark:text-white">
            Placement Funnel (Filtered Cohort)
          </h2>
          <p className="mb-3 text-xs text-slate-500">Conversion across placement workflow stages</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.funnel} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={52}>
                  {metrics.funnel.map((entry) => <Cell key={entry.stage} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 lg:col-span-5">
          <h2 className="mb-1 font-display text-sm font-bold text-slate-900 dark:text-white">
            Offer Status Distribution
          </h2>
          <p className="mb-3 text-xs text-slate-500">Breakdown of recorded offers by status</p>
          {offerStatusDist.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">No offers match current filter.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={offerStatusDist} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={3} label>
                    {offerStatusDist.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Detailed Branch Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Branch-wise Placement Summary Table
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-950/60">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-500">Branch</th>
                <th className="px-4 py-2.5 text-right font-semibold text-slate-500">Active Students</th>
                <th className="px-4 py-2.5 text-right font-semibold text-slate-500">Placed / Extended</th>
                <th className="px-4 py-2.5 text-right font-semibold text-slate-500">Offers Recorded</th>
                <th className="px-4 py-2.5 text-right font-semibold text-slate-500">Placement Rate</th>
                <th className="px-4 py-2.5 text-right font-semibold text-slate-500">Avg Package</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {branchBreakdown.map((b) => (
                <tr key={b.branch}>
                  <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{b.branch}</td>
                  <td className="px-4 py-2.5 text-right">{b.total}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-teal-700 dark:text-teal-400">{b.placed}</td>
                  <td className="px-4 py-2.5 text-right">{b.offers}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Badge tone={b.rate >= 40 ? 'green' : b.rate > 0 ? 'blue' : 'slate'}>{b.rate}%</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium">
                    {formatInrLpa(b.avgLpa, settings.currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
