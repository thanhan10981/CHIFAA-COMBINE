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
export function receivableStatus(row: DebtRow): string {
 const balance = receivableBalance(row);
 if (!balance) return 'Chưa đủ dữ liệu';
 return balance.lt(0) ? 'Thu dư / cần đối soát' : balance.isZero() ? 'Đã tất toán' : 'Phải thu';
}
