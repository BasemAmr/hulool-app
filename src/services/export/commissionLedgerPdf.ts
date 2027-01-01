import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { saveAs } from 'file-saver';
import { COMMISSION_LEDGER_HEADERS } from '@/features/financials/utils/commissionLedgerLines';
import type { CommissionLedgerLine, CommissionLedgerReport } from '@/features/financials/utils/commissionLedgerLines';

// A4 landscape at 96dpi.
const PAGE_WIDTH = 1123;
const PAGE_HEIGHT = 794;

const CSS = `
  * { box-sizing: border-box; margin: 0; }
  .sheet { background: #fff; direction: rtl; font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #111827; }
  .page { position: relative; width: ${PAGE_WIDTH}px; height: ${PAGE_HEIGHT}px; padding: 28px 32px 40px; background: #fff; overflow: hidden; }
  h1 { font-size: 19px; text-align: center; }
  p { font-size: 12px; text-align: center; margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 10px; font-size: 11px; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 5px; text-align: center; overflow-wrap: anywhere; }
  th { background: #1f3a5f; color: #fff; }
  td.text { text-align: right; }
  td.a1 { color: #b91c1c; }
  td.a2 { color: #15803d; }
  td.a3 { color: #3da35d; font-weight: 700; }
  tr.opening td, tr.month td, tr.figure td { background: #f3f4f6; font-weight: 700; }
  tr.subtotal td, tr.share td { background: #dce6f1; font-weight: 700; }
  tr.total td, tr.balance td { background: #b8cce4; font-weight: 800; font-size: 12px; }
  td.negative { color: #b91c1c; }
  .foot { position: absolute; bottom: 14px; left: 32px; right: 32px; font-size: 11px; text-align: center; }
`;
const WIDTHS = [8, 10, 12, 30, 10, 10, 10, 10];

const money = (value: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

function lineElement(doc: Document, line: CommissionLedgerLine): HTMLTableRowElement {
  const row = doc.createElement('tr');
  row.className = line.kind;
  if (line.kind === 'opening') {
    const label = row.appendChild(doc.createElement('td'));
    label.colSpan = COMMISSION_LEDGER_HEADERS.length - 1;
    label.textContent = line.description;
    const amount = row.appendChild(doc.createElement('td'));
    amount.textContent = money(line.amounts[3] ?? 0);
    amount.className = (line.amounts[3] ?? 0) < 0 ? 'negative' : 'a3';
    return row;
  }
  const cells = [
    line.date, line.number, line.employee_name, line.description,
    ...line.amounts.map((value) => (value === null ? '' : money(value))),
  ];
  cells.forEach((text, index) => {
    const cell = doc.createElement('td');
    cell.textContent = text; // textContent, not innerHTML: descriptions are user text
    if (index === 3 && line.kind === 'row') cell.className = 'text';
    if (index > 3) cell.className = (line.amounts[index - 4] ?? 0) < 0 ? 'negative' : `a${index - 4}`;
    row.appendChild(cell);
  });
  return row;
}

/** Lays the lines out on as many pages as they need. Exported so the layout can be checked. */
export function layoutCommissionLedgerPages(doc: Document, report: CommissionLedgerReport): HTMLElement[] {
  const pages: HTMLElement[] = [];
  const startPage = () => {
    const page = doc.createElement('div');
    page.className = 'page';
    if (!pages.length) {
      const title = doc.createElement('h1');
      title.textContent = `كشف عمولات الموظفين - ${report.accountName}`;
      page.appendChild(title);
      for (const text of [...report.filterLines, `تاريخ التقرير: ${new Date().toLocaleDateString('en-GB')}`]) {
        const paragraph = doc.createElement('p');
        paragraph.textContent = text;
        page.appendChild(paragraph);
      }
    }
    const table = doc.createElement('table');
    const group = table.appendChild(doc.createElement('colgroup'));
    for (const width of WIDTHS) group.appendChild(doc.createElement('col')).style.width = `${width}%`;
    const head = table.appendChild(doc.createElement('thead')).appendChild(doc.createElement('tr'));
    for (const text of COMMISSION_LEDGER_HEADERS) head.appendChild(doc.createElement('th')).textContent = text;
    const body = table.appendChild(doc.createElement('tbody'));
    page.appendChild(table);
    doc.body.appendChild(page);
    pages.push(page);
    return { table, body };
  };

  let current = startPage();
  for (const line of report.lines) {
    const row = lineElement(doc, line);
    current.body.appendChild(row);
    // Descriptions wrap, so row heights are measured instead of assumed.
    const bottom = current.table.getBoundingClientRect().bottom - pages[pages.length - 1].getBoundingClientRect().top;
    if (bottom > PAGE_HEIGHT - 40 && current.body.children.length > 1) {
      row.remove();
      current = startPage();
      current.body.appendChild(row);
    }
  }
  pages.forEach((page, index) => {
    const foot = doc.createElement('div');
    foot.className = 'foot';
    foot.textContent = `صفحة ${index + 1} من ${pages.length}`;
    page.appendChild(foot);
  });
  return pages;
}

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800&display=swap';

/** Cairo with its files inlined, because an SVG image may not load anything from outside itself. */
async function embeddedFontCss(): Promise<string> {
  const css = await (await fetch(FONT_CSS)).text();
  const faces = (css.match(/@font-face\s*{[^}]*}/g) ?? []).filter((face) => /U\+0600|U\+0000/i.test(face));
  // The weights share one variable font file, so each URL is fetched once.
  const files = new Map<string, Promise<string>>();
  const inline = async (face: string) => {
    const url = face.match(/url\(([^)]+)\)/)![1];
    if (!files.has(url)) {
      files.set(url, fetch(url).then((response) => response.blob()).then((blob) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      })));
    }
    return face.replace(url, await files.get(url)!);
  };
  return (await Promise.all(faces.map(inline))).join('\n');
}

