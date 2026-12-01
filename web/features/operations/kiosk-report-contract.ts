export type KioskReportStock = {
  origin_kind: 'return'|'delivery';
  issued: string;
};

export function assertKioskStockReportCurrent(value: unknown): asserts value is {inventory:KioskReportStock[];delivery_sources:unknown[];return_history:unknown[]} {
  if (!value || typeof value !== 'object') throw new Error('Báo cáo ki-ốt không đúng định dạng.');
  const report=value as {inventory?:unknown;delivery_sources?:unknown;return_history?:unknown};
  if (!Array.isArray(report.inventory)||!Array.isArray(report.delivery_sources)||!Array.isArray(report.return_history)) throw new Error('Cơ sở dữ liệu chưa đồng bộ báo cáo tồn ki-ốt. Cần áp dụng các migration 202612010110, 202612010111, 202612010112 và 202612010114 theo thứ tự rồi tải lại.');
  if (report.inventory.some((row)=>!row||typeof row!=='object'||!['return','delivery'].includes(String((row as {origin_kind?:unknown}).origin_kind))||typeof (row as {issued?:unknown}).issued!=='string')) throw new Error('Dữ liệu tồn ki-ốt thiếu nguồn nhập hoặc số xuất kho. Cần áp dụng các migration 202612010110, 202612010111 và 202612010112 theo thứ tự rồi tải lại.');
}
