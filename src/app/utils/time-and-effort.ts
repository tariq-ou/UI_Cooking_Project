import { Recipe } from '../models/recipe.models';

export interface Effort {
  value: number;
  image: string;
  /** For screen readers only. On the page the slimes speak for themselves. */
  name: string;
  /** What to choose it for, shown when adding or editing a recipe. */
  guide: string;
}

/** How much work a recipe is, not how long it takes. The API accepts the same numbers in Recipe.cs. */
export const EFFORTS: Effort[] = [
  { value: 1, image: '/assets/effort/1.svg', name: 'Little work', guide: 'Not much to do, even if it simmers for hours' },
  { value: 2, image: '/assets/effort/2.svg', name: 'Some work', guide: 'A fair bit of chopping, or a few things on the go' },
  { value: 3, image: '/assets/effort/3.svg', name: 'A lot of work', guide: 'Lots of parts, or something new to you' },
];

export function effortOf(recipe: Pick<Recipe, 'effort'>): Effort | undefined {
  return EFFORTS.find(({ value }) => value === recipe.effort);
}

/** 45 is "45 min", and 105 is "1 h 45 min". Empty without a time. */
export function formatMinutes(total: number | null | undefined): string {
  if (!total) return '';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean).join(' ');
}

/** The two boxes on the form as one number, or null when both are empty. */
export function toMinutes(hours: number | null, minutes: number | null): number | null {
  return Math.round((hours ?? 0) * 60 + (minutes ?? 0)) || null;
}

const NUMBER = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔])`;
const HOUR = String.raw`(?:hours?|hrs?|h)(?![a-z])\.?`;
const MINUTE = String.raw`(?:minutes?|mins?|m)(?![a-z])\.?`;
/** "1 hour 20 mins", "1h20", "90 min" or "2 hours". */
const DURATION = new RegExp(String.raw`(${NUMBER})\s*${HOUR}(?:\s*(?:and\s+)?(${NUMBER})(?:\s*${MINUTE}|(?![\d\s]*[a-z])))?|(${NUMBER})\s*${MINUTE}`, 'gi');
/** The shorter end of "10–15 mins" or "1 hr to 1 hr 30". */
const SHORTER = new RegExp(String.raw`${NUMBER}\s*(?:${HOUR}\s*(?:${NUMBER}\s*)?)?(?:${MINUTE}\s*)?(?:[-–—]|to\s)\s*(?=${NUMBER})`, 'gi');
/** Anything else, such as "overnight" or "plus chilling", means there is more to it than the numbers say. */
const KNOWN = /\b(?:prep|preparation|cook|cooking|baking|bake|total|time|ready|in|takes?|about|and|plus|resting|rest|chilling|marinating|waiting|rising|proving)\b|[\s,;:.|/+()•·&–—-]/gi;
const FRACTIONS: Record<string, number> = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3 };

/** The minutes to leave out of "1 hr 15–20 mins", where the longer end doesn't repeat the hour. */
const SHORTER_MINUTES = new RegExp(String.raw`(${NUMBER}\s*${HOUR}\s*(?:and\s+)?)${NUMBER}\s*(?:${MINUTE}\s*)?(?:[-–—]|to\s)\s*(?=${NUMBER}\s*${MINUTE})`, 'gi');

/** The total of the times printed in a recipe, using the longer end of a range. Null when any of it is unclear. */
export function readPrintedTime(printed: string): number | null {
  const parts = printed.split(/(?=[,;|+•·(]|\b(?:plus|total|ready in)\b)/i).filter(part => /[a-z\d½¼¾⅓⅔]/i.test(part));
  // "Total 1 hour" already includes the others, but "Total: prep 20 mins, cook 40 mins" doesn't.
  const total = parts.findIndex(part => /\b(?:total|ready in)\b/i.test(part) && !/\b(?:prep|cook|bak)/i.test(part));
  let sum = 0;
  for (const [index, part] of parts.slice(Math.max(total, 0)).entries()) {
    const minutes = readPart(part);
    if (minutes === null) return null;
    if (total < 0 || index === 0 || /^(?:\+|plus\b)/i.test(part)) sum += minutes;
  }
  return Math.round(sum) || null;
}

function readPart(part: string): number | null {
  const longest = part.replace(SHORTER_MINUTES, '$1').replace(SHORTER, '');
  const times = [...longest.matchAll(DURATION)];
  if (!times.length || longest.replace(DURATION, '').replace(KNOWN, '')) return null;
  return times.reduce((sum, [, hours, extra, minutes]) => sum + toNumber(hours) * 60 + toNumber(extra) + toNumber(minutes), 0);
}

/** "1½", "1 1/2" and "1.5" are all 1.5. */
function toNumber(text = ''): number {
  return text.replace(/[½¼¾⅓⅔]/g, sign => ` ${FRACTIONS[sign]}`).trim().split(/\s+/).reduce((sum, part) => {
    const [top, bottom = 1] = part.split('/').map(Number);
    return sum + top / bottom;
  }, 0);
}
