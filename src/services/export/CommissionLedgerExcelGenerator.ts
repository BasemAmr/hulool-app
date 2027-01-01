import ExcelJS from 'exceljs';
import { COLORS, addReportHeader, saveWorkbook, setupWorksheet, styles } from './excelStyles';
import { COMMISSION_LEDGER_HEADERS } from '@/features/financials/utils/commissionLedgerLines';
import type { CommissionLedgerReport } from '@/features/financials/utils/commissionLedgerLines';

const COLUMNS = COMMISSION_LEDGER_HEADERS.length;
const FILLS: Record<string, string> = { opening: 'FFF3F4F6', month: 'FFF3F4F6', subtotal: 'FFDCE6F1', total: 'FFB8CCE4', figure: 'FFF3F4F6', balance: 'FFB8CCE4', share: 'FFDCE6F1' };
// Task amount, task cost, net profit, commission: same colours as the screen.
const AMOUNT_COLORS = ['FF111827', 'FFB91C1C', 'FF15803D', 'FF3DA35D'];

export async function exportCommissionLedgerExcel(report: CommissionLedgerReport): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'نظام إدارة الأعمال';
  const sheet = workbook.addWorksheet('كشف العمولات');
  setupWorksheet(sheet);
  addReportHeader(sheet, `كشف عمولات الموظفين - ${report.accountName}`, COLUMNS, { includeDateInTitle: true, skipSpacer: true });

  for (const text of report.filterLines) {
    const row = sheet.addRow([text]);
    sheet.mergeCells(row.number, 1, row.number, COLUMNS);
    row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    row.getCell(1).font = { name: 'Calibri', size: 11, bold: true };
  }

  const header = sheet.addRow(COMMISSION_LEDGER_HEADERS);
  header.height = 30;
  header.eachCell((cell) => { cell.style = styles.mainHeader; });
  sheet.pageSetup.printTitlesRow = `${header.number}:${header.number}`;
  sheet.views = [{ rightToLeft: true, state: 'frozen', ySplit: header.number }];

  const side = { style: 'thin' as const, color: { argb: COLORS.border } };
  const border = { top: side, left: side, bottom: side, right: side };

  for (const line of report.lines) {
    const isRow = line.kind === 'row';
    const [year, month, day] = line.date.split('-');
    const isOpening = line.kind === 'opening';
    const row = sheet.addRow(isOpening ? [line.description, ...Array(COLUMNS - 2).fill(null), line.amounts[3]] : [isRow ? `${day}/${month}/${year}` : '', line.number, line.employee_name, line.description, ...line.amounts]);
    row.eachCell({ includeEmpty: true }, (cell, column) => {
      cell.border = border;
      const amount = column > 4 ? line.amounts[column - 5] : null;
      cell.font = {
        name: 'Calibri', size: 11, bold: !isRow || column === 8,
        ...(amount !== null && { color: { argb: amount < 0 ? AMOUNT_COLORS[1] : AMOUNT_COLORS[column - 5] } }),
      };
      cell.alignment = { horizontal: column === 4 && isRow ? 'right' : 'center', vertical: 'middle', wrapText: column === 4 };
      if (column > 4) cell.numFmt = '#,##0.00';
      if (!isRow) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FILLS[line.kind] } };
    });
    if (isOpening) sheet.mergeCells(row.number, 1, row.number, COLUMNS - 1);
    if (!isRow) row.height = 24;
  }

  [13, 14, 20, 56, 16, 16, 16, 16].forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
  await saveWorkbook(workbook, `كشف_عمولات_${report.accountName}`.replace(/[\s\\/:*?"<>|]+/g, '_'));
}
