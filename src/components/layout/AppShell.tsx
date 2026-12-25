import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  ClipboardCheck,
  CalendarClock,
  GraduationCap,
  Award,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  UserCog,
  ShieldAlert,
  ChevronDown,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Badge, Button } from '@/components/ui/primitives';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { ROLE_DEFINITIONS, type ModuleKey, type RoleId } from '@/types/models';
import { cn, hasPermission } from '@/lib/utils';

interface NavGroup {
  label: string;
  items: Array<{
    key: ModuleKey;
    label: string;
    to: string;
    icon: React.ElementType;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', to: '/', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Placement Operations',
    items: [
      { key: 'students', label: 'Student Profiles', to: '/students', icon: Users },
      { key: 'drives', label: 'Companies & Drives', to: '/drives', icon: Building2 },
      { key: 'registrations', label: 'Registration & Shortlists', to: '/registrations', icon: ClipboardCheck },
      { key: 'interviews', label: 'Interview Rounds', to: '/interviews', icon: CalendarClock },
    ],
  },
  {
    label: 'Readiness & Outcomes',
    items: [
      { key: 'training', label: 'Training & Assessments', to: '/training', icon: GraduationCap },
      { key: 'offers', label: 'Offers & Reports', to: '/offers', icon: Award },
      { key: 'reports', label: 'Report Center', to: '/reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Administration',
    items: [
      { key: 'settings', label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/students': 'Student Profiles',
  '/drives': 'Companies & Drives',
  '/registrations': 'Registration & Shortlists',
  '/interviews': 'Interview Rounds',
  '/training': 'Training & Assessments',
  '/offers': 'Offers & Reports',
  '/reports': 'Report Center',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const {
    activeRole,
    setActiveRole,
    settings,
    toggleTheme,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    students,
    drives,
    registrations,
    interviews,
    offers,
  } = useCampusStore();

  const roleDef = ROLE_DEFINITIONS[activeRole];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ type: string; refId: string; title: string; subtitle: string; to: string }> = [];

    for (const s of students) {
      if (s.archived) continue;
      if (
        s.studentAlias.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.refId.toLowerCase().includes(q) ||
        s.branch.toLowerCase().includes(q)
      ) {
        results.push({
          type: 'Student',
          refId: s.refId,
          title: s.studentAlias,
          subtitle: `${s.rollNumber} · ${s.programme} ${s.branch}`,
          to: `/students?search=${encodeURIComponent(s.refId)}`,
        });
      }
    }

    for (const d of drives) {
      if (d.archived) continue;
      if (
        d.company.toLowerCase().includes(q) ||
        d.refId.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q)
      ) {
        results.push({
          type: 'Drive',
          refId: d.refId,
          title: d.company,
          subtitle: `${d.openings} openings · ${d.status}`,
          to: `/drives?search=${encodeURIComponent(d.refId)}`,
        });
      }
    }

    for (const r of registrations) {
      if (r.archived) continue;
      if (r.refId.toLowerCase().includes(q)) {
        results.push({
          type: 'Registration',
          refId: r.refId,
          title: r.refId,
          subtitle: `${r.round} · ${r.status}`,
          to: `/registrations?search=${encodeURIComponent(r.refId)}`,
        });
      }
    }

    for (const i of interviews) {
      if (i.archived) continue;
      if (i.refId.toLowerCase().includes(q) || i.panelLabel.toLowerCase().includes(q)) {
        results.push({
          type: 'Interview',
          refId: i.refId,
          title: `${i.roundType} (${i.refId})`,
          subtitle: `${i.panelLabel} · ${i.outcome}`,
          to: `/interviews?search=${encodeURIComponent(i.refId)}`,
        });
      }
    }

    for (const o of offers) {
      if (o.archived) continue;
      if (o.refId.toLowerCase().includes(q) || o.role.toLowerCase().includes(q)) {
        results.push({
          type: 'Offer',
          refId: o.refId,
          title: `${o.role} (${o.refId})`,
          subtitle: `${o.packageLabel} · ${o.offerStatus}`,
          to: `/offers?search=${encodeURIComponent(o.refId)}`,
        });
      }
    }

    return results.slice(0, 8);
  }, [searchQuery, students, drives, registrations, interviews, offers]);

  const currentLabel = ROUTE_LABELS[location.pathname] ?? 'Workspace';

  const handleRoleSwitch = (nextRole: RoleId) => {
    setActiveRole(nextRole);
    setRoleOpen(false);
    pushToast({
      variant: 'info',
      title: `Switched persona: ${ROLE_DEFINITIONS[nextRole].label}`,
      description: 'Simulated frontend permissions updated.',
    });
  };

  const SidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-royal-900 text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo compact={!isMobile && collapsed} inverted />
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1 text-blue-200 hover:bg-white/10 lg:flex cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) =>
            hasPermission(activeRole, item.key, 'view')
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {(isMobile || !collapsed) && (
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300/80">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => isMobile && setMobileOpen(false)}
                      title={!isMobile && collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-teal-500/20 text-white ring-1 ring-inset ring-teal-400/40'
                            : 'text-blue-100/85 hover:bg-white/10 hover:text-white',
                          !isMobile && collapsed && 'justify-center px-0'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(isMobile || !collapsed) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-3 py-3">
        {isMobile || !collapsed ? (
          <div className="rounded-lg bg-white/5 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-teal-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>LOCAL DEMO MODE</span>
            </div>
            <p className="mt-0.5 text-[10px] leading-snug text-blue-200/80">
              Fictional records stored in browser LocalStorage.
            </p>
            <div className="mt-2 border-t border-white/10 pt-1.5 text-[10px] text-blue-200/70">
              Powered by <span className="font-semibold text-white">Legendary One</span>
            </div>
          </div>
        ) : (
          <div className="text-center text-[10px] font-bold text-teal-300" title="Powered by Legendary One">
            LO
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-all duration-200 lg:block no-print',
          collapsed ? 'w-[68px]' : 'w-[248px]'
        )}
      >
        {SidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="w-[260px] max-w-[85vw] shadow-2xl">{SidebarContent(true)}</div>
          <div className="flex-1 bg-slate-950/50 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="no-print z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden min-w-0 sm:block">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">{settings.instituteName}</span>
                <span>/</span>
                <span className="font-semibold text-royal-700 dark:text-teal-400 whitespace-nowrap">
                  {currentLabel}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">
                AY {settings.academicYear} · {settings.campusLocation}
              </div>
            </div>
          </div>

          {/* Global Actionable Search */}
          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search students, drives, ref IDs..."
              aria-label="Global search"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-royal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {searchOpen && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-10 z-40 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-500">
                    No matching records for &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {searchResults.map((res) => (
                      <li key={`${res.type}-${res.refId}`}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            navigate(res.to);
                            setSearchQuery('');
                            setSearchOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {res.title}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">{res.subtitle}</div>
                          </div>
                          <Badge tone={res.type === 'Drive' ? 'teal' : 'blue'}>{res.type}</Badge>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setRoleOpen(false);
                }}
                aria-label="Open notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <Button variant="ghost" size="xs" onClick={markAllNotificationsRead}>
                        Mark all read
                      </Button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">All caught up.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.linkTo);
                          }}
                          className={cn(
                            'block w-full px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer',
                            !n.read && 'bg-blue-50/50 dark:bg-blue-950/30'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white">
                              {n.title}
                            </span>
                            {!n.read && <span className="h-2 w-2 rounded-full bg-royal-600" />}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Role Switcher / Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label="Switch demo role"
                className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-left hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 cursor-pointer"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-royal-600 text-[10px] font-bold text-white">
                  <UserCog className="h-3.5 w-3.5" />
                </div>
                <div className="hidden leading-tight sm:block">
                  <div className="text-[11px] font-semibold text-slate-900 dark:text-white">
                    {roleDef.label}
                  </div>
                  <div className="text-[10px] text-slate-500">Demo Persona</div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {roleOpen && (
                <div className="absolute right-0 top-11 z-40 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-200 bg-amber-50/70 px-3.5 py-2 dark:border-slate-800 dark:bg-amber-950/30">
                    <p className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                      SIMULATED ROLE SWITCHER (FRONTEND DEMO ONLY)
                    </p>
                    <p className="text-[10px] text-amber-700/80 dark:text-amber-400/80">
                      Demonstrates visibility & action permissions — not production security.
                    </p>
                  </div>
                  <div className="p-1.5">
                    {(Object.keys(ROLE_DEFINITIONS) as RoleId[]).map((rId) => {
                      const def = ROLE_DEFINITIONS[rId];
                      const active = rId === activeRole;
                      return (
                        <button
                          key={rId}
                          type="button"
                          onClick={() => handleRoleSwitch(rId)}
                          className={cn(
                            'flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                            active
                              ? 'bg-royal-50 text-royal-900 dark:bg-royal-950/70 dark:text-white'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">{def.label}</span>
                            {active && <Badge tone="teal">Active</Badge>}
                          </div>
                          <span className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                            {def.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
