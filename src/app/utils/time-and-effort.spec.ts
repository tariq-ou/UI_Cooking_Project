import { effortOf, formatMinutes, readPrintedTime, toMinutes } from './time-and-effort';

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

describe('readPrintedTime', () => {
  it.each([
    ['45 minutes', 45],
    ['Prep 15 mins, cook 1 hour', 75],
    ['Prep: 15 mins Cook: 1 hr 20 mins', 95],
    ['Prep time 10 min | Cook time 1h20', 90],
    ['PREP 20 MINS • COOK 40 MINS', 60],
    ['Ready in 1 hour and 10 minutes', 70],
    ['Prep 10–15 mins, cook 30 mins', 45],
    ['Cook 1 to 1½ hours', 90],
    ['45 mins - 1 hour', 60],
    ['Cook 1 hr 15 - 1 hr 30 mins', 90],
    ['Prep 10 mins - Cook 20 mins', 30],
    ['1 1/2 hours', 90],
    ['1.5 hrs', 90],
    ['½ hour', 30],
    ['Prep 10 mins, cook 20 mins, total 30 mins', 30],
    ['Total time: 2 hours (prep 30 mins, cook 1 hour)', 120],
    ['Total 1 hour, prep 20 mins, cook 40 mins', 60],
    ['Prep 10 mins, cook 20 mins. Total time 30 mins', 30],
    ['Ready in 45 mins plus overnight chilling', null],
    ['Ready in 45 mins, chill overnight', null],
    ['Total time 1 hour plus 2 hours chilling', 180],
    ['Total: prep 20 mins, cook 40 mins', 60],
    ['Total prep 20 mins, cook 1 hour', 80],
    ['Prep 20 mins, total cooking time 1 hour', 80],
    ['Cook 1 hr 15–20 mins', 80],
    ['1 hour 10 to 15 mins', 75],
    ['Prep 20 mins plus 1 hour marinating, cook 30 mins', 110],
    ['Prep 20 mins plus marinating, cook 30 mins', null],
    ['Prep 20 mins, chill overnight', null],
    ['Overnight', null],
    ['2 days', null],
    ['Active 20 mins', null],
    ['Prep 15', null],
    ['', null],
  ])('should read "%s" as %s', (printed, expected) => {
    expect(readPrintedTime(printed)).toBe(expected);
  });
});
