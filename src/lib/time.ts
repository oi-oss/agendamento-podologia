// Fuso do estúdio. Todas as datas de agenda são interpretadas neste fuso.
export const TZ = "America/Sao_Paulo";

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function zonedParts(d: Date) {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour),
    mi: Number(p.minute),
    s: Number(p.second),
  };
}

/** Diferença (ms) entre o horário local do estúdio e UTC no instante dado. */
function offsetMs(d: Date): number {
  const z = zonedParts(d);
  return Date.UTC(z.y, z.m - 1, z.d, z.h, z.mi, z.s) - Math.floor(d.getTime() / 1000) * 1000;
}

/** "2026-12-17" + "09:30" no fuso do estúdio -> Date (UTC). */
export function zonedToUtc(dateISO: string, time: string): Date {
  const [y, m, d] = dateISO.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let ts = guess - offsetMs(new Date(guess));
  ts = guess - offsetMs(new Date(ts));
  return new Date(ts);
}

/** Data (YYYY-MM-DD) no fuso do estúdio. */
export function toDateISO(d: Date): string {
  const z = zonedParts(d);
  return `${z.y}-${String(z.m).padStart(2, "0")}-${String(z.d).padStart(2, "0")}`;
}

export function todayISO(): string {
  return toDateISO(new Date());
}

export function addDays(dateISO: string, n: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** 0 = domingo ... 6 = sábado */
export function weekdayOf(dateISO: string): number {
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isDateISO(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

export function dayRange(dateISO: string): [Date, Date] {
  return [zonedToUtc(dateISO, "00:00"), zonedToUtc(addDays(dateISO, 1), "00:00")];
}

const timeFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const longFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const shortFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export const fmtTime = (d: Date) => timeFmt.format(d);
export const fmtDateLong = (d: Date) => longFmt.format(d);
export const fmtDateShort = (d: Date) => shortFmt.format(d);
export const fmtDateTime = (d: Date) => dateTimeFmt.format(d);

/** "2026-12-17" -> "quinta-feira, 17 de dezembro" */
export function fmtDayISO(dateISO: string): string {
  return fmtDateLong(zonedToUtc(dateISO, "12:00"));
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** Instante atual (ms). Separado para as páginas do servidor. */
export function nowMs(): number {
  return Date.now();
}
