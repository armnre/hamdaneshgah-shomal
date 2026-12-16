// Table exports for the governance reports: Excel (SpreadsheetML — opens natively in Excel, RTL, UTF-8),
// CSV (UTF-8 BOM) and PDF/print through the browser's print engine (correct Persian shaping, "Save as PDF").
export type Col = { key: string; label: string };

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function download(name: string, mime: string, content: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Multi-sheet Excel workbook. Numbers stay numeric so totals/pivots work in Excel. */
export function exportExcel(fileName: string, sheets: { name: string; cols: Col[]; rows: Record<string, unknown>[] }[]) {
  const cell = (v: unknown) => {
    const isNum = typeof v === 'number' && Number.isFinite(v);
    return `<Cell${isNum ? '' : ' ss:StyleID="t"'}><Data ss:Type="${isNum ? 'Number' : 'String'}">${esc(v ?? '')}</Data></Cell>`;
  };
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#E8F0EC" ss:Pattern="Solid"/></Style><Style ss:ID="t"><Alignment ss:Horizontal="Right"/></Style></Styles>
${sheets.map((s) => `<Worksheet ss:Name="${esc(s.name.slice(0, 31))}"><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><DisplayRightToLeft/></WorksheetOptions><Table>
<Row>${s.cols.map((c) => `<Cell ss:StyleID="h"><Data ss:Type="String">${esc(c.label)}</Data></Cell>`).join('')}</Row>
${s.rows.map((r) => `<Row>${s.cols.map((c) => cell(r[c.key])).join('')}</Row>`).join('\n')}
</Table></Worksheet>`).join('\n')}
</Workbook>`;
  download(fileName.endsWith('.xls') ? fileName : `${fileName}.xls`, 'application/vnd.ms-excel;charset=utf-8', xml);
}

export function exportCsv(fileName: string, cols: Col[], rows: Record<string, unknown>[]) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\ufeff' + [cols.map((c) => q(c.label)).join(','), ...rows.map((r) => cols.map((c) => q(r[c.key])).join(','))].join('\r\n');
  download(fileName.endsWith('.csv') ? fileName : `${fileName}.csv`, 'text/csv;charset=utf-8', csv);
}

/** Print the page (the admin shell hides its chrome in print). Choose "Save as PDF" for a PDF file. */
export function printPdf(title?: string) {
  const prev = document.title;
  if (title) document.title = title;
  window.print();
  setTimeout(() => { document.title = prev; }, 500);
}

export const faMoney = (v: unknown) => `${Number(v ?? 0).toLocaleString('fa-IR')} ریال`;
export const faN = (v: unknown, digits = 0) => (v == null || v === '' ? '—' : Number(v).toLocaleString('fa-IR', { maximumFractionDigits: digits }));
export const faYear = (y: unknown) => String(y ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
