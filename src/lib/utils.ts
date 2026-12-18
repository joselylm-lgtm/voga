export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const TZ = "America/Sao_Paulo";
const p2 = (n: number) => String(n).padStart(2, "0");

/** Data de hoje (YYYY-MM-DD) no fuso de São Paulo, igual no servidor e no navegador. */
export function today(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return parts;
}
export const currentMonth = () => today().slice(0, 7);
export const monthStart = (m: string) => `${m.slice(0, 7)}-01`;

export function parseDate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export function addDays(s: string, n: number) { const d = parseDate(s); d.setDate(d.getDate() + n); return ymd(d); }
export function addMonths(m: string, n: number) { const d = parseDate(monthStart(m)); d.setMonth(d.getMonth() + n); return ymd(d).slice(0, 7); }
export const daysBetween = (a: string, b: string) => Math.round((parseDate(a).getTime() - parseDate(b).getTime()) / 864e5);
export function addBusinessDays(s: string, n: number, holidays: string[] = []) {
  const d = parseDate(s); let k = 0;
  while (k < n) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w > 0 && w < 6 && !holidays.includes(ymd(d))) k++; }
  return ymd(d);
}
/** Segunda-feira da semana de s */
export function weekStart(s: string) { const d = parseDate(s); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return ymd(d); }

export function fmtDate(s?: string | null, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" }) {
  if (!s) return "—";
  return parseDate(s).toLocaleDateString("pt-BR", opts).replace(".", "");
}
export function fmtDateTime(s?: string | null) {
  if (!s) return "—";
  return new Date(s).toLocaleString("pt-BR", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).replace(".", "");
}
export function fmtMonth(m: string) {
  const s = parseDate(monthStart(m)).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export const brl = (n?: number | null) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export function fmtSize(b?: number | null) {
  if (!b) return "";
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
}
export function initials(name?: string | null) {
  const p = (name || "?").trim().split(/\s+/);
  return ((p[0]?.[0] || "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "?";
}
export function relDue(due?: string | null, done = false) {
  if (!due) return { label: "Sem prazo", tone: "mute" as const };
  if (done) return { label: fmtDate(due), tone: "mute" as const };
  const d = daysBetween(due, today());
  if (d < 0) return { label: `Atrasada ${-d}d`, tone: "late" as const };
  if (d === 0) return { label: "Vence hoje", tone: "warn" as const };
  if (d <= 2) return { label: `Em ${d}d`, tone: "warn" as const };
  return { label: fmtDate(due), tone: "mute" as const };
}
