import Decimal from 'decimal.js';

type DebtRow = Record<string, unknown>;
export function receivableBalance(row: DebtRow): Decimal | null {
 const value = row.balance_vnd;
 if (value === null || value === undefined || !/^-?\d+$/.test(String(value))) return null;
 return new Decimal(String(value));
}
export function canCollectReceivable(row: DebtRow): boolean {
 return row.kind === 'receivable' && receivableBalance(row)?.gt(0) === true;
}
export function receivableStatus(row: DebtRow, refundedVnd: bigint = 0n): string {
 const balance = receivableBalance(row);
 if (!balance) return 'Chưa đủ dữ liệu';
 if (balance.lt(0) && balance.plus(refundedVnd.toString()).gte(0)) return 'Đã trừ Sổ quỹ theo hàng hủy';
 return balance.lt(0) ? 'Thu dư / cần đối soát' : balance.isZero() ? 'Đã tất toán' : 'Phải thu';
}
