/**
 * Datas no fuso de São Paulo (Brasil não tem horário de verão desde 2019: UTC-03:00 fixo).
 * Datas de vencimento são guardadas como "YYYY-MM-DD" (tipo DATE), sem fuso.
 */
export const APP_TZ = "America/Sao_Paulo";
export const APP_TZ_OFFSET = "-03:00";

const ymdFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "YYYY-MM-DD" de um instante, no fuso de São Paulo. */
export function toYmd(d: Date = new Date()): string {
  return ymdFmt.format(d);
}

export function todayYmd(): string {
  return toYmd(new Date());
}

export function parseYmd(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split("-").map(Number);
  return { y, m, d };
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function ymd(y: number, m: number, d: number) {
  return `${y}-${pad(m)}-${pad(d)}`;
}

function daysInMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function isValidYmd(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { y, m, d } = parseYmd(value);
  return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** Soma meses mantendo o dia (31/01 + 1 mês = 28/02 ou 29/02). */
export function addMonthsYmd(base: string, months: number, anchorDay?: number): string {
  const { y, m, d } = parseYmd(base);
  const day = anchorDay ?? d;
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return ymd(ny, nm, Math.min(day, daysInMonth(ny, nm)));
}

export function addDaysYmd(base: string, days: number): string {
  const { y, m, d } = parseYmd(base);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Diferença em dias (b - a) entre duas datas YYYY-MM-DD. */
export function diffDays(a: string, b: string): number {
  const pa = parseYmd(a);
  const pb = parseYmd(b);
  return Math.round(
    (Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86_400_000,
  );
}

/** Mês corrente "YYYY-MM" em São Paulo. */
export function currentMonthKey(): string {
  return todayYmd().slice(0, 7);
}

export function isValidMonthKey(k: string | undefined | null): k is string {
  return !!k && /^\d{4}-(0[1-9]|1[0-2])$/.test(k);
}

export function shiftMonthKey(key: string, delta: number): string {
  return addMonthsYmd(`${key}-01`, delta).slice(0, 7);
}

/** Intervalo [início, fim) do mês como instantes UTC, respeitando o fuso de São Paulo. */
export function monthRange(key: string): { start: Date; end: Date } {
  const start = new Date(`${key}-01T00:00:00${APP_TZ_OFFSET}`);
  const end = new Date(`${shiftMonthKey(key, 1)}-01T00:00:00${APP_TZ_OFFSET}`);
  return { start, end };
}

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function monthName(key: string): string {
  return MONTHS[Number(key.slice(5, 7)) - 1];
}

export function monthLabel(key: string, withYear = true): string {
  const name = monthName(key);
  return withYear ? `${name} ${key.slice(0, 4)}` : name;
}

/** "29/11/2026" a partir de YYYY-MM-DD */
export function formatYmd(v: string, withYear = true): string {
  const { y, m, d } = parseYmd(v);
  return withYear ? `${pad(d)}/${pad(m)}/${y}` : `${pad(d)}/${pad(m)}`;
}

const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TZ,
  day: "2-digit",
  month: "short",
});
const longDateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
});

export function formatDateTime(d: Date | string) {
  return dateTimeFmt.format(new Date(d)).replace(",", " ·");
}
export function formatShort(d: Date | string) {
  return dateFmt.format(new Date(d)).replace(".", "");
}
export function formatLongToday() {
  return longDateFmt.format(new Date());
}

export function hourInSaoPaulo(): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: APP_TZ, hour: "numeric", hour12: false }).format(
      new Date(),
    ),
  ) % 24;
}

/** Texto relativo para vencimentos: "vence hoje", "venceu há 3 dias"... */
export function dueLabel(due: string, today = todayYmd()): string {
  const n = diffDays(today, due);
  if (n === 0) return "vence hoje";
  if (n === 1) return "vence amanhã";
  if (n > 1) return `vence em ${n} dias`;
  if (n === -1) return "venceu ontem";
  return `venceu há ${-n} dias`;
}
