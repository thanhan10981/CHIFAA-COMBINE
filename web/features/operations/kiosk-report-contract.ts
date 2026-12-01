export type KioskReportStock = {
  id:string;
  version:number|string;
  received_on:string;
  origin_kind: 'return'|'delivery';
  product_id:string;
  store:string;
  product:string;
  warehouse:string;
  received:string;
  sold:string;
  issued: string;
  balance:string;
  original_price_vnd:string|null;
  balance_original_price_vnd:string|null;
  unit_cost_vnd?:string|null;
  balance_cost_vnd?:string|null;
};

export function assertKioskStockReportCurrent(value: unknown): asserts value is {sources:unknown[];inventory:KioskReportStock[];sales:unknown[];issues:unknown[];delivery_sources:unknown[];return_history:unknown[];kiosk_delivery_scope_version:2;kiosk_price_basis_version:1;checked_at:string} {
  if (!value || typeof value !== 'object') throw new Error('Báo cáo ki-ốt không đúng định dạng.');
  const report=value as {sources?:unknown;inventory?:unknown; sales?:unknown;issues?:unknown;delivery_sources?:unknown;return_history?:unknown;kiosk_delivery_scope_version?:unknown;kiosk_price_basis_version?:unknown;checked_at?:unknown};
  if (!Array.isArray(report.sources)||!Array.isArray(report.inventory)||!Array.isArray(report.sales)||!Array.isArray(report.issues)||!Array.isArray(report.delivery_sources)||!Array.isArray(report.return_history)||report.kiosk_delivery_scope_version!==2||report.kiosk_price_basis_version!==1||typeof report.checked_at!=='string') throw new Error('Cơ sở dữ liệu chưa đồng bộ báo cáo tồn ki-ốt. Cần áp dụng các migration 202612010110, 202612010111, 202612010112, 202612010114, 202612010115 và 202612010116 theo thứ tự rồi tải lại.');
  if (report.inventory.some((row)=>!row||typeof row!=='object'||!['return','delivery'].includes(String((row as {origin_kind?:unknown}).origin_kind))||typeof (row as {issued?:unknown}).issued!=='string')) throw new Error('Dữ liệu tồn ki-ốt thiếu nguồn nhập hoặc số xuất kho. Cần áp dụng các migration 202612010110, 202612010111 và 202612010112 theo thứ tự rồi tải lại.');
}
