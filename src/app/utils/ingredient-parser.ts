import { Ingredient } from '../models/recipe.models';
import { parseAmount } from './amounts';

export interface ParsedIngredient {
  ingredient: Ingredient;
  /** True when part of the line couldn't be read, so a person should check it. */
  unclear: boolean;
}

/** Unit saved for a section name such as "For the sauce", together with an amount of 0. */
export const SECTION_UNIT = 'SubCategory';

/** Only these words count as units, so the "burger" in "4 burger buns" stays in the name. */
const UNITS: Record<string, string> = {
  ...spellings('grams', 'g gr gram grams'),
  ...spellings('kg', 'kg kgs kilo kilos kilogram kilograms'),
  ...spellings('ml', 'ml mls millilitre millilitres milliliter milliliters'),
  ...spellings('litre', 'l litre liter'),
  ...spellings('litres', 'litres liters'),
  ...spellings('tbsp', 'tbsp tbsps tbs tablespoon tablespoons'),
  ...spellings('tsp', 'tsp tsps teaspoon teaspoons'),
  ...spellings('cup', 'c cup'),
  ...spellings('oz', 'oz ounce ounces'),
  ...spellings('lb', 'lb lbs pound pounds'),
  'fl oz': 'fl oz',
  // American recipes use "T" for tablespoons and "t" for teaspoons; see unitFor.
  t: 'tsp',
  ...sameWords('cups pint pints pinch pinches handful handfuls bunch bunches can cans tin tins jar jars'),
  ...sameWords('pack packs packet packets sachet sachets bag bags block blocks clove cloves slice slices'),
  ...sameWords('stick sticks stalk stalks sprig sprigs knob knobs dash dashes splash splashes sheet sheets'),
};

/** Units that mean one when no number is given: "pinch of salt". */
const ONE_OF = /^(?:an?\s+)?(?=(?:pinch|handful|bunch|knob|dash|splash|sprig)\s)/i;

/** Units that are also an ingredient: "3 cloves". */
const ALSO_NAMES = ['clove', 'cloves'];

const NUMBER = String.raw`(?:\d+\s*&\s*\d+\/\d+|\d+\s+\d+\/\d+|\d+\/\d+|\d*\s?[½⅓⅔¼¾⅛⅜⅝⅞]|\d+\.\d+|\.\d+|\d+)`;
const AMOUNT = new RegExp(`^(${NUMBER})(?:\\s*(?:[-–—]|\\bto\\b|\\bor\\b)\\s*(${NUMBER}))?(?![\\d/.,½⅓⅔¼¾⅛⅜⅝⅞])\\s*`, 'i');
const ABOUT = new RegExp(`^(about|approx\\.?|approximately|around|roughly|~)\\s*(?=${NUMBER})`, 'i');
const UNIT = new RegExp(
  `^(${Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|').replace('fl oz', 'fl\\.?\\s?oz')})\\.?(?=[\\s,(/]|$)`, 'i');
const SIZE = /^(heaped|heaping|rounded|level|scant|generous|large|medium|small|big)\s+/i;
const WITHOUT_AMOUNT = /^([^\d½⅓⅔¼¾⅛⅜⅝⅞].*?)[,\s–-]*\(?\b(to taste|to serve|to garnish|to cook with|as needed|as you wish)\)?\.?$/i;
/** "To serve: rice or bread." */
const PURPOSE_FIRST = /^(to serve|to garnish)\s*:\s*(.+?)\.?$/i;

/** Reads one ingredient per line, such as "2 tbsp olive oil". Blank lines are skipped. */
export function parseIngredients(text: string): ParsedIngredient[] {
  return text
    .split(/\r?\n/)
    .map(line => line.replace(/\s+/g, ' ').replace('⁄', '/').trim().replace(/^(?:[•▢□☐]\s*|[*–-]\s+)/, ''))
    .filter(line => /[\p{L}\p{N}]/u.test(line))
    .map(parseLine);
}

function parseLine(line: string): ParsedIngredient {
  const section = /^(.*?)\s*(?::|-{3,})$/.exec(line);
  if (section) return clear(section[1], 0, SECTION_UNIT);

  const purpose = PURPOSE_FIRST.exec(line);
  if (purpose) {
    const unit = purpose[1].toLowerCase();
    const measured = parseMeasured(purpose[2]);
    if (!measured) return clear(purpose[2], 1, unit);
    // "To serve: 300g rice" keeps its amount.
    return { ...measured, ingredient: { ...measured.ingredient, name: `${measured.ingredient.name}, ${unit}` } };
  }

  const seasoning = WITHOUT_AMOUNT.exec(line);
  if (seasoning) {
    // "parsley (chopped, to garnish)" leaves its bracket open.
    const isOpen = seasoning[1].lastIndexOf('(') > seasoning[1].lastIndexOf(')');
    return clear(isOpen ? `${seasoning[1]})` : seasoning[1], 1, seasoning[2].toLowerCase());
  }

  return parseMeasured(line) ?? { ingredient: { name: line, amount: 1, unit: 'as needed' }, unclear: true };
}

