export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** All prices are integer US cents; display as USD. */
export function money(cents: number): string {
  const abs = Math.abs(Math.round(Number(cents) || 0));
  return '$' + Math.floor(abs / 100) + '.' + String(abs % 100).padStart(2, '0');
}

/** "−$4.20" style discount amount. */
export function minusMoney(cents: number): string {
  return '−' + money(cents);
}

export function fmtTime(iso: string | undefined | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return '';
  let h = dt.getHours();
  const m = String(dt.getMinutes()).padStart(2, '0');
  const s = String(dt.getSeconds()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m}:${s} ${ap}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDateTime(iso: string): string {
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return '';
  let h = dt.getHours();
  const m = String(dt.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${MONTHS[dt.getMonth()]} ${dt.getDate()}, ${h}:${m} ${ap}`;
}

export function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function nowIso(): string {
  return new Date().toISOString();
}

const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(len: number): string {
  let s = '';
  for (let i = 0; i < len; i++) s += ID_CHARS.charAt(Math.floor(Math.random() * ID_CHARS.length));
  return s;
}

export function makeOrderId(): string {
  return 'SD-' + randomCode(6);
}

export function makeTxnRef(short: string): string {
  return (short || 'PAY') + '-' + randomCode(6);
}
