import {
  addDays,
  addMinutes,
  dayOf,
  inRange,
  isoWeekday,
  momentToMinutes,
} from '../../src/logic/time.ts';

describe('time', () => {
  it('computes ISO weekdays', () => {
    expect(isoWeekday('2026-11-21')).toBe(6); // Saturday
    expect(isoWeekday('2026-11-23')).toBe(1); // Monday
    expect(isoWeekday('2026-11-22')).toBe(7); // Sunday
    expect(isoWeekday('1970-01-01')).toBe(4);
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('adds minutes across midnight', () => {
    expect(addMinutes('2026-11-21T23:30', 45)).toBe('2026-11-22T00:15');
    expect(addMinutes('2026-11-21T00:10', -20)).toBe('2026-11-20T23:50');
  });

  it('orders moments and days', () => {
    expect(momentToMinutes('2026-11-21T10:00')).toBeGreaterThan(
      momentToMinutes('2026-11-21T09:59'),
    );
    expect(dayOf('2026-11-21T10:00')).toBe('2026-11-21');
  });

  it('treats range ends as inclusive and open ends as unbounded', () => {
    expect(inRange('2026-11-21', '2026-11-21', '2026-11-21')).toBe(true);
    expect(inRange('2026-11-20', '2026-11-21', undefined)).toBe(false);
    expect(inRange('2030-01-01', undefined, undefined)).toBe(true);
  });
});
