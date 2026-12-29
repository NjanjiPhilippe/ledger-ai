import { endOfDay, periodOf, startOfDay } from './period';

describe('periodOf', () => {
  const today = new Date('2026-03-15T10:00:00Z');

  it('covers the whole ledger with no bound', () => {
    expect(periodOf('all', today)).toEqual({});
  });

  it('places the month presets in whole UTC days, across a year boundary too', () => {
    expect(periodOf('thisMonth', today)).toEqual({
      from: '2026-03-01T00:00:00Z',
      to: '2026-03-31T23:59:59.999999Z',
    });
    expect(periodOf('lastMonth', today)).toEqual({
      from: '2026-02-01T00:00:00Z',
      to: '2026-02-28T23:59:59.999999Z',
    });
    expect(periodOf('lastMonth', new Date('2026-01-10T00:00:00Z'))).toEqual({
      from: '2025-12-01T00:00:00Z',
      to: '2025-12-31T23:59:59.999999Z',
    });
  });

  it('covers the year', () => {
    expect(periodOf('thisYear', today)).toEqual({
      from: '2026-01-01T00:00:00Z',
      to: '2026-12-31T23:59:59.999999Z',
    });
  });

  it('keeps a custom bound open when its day is empty', () => {
    expect(periodOf('custom', today, { from: '2026-02-03' })).toEqual({
      from: '2026-02-03T00:00:00Z',
    });
    expect(periodOf('custom', today, {})).toEqual({});
  });

  it('leaves no gap and no overlap between two consecutive periods', () => {
    const micros = (instant = '') => {
      const [, seconds, fraction = ''] = /^(.{19})(?:\.(\d+))?Z$/.exec(instant) ?? [];
      return BigInt(Date.parse(`${seconds}Z`)) * 1000n + BigInt(fraction.padEnd(6, '0'));
    };
    const last = periodOf('lastMonth', today);
    const current = periodOf('thisMonth', today);

    // One microsecond apart: no instant the database can store falls between them.
    expect(micros(current.from) - micros(last.to)).toBe(1n);
    expect(micros(startOfDay('2027-01-01')) - micros(endOfDay('2026-12-31'))).toBe(1n);
  });

  it('gives bounds that a date input reads back as the same day', () => {
    expect(startOfDay('2026-09-30').slice(0, 10)).toBe('2026-09-30');
    expect(endOfDay('2026-09-30').slice(0, 10)).toBe('2026-09-30');
  });
});
