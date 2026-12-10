export const QUOTE_EXPORT_COLUMNS = [
  ['序号', 'integer'], ['套餐名称', 'text'], ['版本', 'text'], ['周期', 'text'],
  ['年付', 'text'], ['金额口径', 'text'], ['基础套餐金额', 'money'], ['单条视频成本', 'money'],
  ['基础目标毛利率', 'percent'], ['基础付款折扣（折）', 'number'], ['年付折扣（折）', 'number'],
  ['标价', 'money'], ['实收金额', 'money'], ['视频数量', 'integer'], ['视频单价', 'money'],
  ['赠送账号数量', 'integer'], ['单个账号成本', 'money'], ['账号成本', 'money'],
  ['视频成本', 'money'], ['合计成本', 'money'], ['毛利', 'money'], ['实际毛利率', 'percent'],
  ['是否达到目标毛利率', 'text'],
] as const;

export type QuoteExportRow = string[];

export async function buildVideoQuoteWorkbook(rows: QuoteExportRow[]) {
  if (!Array.isArray(rows) || rows.length === 0 || rows.some(row =>
    !Array.isArray(row) || row.length !== QUOTE_EXPORT_COLUMNS.length || row.some(value => typeof value !== 'string'))) {
    throw new Error('没有可导出的有效套餐。');
  }
  const { Workbook } = await import('exceljs');
  const book = new Workbook();
  book.creator = 'Pricing Studio';
  book.created = new Date();
  const sheet = book.addWorksheet('全部视频套餐', { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });
  sheet.addRow(QUOTE_EXPORT_COLUMNS.map(([label]) => label));
  for (const row of rows) {
    sheet.addRow(Array.from(row, (value, index) => {
      const kind = QUOTE_EXPORT_COLUMNS[index][1];
      // Excel preserves at most 15 significant digits; keep larger values as text.
      const digits = value.replace(/[-.]/g, '').replace(/^0+/, '').length;
      return kind !== 'text' && value !== '—' && value.trim() !== '' && Number.isFinite(Number(value)) && digits <= 15
        ? Number(value) : value;
    }));
  }
  sheet.columns.forEach((column, index) => {
    const kind = QUOTE_EXPORT_COLUMNS[index][1];
    column.width = index === 1 ? 28 : 20;
    column.numFmt = kind === 'money' ? '¥#,##0.00;[Red]-¥#,##0.00' : kind === 'percent' ? '0.00%' : kind === 'integer' ? '#,##0' : 'General';
  });
  sheet.autoFilter = { from: 'A1', to: 'W1' };
  sheet.eachRow((row, index) => {
    row.height = index === 1 ? 34 : 28;
    row.eachCell(cell => {
      cell.font = { name: 'Microsoft YaHei', size: 10, bold: index === 1, color: { argb: index === 1 ? 'FFFFFFFF' : 'FF20312E' } };
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: index === 1 ? 'FF0C6B61' : index % 2 === 0 ? 'FFF2F6F2' : 'FFFFFFFF' } };
    });
  });
  const notes = book.addWorksheet('导出说明');
  notes.addRows([
    ['项目', '说明'],
    ['导出范围', '全部已保存套餐，包含筛选隐藏的套餐，顺序与手动排序一致。不包含未保存的修改。'],
    ['普通套餐', '视频单价 = 输入的套餐金额 / 视频数量；数量向下取整。'],
    ['年付套餐', '基础价格和视频额度乘以4；年付折扣改变实收、毛利和毛利率，额度不变。账号成本按当前数量计一次。'],
    ['年付视频单价', '年付实收 / 年付视频数量。'],
    ['金额及精度', '货币为人民币。无法计算的单价、毛利率显示 —；超过 Excel 15 位有效数字的值保留为文本。'],
  ]);
  notes.getColumn(1).width = 24;
  notes.getColumn(2).width = 100;
  notes.eachRow(row => { row.alignment = { wrapText: true, vertical: 'middle' }; row.height = 38; });
  return book;
}

export async function exportVideoQuotePackages(rows: QuoteExportRow[]) {
  const book = await buildVideoQuoteWorkbook(rows);
  const bytes = await book.xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = '视频套餐_全部套餐_' + new Date().toISOString().slice(0, 10) + '.xlsx';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
