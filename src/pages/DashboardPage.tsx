import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  ClipboardCheck,
  CalendarClock,
  Award,
  GraduationCap,
  ArrowRight,
  Plus,
  Building2,
  AlertTriangle,
  CalendarDays,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { useCampusStore } from '@/store/useCampusStore';
import { computeBranchPlacementBreakdown, computeDashboardMetrics } from '@/lib/calculations';
import { formatDate, formatTimeRange, hasPermission, isToday } from '@/lib/utils';
import { Badge, Button, Card, PageHeader, Select, StatCard, statusTone } from '@/components/ui/primitives';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    students,
    drives,
    registrations,
    interviews,
    training,
    offers,
    activity,
    settings,
    activeRole,
  } = useCampusStore();

  const [branchFilter, setBranchFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState<'all' | '30d' | '90d'>('all');

  const { dateFrom, dateTo } = useMemo(() => {
    if (dateRange === 'all') return { dateFrom: undefined, dateTo: undefined };
    const end = new Date('2026-12-25T23:59:59');
    const start = new Date(end);
    start.setDate(start.getDate() - (dateRange === '30d' ? 30 : 90));
    return {
      dateFrom: start.toISOString().slice(0, 10),
      dateTo: end.toISOString().slice(0, 10),
    };
  }, [dateRange]);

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
        dateFrom,
        dateTo,
      }),
    [students, drives, registrations, interviews, training, offers, branchFilter, dateFrom, dateTo]
  );

  const branchData = useMemo(
    () =>
      computeBranchPlacementBreakdown(
        students.filter((s) => branchFilter === 'ALL' || s.branch === branchFilter),
        offers
      ),
    [students, offers, branchFilter]
  );

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const driveMap = useMemo(() => Object.fromEntries(drives.map((d) => [d.id, d])), [drives]);

  const upcomingDrives = useMemo(
    () =>
      drives
        .filter((d) => !d.archived && !['Completed', 'Cancelled', 'Archived'].includes(d.status))
        .sort((a, b) => a.driveStartDate.localeCompare(b.driveStartDate))
        .slice(0, 5),
    [drives]
  );

  const todayAndNextInterviews = useMemo(
    () =>
      interviews
        .filter((i) => !i.archived && i.outcome !== 'Cancelled')
        .sort((a, b) => a.slotStart.localeCompare(b.slotStart))
        .filter((i) => i.slotStart.slice(0, 10) >= '2026-12-25')
        .slice(0, 5),
    [interviews]
  );

  const pendingReviews = useMemo(
    () => registrations.filter((r) => !r.archived && r.status === 'Under Review'),
    [registrations]
  );

  const duplicateOffers = useMemo(
    () => offers.filter((o) => !o.archived && o.duplicateFlag && o.offerStatus !== 'Revoked'),
    [offers]
  );

  const canCreateDrive = hasPermission(activeRole, 'drives', 'create');
  const canCreateStudent = hasPermission(activeRole, 'students', 'create');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Placement Command Center"
        description={`Real-time operational overview computed from local stored records · ${settings.instituteName}`}
        badge={
          <Badge tone="teal">
            <TrendingUp className="h-3 w-3" /> AY {settings.academicYear}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter dashboard by branch"
              className="w-36"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
            >
              <option value="ALL">All Branches</option>
              {settings.branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter dashboard by date range"
              className="w-36"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as 'all' | '30d' | '90d')}
            >
              <option value="all">All Dates</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </Select>
            {canCreateDrive && (
              <Button variant="primary" size="sm" onClick={() => navigate('/drives?new=1')}>
                <Plus className="h-3.5 w-3.5" />
                New Drive
              </Button>
            )}
            {canCreateStudent && (
              <Button variant="teal" size="sm" onClick={() => navigate('/students?new=1')}>
                <Plus className="h-3.5 w-3.5" />
                Add Student
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Eligible-by-Rules"
          value={metrics.eligibleByRulesStudents}
          sublabel={`of ${metrics.totalActiveStudents} active students`}
          icon={Users}
          accent="royal"
          onClick={() => navigate('/students')}
        />
        <StatCard
          label="Registrations"
          value={metrics.totalRegistrations}
          sublabel={`${metrics.shortlistedCount} shortlisted / selected`}
          icon={ClipboardCheck}
          accent="indigo"
          onClick={() => navigate('/registrations')}
        />
        <StatCard
          label="Interview Slots"
          value={metrics.interviewSlotsTotal}
          sublabel={`${metrics.interviewsCompleted} completed`}
          icon={CalendarClock}
          accent="teal"
          onClick={() => navigate('/interviews')}
        />
        <StatCard
          label="Offers Recorded"
          value={metrics.offersRecorded}
          sublabel={`${metrics.offersAccepted} accepted · Avg ${settings.currencySymbol}${metrics.averagePackageLpa || 0} LPA`}
          icon={Award}
          accent="emerald"
          onClick={() => navigate('/offers')}
        />
        <StatCard
          label="Training Progress"
          value={`${metrics.trainingCompletionRate}%`}
          sublabel={`${metrics.trainingCompletedCount} / ${metrics.trainingTotal} completed`}
          icon={GraduationCap}
          accent="amber"
          onClick={() => navigate('/training')}
        />
      </div>

      {/* Actionable Alerts */}
      {(pendingReviews.length > 0 || duplicateOffers.length > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {pendingReviews.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 dark:border-amber-800/60 dark:bg-amber-950/30">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    {pendingReviews.length} Registration(s) Pending Coordinator Review
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300/80">
                    Inspect transparent rule checks and record waiver/approval decisions.
                  </p>
                </div>
              </div>
              <Button variant="outline" size="xs" onClick={() => navigate('/registrations?status=Under%20Review')}>
                Review
              </Button>
            </div>
          )}
          {duplicateOffers.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 dark:border-rose-800/60 dark:bg-rose-950/30">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div>
                  <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                    {duplicateOffers.length} Duplicate Active Offer(s) Flagged
                  </p>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300/80">
                    Review multi-offer policy before confirming acceptance.
                  </p>
                </div>
              </div>
              <Button variant="outline" size="xs" onClick={() => navigate('/offers')}>
                Inspect
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Charts Row: Placement Funnel + Branch Placement */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Placement Conversion Funnel
              </h2>
              <p className="text-xs text-slate-500">
                Eligible-by-rules → Registered → Shortlisted → Interviewed → Offers → Accepted
              </p>
            </div>
            <Button variant="ghost" size="xs" onClick={() => navigate('/reports')}>
              Full Reports <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.funnel} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={52}>
                  {metrics.funnel.map((entry) => (
                    <Cell key={entry.stage} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Branch-wise Placement Status
              </h2>
              <p className="text-xs text-slate-500">Active cohort vs placed students</p>
            </div>
            <Badge tone="blue">Highest {settings.currencySymbol}{metrics.highestPackageLpa} LPA</Badge>
          </div>
          {branchData.length === 0 ? (
            <p className="py-16 text-center text-xs text-slate-500">No branch data matches current filter.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={branchData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="branch" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 12 }} />
                  <Bar dataKey="total" name="Active Students" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="placed" name="Placed / Extended" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Upcoming Drives Calendar List + Today's Interviews + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              <CalendarDays className="h-4 w-4 text-teal-600" />
              Drive Calendar (Upcoming)
            </h2>
            <Button variant="ghost" size="xs" onClick={() => navigate('/drives')}>
              Calendar
            </Button>
          </div>
          {upcomingDrives.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No upcoming drives scheduled.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingDrives.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => navigate(`/drives?search=${encodeURIComponent(d.refId)}`)}
                  className="flex w-full items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-left transition-colors hover:border-royal-200 hover:bg-royal-50/40 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-royal-800 cursor-pointer"
                >
                  <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-md bg-royal-600 py-1 text-white">
                    <span className="text-[10px] font-medium uppercase">
                      {new Date(`${d.driveStartDate}T00:00:00`).toLocaleString('en-IN', { month: 'short' })}
                    </span>
                    <span className="text-sm font-extrabold leading-none">
                      {d.driveStartDate.slice(8, 10)}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {d.company}
                      </span>
                      <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {d.openings} openings · {d.packageLabel}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Cutoff: {formatDate(d.applicationCutoff, settings.dateFormat)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              <CalendarClock className="h-4 w-4 text-royal-600" />
              Today & Upcoming Slots
            </h2>
            <Button variant="ghost" size="xs" onClick={() => navigate('/interviews')}>
              Schedule
            </Button>
          </div>
          {todayAndNextInterviews.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No upcoming interview slots.</p>
          ) : (
            <div className="space-y-2">
              {todayAndNextInterviews.map((slot) => {
                const stu = studentMap[slot.candidateId];
                const drv = driveMap[slot.driveId];
                const today = isToday(slot.slotStart);
                return (
                  <div
                    key={slot.id}
                    className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {stu?.studentAlias ?? 'Candidate'}
                      </span>
                      <div className="flex items-center gap-1">
                        {today && <Badge tone="teal">Today</Badge>}
                        <Badge tone={statusTone(slot.outcome)}>{slot.outcome}</Badge>
                      </div>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {slot.roundType} · {drv?.company ?? 'Drive'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {formatDate(slot.slotStart, settings.dateFormat)} · {formatTimeRange(slot.slotStart, slot.slotEnd)} · {slot.panelLabel}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              <Building2 className="h-4 w-4 text-slate-500" />
              Recent Activity Ledger
            </h2>
            <Badge tone="slate">{activity.length} events</Badge>
          </div>
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {activity.slice(0, 8).map((act) => (
              <div key={act.id} className="border-l-2 border-royal-400 pl-3 py-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-900 dark:text-white">
                    {act.action}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{act.entityRefId}</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">{act.summary}</p>
                <p className="text-[10px] text-slate-400">
                  {act.actorName} · {formatDate(act.timestamp, settings.dateFormat)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
