import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { InstituteSettings, ModuleKey, PermissionAction, RoleId } from '@/types/models';
import { ROLE_DEFINITIONS } from '@/types/models';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}-${ts}${rand}`;
}

export function generateRefId(prefix: string, existingRefs: string[]): string {
  const regex = new RegExp(`^${prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}-(\\d+)$`);
  let max = 0;
  for (const ref of existingRefs) {
    const match = ref.match(regex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  }
  const next = String(max + 1).padStart(4, '0');
  return `${prefix}-${next}`;
}

export function formatDate(
  dateStr: string | null | undefined,
  format: InstituteSettings['dateFormat'] = 'DD/MM/YYYY'
): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();

  if (format === 'YYYY-MM-DD') return `${year}-${month}-${day}`;
  if (format === 'DD MMM YYYY') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day} ${months[d.getMonth()]} ${year}`;
  }
  return `${day}/${month}/${year}`;
}

export function formatDateTime(
  isoLocal: string | null | undefined,
  format: InstituteSettings['dateFormat'] = 'DD/MM/YYYY'
): string {
  if (!isoLocal) return '—';
  const d = new Date(isoLocal);
  if (Number.isNaN(d.getTime())) return isoLocal;
  const datePart = formatDate(isoLocal, format);
  const hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${datePart}, ${h12}:${minutes} ${ampm}`;
}

export function formatTimeRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '—';
  const fmt = (d: Date) => {
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const ap = h >= 12 ? 'PM' : 'AM';
    return `${h % 12 === 0 ? 12 : h % 12}:${m} ${ap}`;
  };
  return `${fmt(s)} – ${fmt(e)}`;
}

export function formatInrLpa(lpa: number, symbol = '₹'): string {
  if (!Number.isFinite(lpa) || lpa <= 0) return '—';
  return `${symbol}${lpa.toFixed(lpa % 1 === 0 ? 1 : 2)} LPA`;
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvText(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = values[idx] ?? '';
    });
    return record;
  });
  return { headers, rows };
}

export function hasPermission(role: RoleId, module: ModuleKey, action: PermissionAction): boolean {
  const def = ROLE_DEFINITIONS[role];
  if (!def) return false;
  return def.permissions[module]?.includes(action) ?? false;
}

export function isToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const target = dateStr.slice(0, 10);
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return target === `${y}-${m}-${d}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
