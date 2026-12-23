import { formatAmount, parseAmount } from './amounts';

describe('parseAmount', () => {
  it.each([
    ['2', 2],
    ['0', 0],
    ['0.5', 0.5],
    ['.5', 0.5],
    ['1/2', 0.5],
    [' 1 / 2 ', 0.5],
    ['1 1/2', 1.5],
    ['1 & 1/2', 1.5],
    ['1&1/2', 1.5],
    ['½', 0.5],
    ['1½', 1.5],
    ['1 ½', 1.5],
    ['1⁄2', 0.5],
    ['11/2', 5.5],
    ['1/3', 1 / 3],
  ])('reads "%s"', (text, expected) => {
    expect(parseAmount(text)).toBeCloseTo(expected, 10);
  });

  it.each(['', ' ', '-1', 'half', '1/0', '0/0', '1/2/3', '1.2.3', '.', '2-3', '1,5', '½½', '½0', '1½2', '1 cup'])(
    'rejects "%s"',
    text => {
      expect(parseAmount(text)).toBeNull();
    },
  );
});

describe('formatAmount', () => {
  it.each([
    [0, '0'],
    [2, '2'],
    [0.5, '½'],
    [1.5, '1½'],
    [1 / 3, '⅓'],
    [2 + 2 / 3, '2⅔'],
    [0.125, '⅛'],
    [0.13, '0.13'],
    [0.33, '0.33'],
    [0.45, '0.45'],
    [1.2, '1.2'],
    [750, '750'],
  ])('shows %d as "%s"', (amount, expected) => {
    expect(formatAmount(amount)).toBe(expected);
  });

  it('shows text that can be read back as the same amount', () => {
    for (const amount of [0, 0.125, 0.25, 1 / 3, 0.5, 0.45, 2 / 3, 1.75, 12, 750]) {
      expect(parseAmount(formatAmount(amount))).toBeCloseTo(amount, 10);
    }
  });
});
