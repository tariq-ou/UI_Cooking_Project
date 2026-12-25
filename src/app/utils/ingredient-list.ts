import { Ingredient } from '../models/recipe.models';
import { formatAmount } from './amounts';
import { capitalise } from './tools';

export interface IngredientLine {
  amount: string;
  name: string;
  note: string;
}

export interface IngredientSection {
  /** Empty for ingredients listed before any section name. */
  title: string;
  lines: IngredientLine[];
  /** Everything to taste or as needed, for one line below the others. */
  asNeeded: string[];
}

/** Units people spell in several ways, by their lowercase text without spaces, dots or dashes. */
const UNIT_WORDS: Record<string, string> = {
  count: '',
  handful: 'handful',
  largebunch: 'large bunch',
  taste: 'to taste',
  totaste: 'to taste',
  tocookwith: 'to cook with',
  toserve: 'to serve',
  togarnish: 'to garnish',
  asneeded: 'as needed',
  asyouwish: 'as you wish',
};

/** Units that need no number: "to garnish", not "1 to garnish". */
const WITHOUT_AMOUNT = ['to taste', 'to cook with', 'to garnish', 'as needed', 'as you wish'];

/** How "300g rice, to serve" is saved, as its unit is taken by the amount. */
const MEASURED_TO_SERVE = /,\s*to serve$/i;

/** Units that mark a row as a section name, such as "Dressing", when its amount is 0. */
const SECTION_UNITS = ['subcategory', 'step'];

/** Arranges saved ingredients for reading. Wording it doesn't recognise is shown as it was saved. */
export function toIngredientSections(ingredients: Ingredient[]): IngredientSection[] {
  const sections: IngredientSection[] = [];
  const toServe: IngredientLine[] = [];

  for (const ingredient of ingredients) {
    const name = capitalise(ingredient.name.trim());
    const { unit, note } = readUnit(ingredient.unit);

    if (isSectionName(ingredient)) {
      const title = name.replace(/[\s-]+$/, '') || name;
      sections.push({ title: withNote(title, note), lines: [], asNeeded: [] });
      continue;
    }

    if (unit === 'to serve') {
      const amount = [0, 1].includes(ingredient.amount) ? 'as needed' : formatAmount(ingredient.amount);
      toServe.push({ amount, name, note });
      continue;
    }
    if (MEASURED_TO_SERVE.test(name)) {
      const amount = `${formatAmount(ingredient.amount)} ${unit}`.trim();
      toServe.push({ amount, name: name.replace(MEASURED_TO_SERVE, ''), note });
      continue;
    }

    if (sections.length === 0) sections.push({ title: '', lines: [], asNeeded: [] });
    const section = sections[sections.length - 1];

    // Amounts had to be filled in, so 0 and 1 are placeholders here. Any other number was meant.
    const needsNoAmount = WITHOUT_AMOUNT.includes(unit) && [0, 1].includes(ingredient.amount);
    // A pasted line that couldn't be read, such as "seeds from 8 pods", is saved as needed, so a number keeps it in the list.
    const isAsNeeded = unit === 'to taste' || (unit === 'as needed' && !/\p{N}/u.test(name));
    if (needsNoAmount && isAsNeeded && !isToServe(section)) {
      section.asNeeded.push(withNote(name, note));
    } else {
      const amount = needsNoAmount ? unit : `${formatAmount(ingredient.amount)} ${unit}`.trim();
      section.lines.push({ amount, name, note });
    }
  }

  if (toServe.length > 0) {
    const own = sections.find(isToServe);
    if (own) own.lines.push(...toServe);
    else sections.push({ title: 'To serve', lines: toServe, asNeeded: [] });
  }
  return sections;
}

/** A "To serve" heading of the recipe's own. */
function isToServe(section: IngredientSection): boolean {
  return section.title.toLowerCase() === 'to serve';
}

/** One ingredient per line, name first, for pasting into a shopping list. Section names would become items, so they're left out. */
export function toShoppingList(sections: IngredientSection[]): string {
  return sections
    .flatMap(section => [
      ...section.lines.map(line => `${withNote(line.name, line.note)}, ${line.amount}`),
      ...section.asNeeded,
    ])
    .join('\n');
}

/** Whether a unit, such as "to taste", says enough without a number. */
export function needsNoAmount(unit: string): boolean {
  return ['to serve', ...WITHOUT_AMOUNT].includes(readUnit(unit).unit);
}

/** Whether a saved row is a section name, such as "Dressing", instead of an ingredient. */
export function isSectionName(ingredient: Ingredient): boolean {
  return ingredient.amount === 0 && SECTION_UNITS.includes(readUnit(ingredient.unit).unit.toLowerCase());
}

/** Splits "count- (1.5 also works)" into the unit and the note in brackets. */
function readUnit(text: string): { unit: string; note: string } {
  const notes = [...text.matchAll(/\(([^()]*)\)/g)].map(match => match[1].trim());
  const withoutNotes = text.replace(/\([^()]*\)/g, ' ');
  // Brackets inside brackets can't be split cleanly, so keep the text whole.
  if (/[()]/.test(withoutNotes)) return { unit: text.trim(), note: '' };

  const unit = withoutNotes.replace(/[\s-]+$/, '').trim();
  const word = UNIT_WORDS[unit.toLowerCase().replace(/[\s.-]/g, '')];
  return { unit: word ?? unit, note: notes.join(', ') };
}

function withNote(text: string, note: string): string {
  return note ? `${text} (${note})` : text;
}
