/** Cooking fractions that are shown as a symbol instead of a decimal. */
const FRACTIONS = [
  { symbol: '½', top: 1, bottom: 2 },
  { symbol: '⅓', top: 1, bottom: 3 },
  { symbol: '⅔', top: 2, bottom: 3 },
  { symbol: '¼', top: 1, bottom: 4 },
  { symbol: '¾', top: 3, bottom: 4 },
  { symbol: '⅛', top: 1, bottom: 8 },
  { symbol: '⅜', top: 3, bottom: 8 },
  { symbol: '⅝', top: 5, bottom: 8 },
  { symbol: '⅞', top: 7, bottom: 8 },
];

/** Reads an amount such as "2", "0.5", "1/2", "1 1/2", "1 & 1/2" or "1½". Returns null if it can't. */
export function parseAmount(text: string): number | null {
  let value = text.replace('⁄', '/');
  for (const { symbol, top, bottom } of FRACTIONS) {
    value = value.replace(symbol, ` ${top}/${bottom} `);
  }
  value = value.trim();

  if (/^(\d+\.?\d*|\.\d+)$/.test(value)) {
    return finiteOrNull(Number(value));
  }

  // An optional whole number, then a fraction. The gap matters: "11/2" is eleven halves.
  const match = /^(?:(\d+)(?:\s*&\s*|\s+))?(\d+)\s*\/\s*(\d+)$/.exec(value);
  if (!match) return null;
  return finiteOrNull(Number(match[1] ?? 0) + Number(match[2]) / Number(match[3]));
}

/** Whether some text has a fraction, which is easily misread in a photo. */
export function hasFraction(text: string): boolean {
  return /\d\s*[/⁄]\s*\d/.test(text) || FRACTIONS.some(fraction => text.includes(fraction.symbol));
}

/** Shows an amount the way a recipe would: 0.5 as "½", 1.5 as "1½", 0.45 as "0.45". */
export function formatAmount(amount: number): string {
  const whole = Math.floor(amount);
  const fraction = FRACTIONS.find(f => Math.abs(amount - whole - f.top / f.bottom) < 0.001);
  if (fraction) {
    return `${whole || ''}${fraction.symbol}`;
  }
  return String(Number(amount.toFixed(3)));
}

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}
