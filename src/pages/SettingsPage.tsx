import React, { useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  ShieldAlert,
  Building2,
  SlidersHorizontal,
  Database,
  History,
  Users,
} from 'lucide-react';
import { useCampusStore } from '@/store/useCampusStore';
import { useToastStore } from '@/store/useToastStore';
import { exportJsonBackup } from '@/lib/exports';
import { formatDate, hasPermission } from '@/lib/utils';
import { ROLE_DEFINITIONS, type RoleId } from '@/types/models';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  FormField,
  Input,
  PageHeader,
  Select,
} from '@/components/ui/primitives';

export function SettingsPage() {
  const {
    settings,
    activity,
    activeRole,
    updateSettings,
    restoreFromBackup,
    resetDemoData,
    getBackupPayload,
  } = useCampusStore();
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<'profile' | 'policies' | 'roles' | 'data' | 'activity'>('profile');
  const [resetOpen, setResetOpen] = useState(false);

  const [profileForm, setProfileForm] = useState({
    instituteName: settings.instituteName,
    campusLocation: settings.campusLocation,
    placementOfficerName: settings.placementOfficerName,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    academicYear: settings.academicYear,
    operatingHours: settings.operatingHours,
    dateFormat: settings.dateFormat,
    currencySymbol: settings.currencySymbol,
    theme: settings.theme,
  });

  const [policyForm, setPolicyForm] = useState({
    defaultMinCgpa: String(settings.policies.defaultMinCgpa),
    maxOffersPerStudent: String(settings.policies.maxOffersPerStudent),
    allowDuplicateActiveOffers: settings.policies.allowDuplicateActiveOffers,
    requireRuleOverrideNote: settings.policies.requireRuleOverrideNote,
    interviewSlotMinutes: String(settings.policies.interviewSlotMinutes),
    branches: settings.branches.join(', '),
    programmes: settings.programmes.join(', '),
  });

  const canEdit = hasPermission(activeRole, 'settings', 'edit');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(profileForm);
    pushToast({ variant: 'success', title: 'Institute profile saved', description: 'Printouts and date displays updated immediately.' });
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      branches: policyForm.branches.split(',').map((s) => s.trim()).filter(Boolean),
      programmes: policyForm.programmes.split(',').map((s) => s.trim()).filter(Boolean),
      policies: {
        defaultMinCgpa: Math.min(10, Math.max(0, Number(policyForm.defaultMinCgpa) || 6.5)),
        maxOffersPerStudent: Math.min(5, Math.max(1, Number(policyForm.maxOffersPerStudent) || 1)),
        allowDuplicateActiveOffers: policyForm.allowDuplicateActiveOffers,
        requireRuleOverrideNote: policyForm.requireRuleOverrideNote,
        interviewSlotMinutes: Math.max(15, Number(policyForm.interviewSlotMinutes) || 45),
      },
    });
    pushToast({ variant: 'success', title: 'Policies & dictionaries saved' });
  };

  const handleExportBackup = () => {
    exportJsonBackup(`leo-campushire-backup-${new Date().toISOString().slice(0, 10)}.json`, getBackupPayload());
    pushToast({ variant: 'success', title: 'JSON backup downloaded' });
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = restoreFromBackup(parsed);
      if (!res.ok) {
        pushToast({ variant: 'error', title: 'Restore failed', description: res.error });
      } else {
        pushToast({ variant: 'success', title: 'Backup restored successfully' });
      }
    } catch {
      pushToast({ variant: 'error', title: 'Invalid JSON file', description: 'Could not parse backup file.' });
    }
    e.target.value = '';
  };

  const tabs = [
    { id: 'profile', label: 'Institute Profile', icon: Building2 },
    { id: 'policies', label: 'Rules & Dictionaries', icon: SlidersHorizontal },
    { id: 'roles', label: 'Roles Matrix (Demo)', icon: Users },
    { id: 'data', label: 'Backup & Reset', icon: Database },
    { id: 'activity', label: 'Activity History', icon: History },
  ] as const;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Administration"
        description="Configure institute profile (used on printable reports), eligibility defaults, demo permissions, and local backups."
        badge={!canEdit ? <Badge tone="amber">Read-Only Persona</Badge> : undefined}
      />

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active ? 'bg-royal-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'profile' && (
        <Card className="p-5">
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Institute Name" className="sm:col-span-2">
              <Input disabled={!canEdit} value={profileForm.instituteName} onChange={(e) => setProfileForm({ ...profileForm, instituteName: e.target.value })} />
            </FormField>
            <FormField label="Campus Location">
              <Input disabled={!canEdit} value={profileForm.campusLocation} onChange={(e) => setProfileForm({ ...profileForm, campusLocation: e.target.value })} />
            </FormField>
            <FormField label="Placement Officer Name">
              <Input disabled={!canEdit} value={profileForm.placementOfficerName} onChange={(e) => setProfileForm({ ...profileForm, placementOfficerName: e.target.value })} />
            </FormField>
            <FormField label="Demo Contact Email">
              <Input disabled={!canEdit} value={profileForm.contactEmail} onChange={(e) => setProfileForm({ ...profileForm, contactEmail: e.target.value })} />
            </FormField>
            <FormField label="Demo Contact Phone">
              <Input disabled={!canEdit} value={profileForm.contactPhone} onChange={(e) => setProfileForm({ ...profileForm, contactPhone: e.target.value })} />
            </FormField>
            <FormField label="Academic Year">
              <Input disabled={!canEdit} value={profileForm.academicYear} onChange={(e) => setProfileForm({ ...profileForm, academicYear: e.target.value })} />
            </FormField>
            <FormField label="Operating Hours">
              <Input disabled={!canEdit} value={profileForm.operatingHours} onChange={(e) => setProfileForm({ ...profileForm, operatingHours: e.target.value })} />
            </FormField>
            <FormField label="Date Display Format">
              <Select disabled={!canEdit} value={profileForm.dateFormat} onChange={(e) => setProfileForm({ ...profileForm, dateFormat: e.target.value as typeof profileForm.dateFormat })}>
                <option value="DD/MM/YYYY">DD/MM/YYYY (Indian Standard)</option>
                <option value="DD MMM YYYY">DD MMM YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
              </Select>
            </FormField>
            <FormField label="Appearance Theme">
              <Select disabled={!canEdit} value={profileForm.theme} onChange={(e) => setProfileForm({ ...profileForm, theme: e.target.value as 'light' | 'dark' })}>
                <option value="light">Light Theme</option>
                <option value="dark">Dark Theme</option>
              </Select>
            </FormField>
            {canEdit && (
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" variant="primary"><Save className="h-3.5 w-3.5" /> Save Profile</Button>
              </div>
            )}
          </form>
        </Card>
      )}

      {tab === 'policies' && (
        <Card className="p-5">
          <form onSubmit={handleSavePolicies} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Default Minimum CGPA">
              <Input disabled={!canEdit} type="number" step="0.1" min="0" max="10" value={policyForm.defaultMinCgpa} onChange={(e) => setPolicyForm({ ...policyForm, defaultMinCgpa: e.target.value })} />
            </FormField>
            <FormField label="Max Active Offers Per Student">
              <Input disabled={!canEdit} type="number" min="1" max="5" value={policyForm.maxOffersPerStudent} onChange={(e) => setPolicyForm({ ...policyForm, maxOffersPerStudent: e.target.value })} />
            </FormField>
            <FormField label="Default Interview Slot (minutes)">
              <Input disabled={!canEdit} type="number" min="15" step="5" value={policyForm.interviewSlotMinutes} onChange={(e) => setPolicyForm({ ...policyForm, interviewSlotMinutes: e.target.value })} />
            </FormField>
            <FormField label="Branches Dictionary" hint="Comma-separated">
              <Input disabled={!canEdit} value={policyForm.branches} onChange={(e) => setPolicyForm({ ...policyForm, branches: e.target.value })} />
            </FormField>
            <FormField label="Programmes Dictionary" hint="Comma-separated" className="sm:col-span-2">
              <Input disabled={!canEdit} value={policyForm.programmes} onChange={(e) => setPolicyForm({ ...policyForm, programmes: e.target.value })} />
            </FormField>
            <div className="sm:col-span-2 space-y-2 text-xs">
              <label className="flex items-center gap-2">
                <input disabled={!canEdit} type="checkbox" checked={policyForm.requireRuleOverrideNote} onChange={(e) => setPolicyForm({ ...policyForm, requireRuleOverrideNote: e.target.checked })} />
                Require documented coordinator note for eligibility rule overrides
              </label>
              <label className="flex items-center gap-2">
                <input disabled={!canEdit} type="checkbox" checked={policyForm.allowDuplicateActiveOffers} onChange={(e) => setPolicyForm({ ...policyForm, allowDuplicateActiveOffers: e.target.checked })} />
                Allow duplicate active offers without warning badge
              </label>
            </div>
            {canEdit && (
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" variant="primary"><Save className="h-3.5 w-3.5" /> Save Policies</Button>
              </div>
            )}
          </form>
        </Card>
      )}

      {tab === 'roles' && (
        <Card className="p-5 space-y-3">
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Frontend Demo Permissions Only:</strong> Role switching controls UI visibility and simulated action buttons locally. It is not production authentication or server-enforced security.
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-950">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Persona</th>
                  <th className="px-3 py-2 text-left font-semibold">Students</th>
                  <th className="px-3 py-2 text-left font-semibold">Drives</th>
                  <th className="px-3 py-2 text-left font-semibold">Registrations</th>
                  <th className="px-3 py-2 text-left font-semibold">Interviews</th>
                  <th className="px-3 py-2 text-left font-semibold">Training</th>
                  <th className="px-3 py-2 text-left font-semibold">Offers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(Object.keys(ROLE_DEFINITIONS) as RoleId[]).map((rId) => {
                  const def = ROLE_DEFINITIONS[rId];
                  return (
                    <tr key={rId}>
                      <td className="px-3 py-2 font-semibold">{def.label}</td>
                      {(['students', 'drives', 'registrations', 'interviews', 'training', 'offers'] as const).map((m) => (
                        <td key={m} className="px-3 py-2 text-[10px] text-slate-600 dark:text-slate-400">
                          {def.permissions[m].length > 0 ? def.permissions[m].join(', ') : '—'}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-4 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Export JSON Backup</h3>
              <p className="mt-1 text-xs text-slate-500">Download a complete schema-versioned snapshot of all local records and settings.</p>
            </div>
            <Button variant="primary" size="sm" className="mt-4" onClick={handleExportBackup}>
              <Download className="h-3.5 w-3.5" /> Download Backup
            </Button>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Restore JSON Backup</h3>
              <p className="mt-1 text-xs text-slate-500">Validate and restore a previously exported LEO CampusHire JSON backup file.</p>
            </div>
            <label className="mt-4 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <Upload className="h-3.5 w-3.5" /> Choose JSON File
              <input type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
            </label>
          </Card>

          <Card className="p-4 border-rose-200 dark:border-rose-900 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-rose-700 dark:text-rose-400">Reset Demo Data</h3>
              <p className="mt-1 text-xs text-slate-500">Restore the initial interconnected Tamil Nadu demo dataset. All local edits will be replaced.</p>
            </div>
            <Button variant="danger" size="sm" className="mt-4" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset to Seed
            </Button>
          </Card>
        </div>
      )}

      {tab === 'activity' && (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Append-Only Activity History ({activity.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[500px] overflow-y-auto">
            {activity.map((act) => (
              <div key={act.id} className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="blue">{act.module}</Badge>
                    <span className="font-semibold text-slate-900 dark:text-white">{act.action}</span>
                    <span className="font-mono text-[10px] text-slate-400">{act.entityRefId}</span>
                  </div>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">{act.summary}</p>
                </div>
                <div className="text-[11px] text-slate-400 whitespace-nowrap">
                  {act.actorName} · {formatDate(act.timestamp, settings.dateFormat)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset All Demo Data?"
        message="This will wipe local changes in your browser and restore the initial fictional seed records for LEO CampusHire."
        confirmLabel="Reset Demo Data"
        danger
        onConfirm={() => {
          resetDemoData();
          pushToast({ variant: 'info', title: 'Demo data reset to initial seed' });
        }}
      />
    </div>
  );
}
