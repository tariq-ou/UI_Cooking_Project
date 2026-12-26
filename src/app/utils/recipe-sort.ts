import { ParamMap, Params } from '@angular/router';
import { Recipe } from '../models/recipe.models';
import { ON_THE_MENU } from './recipe-categories';

export type RecipeSort = 'highest' | 'lowest' | 'least-work' | 'name' | 'newest';

export const DEFAULT_SORT: RecipeSort = 'highest';

export const SORTS: { value: RecipeSort; text: string }[] = [
  { value: 'highest', text: 'Highest rated' },
  { value: 'lowest', text: 'Lowest rated' },
  { value: 'least-work', text: 'Least work first' },
  { value: 'name', text: 'A to Z' },
  { value: 'newest', text: 'Newest first' },
];

/**
 * A sorted copy. Recipes with the same rating go from A to Z, and those with the same effort from quickest to longest.
 * Those without a rating, effort or time are always last. By rating, what still has to be cooked comes after those.
 */
export function sortRecipes(recipes: Recipe[], sort: RecipeSort): Recipe[] {
  const byName = (a: Recipe, b: Recipe) => a.name.trim().localeCompare(b.name.trim());
  const smallestFirst = (a: number | null | undefined, b: number | null | undefined) =>
    (a || Number.MAX_VALUE) - (b || Number.MAX_VALUE);
  // Rated, cooked but not rated, or still to cook.
  const stage = ({ rating, types }: Recipe) => rating ? 0 : types?.includes(ON_THE_MENU) ? 2 : 1;
  const byRating = (a: Recipe, b: Recipe) => {
    if (!a.rating || !b.rating) return stage(a) - stage(b);
    return sort === 'lowest' ? a.rating - b.rating : b.rating - a.rating;
  };
  return [...recipes].sort((a, b) => {
    if (sort === 'name') return byName(a, b);
    // Each new recipe gets a higher id.
    if (sort === 'newest') return Number(b.id) - Number(a.id);
    if (sort === 'least-work') {
      return smallestFirst(a.effort, b.effort) || smallestFirst(a.totalMinutes, b.totalMinutes) || byName(a, b);
    }
    return byRating(a, b) || byName(a, b);
  });
}

/** The sorting as it appears in the page address, such as ?sort=name. */
export function toSortParams(sort: RecipeSort): Params {
  return sort === DEFAULT_SORT ? {} : { sort };
}

/** Reads the page address. Anything that isn't a real choice is ignored. */
export function fromSortParams(params: ParamMap): RecipeSort {
  return SORTS.find(({ value }) => value === params.get('sort'))?.value ?? DEFAULT_SORT;
}
