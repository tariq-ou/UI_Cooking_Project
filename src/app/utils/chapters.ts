import { Recipe } from '../models/recipe.models';
import { chaptersOf, ON_THE_MENU, RECIPE_TYPES, UNSORTED } from './recipe-categories';

/** One line on a page: a recipe, or a heading above the ones that follow. */
export type Line = { heading: string; recipe?: undefined } | { heading?: undefined; recipe: Recipe };

/** Two facing pages of the book. */
export interface Spread {
  left: Line[];
  right: Line[];
}

const HEADINGS: Record<string, string> = {
  'Main': 'Mains',
  'Side': 'Sides',
  'Starter & snack': 'Starters & snacks',
  'Soup': 'Soups',
  'Salad': 'Salads',
  'Dessert & baking': 'Desserts & baking',
};

/** How many recipes fit on each page. The left one also has the heading and the search box. */
export const LEFT_PAGE = 6;
const RIGHT_PAGE = 8;
/** A heading takes less room than a recipe. */
const HEADING = 0.5;

/** The name of a type's chapter. */
export function chapterHeading(type: string): string {
  return HEADINGS[type] ?? type;
}

/** The chapters of the book. The one for recipes without a type is only there when it's needed. */
export function chapterTypes(recipes: Recipe[]): string[] {
  return recipes.some(recipe => chaptersOf(recipe).includes(UNSORTED)) ? [...RECIPE_TYPES, UNSORTED] : RECIPE_TYPES;
}

/**
 * The recipes of a chapter as lines. What is on the menu goes under a heading for each kind of dish,
 * so a recipe that is two kinds is there twice.
 */
export function toLines(recipes: Recipe[], type: string | null): Line[] {
  const plain = (some: Recipe[]) => some.map(recipe => ({ recipe }));
  if (type !== ON_THE_MENU) return plain(recipes);

  const kinds = RECIPE_TYPES.filter(kind => kind !== ON_THE_MENU);
  const groups = [
    ...kinds.map(kind => ({ heading: chapterHeading(kind), recipes: recipes.filter(recipe => recipe.types?.includes(kind)) })),
    { heading: 'Anything else', recipes: recipes.filter(recipe => !recipe.types?.some(kind => kinds.includes(kind))) },
  ];
  return groups.filter(group => group.recipes.length).flatMap(({ heading, recipes }) => [{ heading }, ...plain(recipes)]);
}

/** Divides the lines over pages. The first left page can hold less, when it has something else on it. */
export function toSpreads(lines: Line[], firstLeft = LEFT_PAGE): Spread[] {
  const left = [...lines];
  const spreads: Spread[] = [];
  do {
    spreads.push({ left: takePage(left, spreads.length ? LEFT_PAGE : firstLeft), right: takePage(left, RIGHT_PAGE) });
  } while (left.length);
  return spreads;
}

/** Takes the lines that fit, without leaving a heading alone at the bottom. */
function takePage(lines: Line[], room: number): Line[] {
  let used = 0;
  let count = 0;
  for (const line of lines) {
    const needed = line.recipe ? 1 : HEADING + 1;
    if (used + needed > room) break;
    used += line.recipe ? 1 : HEADING;
    count++;
  }
  return lines.splice(0, count);
}
