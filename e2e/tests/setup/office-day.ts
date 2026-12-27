/**
 * The office's calendar day (#2617, owner decision on #1339).
 * "Today" is the day in America/Argentina/Buenos_Aires, never the UTC day.
 */

export const OFFICE_TIME_ZONE = "America/Argentina/Buenos_Aires";

export function officeToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: OFFICE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function officeDayOffset(days: number, now: Date = new Date()): string {
  const [year, month, day] = officeToday(now).split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}