/** Reads a line that starts with an amount. Returns null if it doesn't. */
function parseMeasured(line: string): ParsedIngredient | null {
  const notes: string[] = [];
  let rest = line;

  /** Removes a match from the start of what is left. */
  const take = (pattern: RegExp): RegExpExecArray | null => {
    const match = pattern.exec(rest);
    if (match) rest = rest.slice(match[0].length).trimStart();
    return match;
  };
  const takeUnit = (): string | null => {
    const match = take(UNIT);
    return match && unitFor(match[1]);
  };
  const takeBrackets = () => {
    const match = take(/^\(([^()]+)\)/);
    if (match) notes.push(match[1].trim());
  };

  const about = take(ABOUT);
  if (about) notes.push(about[1] === '~' ? 'about' : about[1].toLowerCase());

  // "1-1/2" is one and a half, not a range.
  rest = rest
    .replace(/^(\d+)-(\d+\/\d+)/, '$1 $2')
    .replace(/^(\d+) ?(?:and|&) ?a half\b/i, '$1 1/2')
    .replace(/^(\d+) ?(?:and|&) ?(?=\d+\/\d|[½⅓⅔¼¾⅛⅜⅝⅞])/i, '$1 ')
    .replace(ONE_OF, '1 ');
  const number = take(AMOUNT);
  const amount = number && parseAmount(number[1]);
  if (!number || amount === null) return null;
  if (number[2]) notes.push(`${number[1].trim()}-${number[2].trim()}`);

  // "2 x 400g tins" and "1 400g tin" are two tins and one tin.
  const pack = take(new RegExp(`^(?:[x×]\\s*)?(${NUMBER}\\s?(?:g|kg|ml|l|oz|lb))\\b`, 'i'));
  if (pack) notes.push(pack[1]);
  const times = pack || take(/^[x×]\s+/i);

  takeBrackets();
  const beforeUnit = rest;
  const size = take(SIZE);
  let unit = takeUnit();
  let hasComma = false;
  if (unit === null) {
    // The size describes the ingredient: "1 large egg".
    rest = beforeUnit;
    // Letters joined to the number belong to a word, as in "5-spice" or "7up".
    if (!times && !/\s$/.test(number[0])) return null;
  } else {
    const second = take(new RegExp(`^\\/\\s?(${NUMBER}\\s?(?:fl\\.?\\s?oz|[a-z]+))\\b`, 'i'));
    if (/^(?:,|$)/.test(rest) && ALSO_NAMES.includes(unit)) {
      unit = null;
      rest = beforeUnit;
    } else {
      if (size) notes.push(size[1].toLowerCase());
      if (second) notes.push(second[1]);
      takeBrackets();
      take(/^of\s+/i);
      // "300g, plain flour" is probably flour, but "2 slices, toasted" isn't "toasted".
      hasComma = take(/^,\s*/) !== null;
    }
  }

  // A number in brackets at the end is about the amount: "4 tomatoes (3-4)".
  const ending = /^(.+?)\s*\((\d[^()]*)\)$/.exec(rest);
  if (ending) {
    rest = ending[1];
    notes.push(ending[2]);
  }

  if (rest === '') return null;
  return {
    ingredient: { name: rest, amount, unit: withNotes(unit ?? 'count', notes) },
    unclear: hasComma || !/^[\p{L}(]/u.test(rest) || /^and\b/i.test(rest),
  };
}

function clear(name: string, amount: number, unit: string): ParsedIngredient {
  return { ingredient: { name, amount, unit }, unclear: false };
}

function unitFor(typed: string): string {
  if (typed === 'T') return 'tbsp';
  return UNITS[typed.toLowerCase().replace(/^fl\.?\s?oz$/, 'fl oz')];
}

function withNotes(unit: string, notes: string[]): string {
  return notes.length ? `${unit} (${notes.join(', ')})` : unit;
}

function spellings(unit: string, words: string): Record<string, string> {
  return Object.fromEntries(words.split(' ').map(word => [word, unit]));
}

function sameWords(words: string): Record<string, string> {
  return Object.fromEntries(words.split(' ').map(word => [word, word]));
}
