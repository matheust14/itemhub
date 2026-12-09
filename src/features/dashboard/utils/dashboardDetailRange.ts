import type { DashboardDetailPeriod, DashboardDetailRange } from "../types.js";

export function dateInputValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function parseDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getDashboardDetailRange(
  period: DashboardDetailPeriod,
  customStart: string,
  customEnd: string
): DashboardDetailRange | null {
  const now = new Date();
  let start: Date;
  let endExclusive: Date;
  if (period === "custom") {
    const parsedStart = parseDateInput(customStart);
    const parsedEnd = parseDateInput(customEnd);
    if (!parsedStart || !parsedEnd || parsedEnd < parsedStart) return null;
    start = parsedStart;
    endExclusive = new Date(parsedEnd);
    endExclusive.setDate(endExclusive.getDate() + 1);
  } else {
    start = new Date(now);
    if (period === "7d") start.setDate(start.getDate() - 7);
    else if (period === "30d") start.setDate(start.getDate() - 30);
    else start.setFullYear(start.getFullYear() - 1);
    endExclusive = new Date(now.getTime() + 1);
  }
  const duration = endExclusive.getTime() - start.getTime();
  return { start, endExclusive, previousStart: new Date(start.getTime() - duration) };
}
