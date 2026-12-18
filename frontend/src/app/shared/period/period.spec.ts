import { periodOf } from './period';

describe('periodOf', () => {
  const today = new Date('2026-03-15T10:00:00Z');

  it('covers the whole ledger with no bound', () => {
    expect(periodOf('all', today)).toEqual({});
  });

  it('places the month presets in whole UTC days, across a year boundary too', () => {
    expect(periodOf('thisMonth', today)).toEqual({
      from: '2026-03-01T00:00:00Z',
      to: '2026-03-31T23:59:59Z',
    });
    expect(periodOf('lastMonth', today)).toEqual({
      from: '2026-02-01T00:00:00Z',
      to: '2026-02-28T23:59:59Z',
    });
    expect(periodOf('lastMonth', new Date('2026-01-10T00:00:00Z'))).toEqual({
      from: '2025-12-01T00:00:00Z',
      to: '2025-12-31T23:59:59Z',
    });
  });

  it('covers the year', () => {
    expect(periodOf('thisYear', today)).toEqual({
      from: '2026-01-01T00:00:00Z',
      to: '2026-12-31T23:59:59Z',
    });
  });

  it('keeps a custom bound open when its day is empty', () => {
    expect(periodOf('custom', today, { from: '2026-02-03' })).toEqual({
      from: '2026-02-03T00:00:00Z',
    });
    expect(periodOf('custom', today, {})).toEqual({});
  });
});