/**
 * The browser itself draws the page, through an SVG image. html2canvas places each word on its own
 * and overlaps Arabic words that touch digits, so it is only the fallback for browsers that refuse
 * to read such an image back (older Safari).
 */
async function pageImage(page: HTMLElement, css: string): Promise<string> {
  try {
    const xhtml = new XMLSerializer().serializeToString(page);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="sheet" lang="ar"><style>${css.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style>${xhtml}</div></foreignObject></svg>`;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_WIDTH * 2;
    canvas.height = PAGE_HEIGHT * 2;
    const context = canvas.getContext('2d')!;
    context.scale(2, 2);
    context.drawImage(image, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch (error) {
    console.warn('PDF page falls back to html2canvas:', error);
    const canvas = await html2canvas(page, { scale: 2, logging: false, backgroundColor: '#ffffff' });
    return canvas.toDataURL('image/jpeg', 0.92);
  }
}

export async function exportCommissionLedgerPdf(report: CommissionLedgerReport): Promise<void> {
  // An iframe keeps the app's stylesheet out, so the measured layout depends on this file's CSS only.
  const frame = document.createElement('iframe');
  frame.style.cssText = `position:fixed;left:-20000px;top:0;width:${PAGE_WIDTH}px;height:${PAGE_HEIGHT}px;border:0`;
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument!;
    // Without the font (offline), the fallback fonts still cover Arabic.
    const css = `${await embeddedFontCss().catch(() => '')}${CSS}`;
    doc.documentElement.lang = 'ar';
    doc.body.className = 'sheet';
    doc.head.appendChild(doc.createElement('style')).textContent = css;
    // Measuring must use the same font as drawing.
    await Promise.all(['400', '700', '800'].map((weight) => doc.fonts.load(`${weight} 12px Cairo`, 'عمولة 1'))).catch(() => undefined);

    const pages = layoutCommissionLedgerPages(doc, report);
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    for (const [index, page] of pages.entries()) {
      if (index) pdf.addPage();
      pdf.addImage(await pageImage(page, css), 'JPEG', 0, 0, 297, 210);
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    saveAs(pdf.output('blob'), `كشف_عمولات_${stamp}.pdf`);
  } finally {
    frame.remove();
  }
}
