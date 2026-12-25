import * as XLSX from 'xlsx';
import type { InstituteSettings } from '@/types/models';

export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>) {
  const escapeCell = (val: string | number | boolean | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
) {
  const aoa = [headers, ...rows.map((r) => r.map((v) => (v === null || v === undefined ? '' : v)))];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = headers.map((h, colIdx) => {
    let maxLen = h.length;
    for (const r of rows) {
      const len = String(r[colIdx] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportJsonBackup(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Opens a clean print/PDF-ready report window with official Legendary One logo and Institute profile.
 */
export function openPrintableReport(params: {
  title: string;
  subtitle?: string;
  settings: InstituteSettings;
  summaryItems?: Array<{ label: string; value: string }>;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  footerNote?: string;
}) {
  const { title, subtitle, settings, summaryItems, headers, rows, footerNote } = params;
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) return false;

  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const summaryHtml = summaryItems?.length
    ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin:16px 0 20px;">
        ${summaryItems
          .map(
            (i) =>
              `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;background:#f8fafc;">
                <div style="font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:.04em;">${esc(i.label)}</div>
                <div style="font-size:18px;font-weight:700;color:#1e3a8a;margin-top:2px;">${esc(i.value)}</div>
              </div>`
          )
          .join('')}
      </div>`
    : '';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(title)} — LEO CampusHire</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; margin: 28px; }
    .header { display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid #1d4ed8; padding-bottom:14px; margin-bottom:18px; }
    .brand { display:flex; align-items:center; gap:12px; }
    .brand img { height:40px; width:auto; object-fit:contain; }
    table { width:100%; border-collapse:collapse; font-size:12px; margin-top:12px; }
    th { background:#1e3a8a; color:#fff; text-align:left; padding:8px 10px; font-weight:600; }
    td { border-bottom:1px solid #e2e8f0; padding:7px 10px; vertical-align:top; }
    tr:nth-child(even) td { background:#f8fafc; }
    .footer { margin-top:28px; padding-top:10px; border-top:1px solid #cbd5e1; font-size:11px; color:#64748b; display:flex; justify-content:space-between; }
    .badge-demo { display:inline-block; background:#fef3c7; color:#92400e; border:1px solid #fcd34d; border-radius:4px; padding:2px 6px; font-size:10px; font-weight:600; }
    @media print {
      .no-print { display:none; }
      body { margin: 12px; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:14px;display:flex;justify-content:flex-end;gap:8px;">
    <button onclick="window.print()" style="background:#1d4ed8;color:#fff;border:none;border-radius:6px;padding:8px 14px;font-weight:600;cursor:pointer;">Print / Save PDF</button>
    <button onclick="window.close()" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:6px;padding:8px 14px;font-weight:600;cursor:pointer;">Close</button>
  </div>
  <div class="header">
    <div class="brand">
      <img src="${window.location.origin}/logo.png" onerror="this.onerror=null;this.src='https://www.legendaryone.in/logo.png';" alt="Legendary One Logo" />
      <div>
        <div style="font-size:18px;font-weight:800;color:#1e3a8a;">${esc(settings.instituteName)}</div>
        <div style="font-size:12px;color:#0f766e;font-weight:600;">LEO CampusHire · ${esc(settings.campusLocation)} · AY ${esc(settings.academicYear)}</div>
      </div>
    </div>
    <div style="text-align:right;font-size:11px;color:#475569;">
      <div class="badge-demo">FRONTEND DEMO DATA</div>
      <div style="margin-top:4px;">Generated: ${esc(new Date().toLocaleString('en-IN'))}</div>
      <div>Officer: ${esc(settings.placementOfficerName)}</div>
    </div>
  </div>
  <h1 style="font-size:20px;margin:0 0 4px;">${esc(title)}</h1>
  ${subtitle ? `<p style="font-size:13px;color:#475569;margin:0 0 8px;">${esc(subtitle)}</p>` : ''}
  ${summaryHtml}
  <table>
    <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>
      ${rows.length === 0 ? `<tr><td colspan="${headers.length}" style="text-align:center;color:#64748b;padding:20px;">No matching records for the selected filters.</td></tr>` : rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}
    </tbody>
  </table>
  <div class="footer">
    <span>${esc(footerNote || 'Powered by Legendary One · Where Innovation Meets Excellence (Fictional demo records — not an official certificate)')}</span>
    <span>${esc(settings.website)}</span>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
