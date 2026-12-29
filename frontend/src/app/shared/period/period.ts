/** The periods a report can cover. "all" is the whole ledger, "custom" two days the user picks. */
export const PERIOD_PRESETS = ['all', 'thisMonth', 'lastMonth', 'thisYear', 'custom'] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

/**
 * A range of whole days, as ISO instants, both inclusive. A missing bound is open.
 * Days are in UTC, like the date filters of the journal entries, so that a link from one to the other matches.
 */
export interface Period {
  readonly from?: string;
  readonly to?: string;
}

/**
 * "2026-09-01" to the first and last instant of that day. The API includes both bounds and PostgreSQL stores
 * microseconds: a shorter fraction leaves a gap before the next day, a longer one is rounded up into it.
 */
export const startOfDay = (day: string) => `${day}T00:00:00Z`;
export const endOfDay = (day: string) => `${day}T23:59:59.999999Z`;

const day = (year: number, month: number, date: number) =>
  new Date(Date.UTC(year, month, date)).toISOString().slice(0, 10);

/** The range of a preset, today being {@code today}; "custom" uses the two days given, either may be empty. */
export function periodOf(
  preset: PeriodPreset,
  today: Date,
  custom: { from?: string; to?: string } = {},
): Period {
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  switch (preset) {
    case 'all':
      return {};
    case 'thisMonth':
      return { from: startOfDay(day(year, month, 1)), to: endOfDay(day(year, month + 1, 0)) };
    case 'lastMonth':
      return { from: startOfDay(day(year, month - 1, 1)), to: endOfDay(day(year, month, 0)) };
    case 'thisYear':
      return { from: startOfDay(day(year, 0, 1)), to: endOfDay(day(year, 11, 31)) };
    case 'custom':
      return {
        ...(custom.from ? { from: startOfDay(custom.from) } : {}),
        ...(custom.to ? { to: endOfDay(custom.to) } : {}),
      };
  }
}
