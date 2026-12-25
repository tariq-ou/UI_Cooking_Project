import { ParamMap, Params } from '@angular/router';
import { Recipe } from '../models/recipe.models';

export type RecipeSort = 'highest' | 'lowest' | 'name' | 'newest';

export const DEFAULT_SORT: RecipeSort = 'highest';

export const SORTS: { value: RecipeSort; text: string }[] = [
  { value: 'highest', text: 'Highest rated' },
  { value: 'lowest', text: 'Lowest rated' },
  { value: 'name', text: 'A to Z' },
  { value: 'newest', text: 'Newest first' },
];

/** A sorted copy. Recipes with the same rating go from A to Z, and those without one are always last. */
export function sortRecipes(recipes: Recipe[], sort: RecipeSort): Recipe[] {
  const byName = (a: Recipe, b: Recipe) => a.name.trim().localeCompare(b.name.trim());
  const byRating = (a: Recipe, b: Recipe) => {
    if (!a.rating || !b.rating) return Number(!a.rating) - Number(!b.rating);
    return sort === 'lowest' ? a.rating - b.rating : b.rating - a.rating;
  };
  return [...recipes].sort((a, b) => {
    if (sort === 'name') return byName(a, b);
    // Each new recipe gets a higher id.
    if (sort === 'newest') return Number(b.id) - Number(a.id);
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
