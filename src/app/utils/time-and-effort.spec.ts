import { effortOf, formatMinutes, toMinutes } from './time-and-effort';

describe('formatMinutes', () => {
  it.each([
    [45, '45 min'], [60, '1 h'], [105, '1 h 45 min'], [1445, '24 h 5 min'], [null, ''], [undefined, ''],
  ])('should show %s as "%s"', (minutes, expected) => {
    expect(formatMinutes(minutes)).toBe(expected);
  });
});

describe('toMinutes', () => {
  it.each([
    [1, 45, 105], [null, 90, 90], [2, null, 120], [1.5, null, 90], [null, null, null], [0, 0, null],
  ])('should read %s hours and %s minutes as %s', (hours, minutes, expected) => {
    expect(toMinutes(hours, minutes)).toBe(expected);
  });
});

describe('effortOf', () => {
  it('should find the slime, or nothing when none was chosen', () => {
    expect(effortOf({ effort: 3 })?.image).toBe('/assets/effort/3.svg');
    expect(effortOf({ effort: null })).toBeUndefined();
    expect(effortOf({})).toBeUndefined();
  });
});
