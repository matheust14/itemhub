import type { DashboardDetailPeriod, DashboardDetailRange, DashboardOverviewPeriod } from "../types.js";

export function dateInputValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function parseDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildRangeFromDays(days: number): DashboardDetailRange {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - days);
  start.setHours(0, 0, 0, 0);
  const endExclusive = new Date(now.getTime() + 1);
  const duration = endExclusive.getTime() - start.getTime();
  return { start, endExclusive, previousStart: new Date(start.getTime() - duration) };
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

export function getDashboardOverviewRange(
  period: DashboardOverviewPeriod,
  customStart: string,
  customEnd: string
): DashboardDetailRange | null {
  if (period === "7d") return buildRangeFromDays(7);
  if (period === "30d") return buildRangeFromDays(30);
  if (period === "90d") return buildRangeFromDays(90);

  const parsedStart = parseDateInput(customStart);
  const parsedEnd = parseDateInput(customEnd);
  if (!parsedStart || !parsedEnd || parsedEnd < parsedStart) return null;
  const endExclusive = new Date(parsedEnd);
  endExclusive.setDate(endExclusive.getDate() + 1);
  const duration = endExclusive.getTime() - parsedStart.getTime();
  return { start: parsedStart, endExclusive, previousStart: new Date(parsedStart.getTime() - duration) };
}
