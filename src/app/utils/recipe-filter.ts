import { ParamMap, Params } from '@angular/router';
import { Recipe } from '../models/recipe.models';
import { MADE_WITH, ON_THE_MENU, RECIPE_TYPES, UNSORTED } from './recipe-categories';
import { EFFORTS } from './time-and-effort';

/**
 * Within types, made with or efforts, any choice matches. Across the groups, a recipe must match them all.
 * On the menu counts as a group of its own, so with Main it gives the mains that are on the menu.
 */
export interface RecipeFilter {
  name: string;
  types: string[];
  madeWith: string[];
  /** The lowest rating to show, or null for every recipe. */
  rating: number | null;
  efforts: number[];
}

export const RATINGS = [5, 4, 3];

export const NO_FILTER: RecipeFilter = { name: '', types: [], madeWith: [], rating: null, efforts: [] };

export function filterRecipes(recipes: Recipe[], filter: RecipeFilter): Recipe[] {
  const name = filter.name.trim().toLowerCase();
  return recipes.filter(recipe =>
    recipe.name.toLowerCase().includes(name)
    && (!filter.types.includes(ON_THE_MENU) || !!recipe.types?.includes(ON_THE_MENU))
    && matchesAny(recipe.types?.length ? recipe.types : [UNSORTED], filter.types.filter(type => type !== ON_THE_MENU))
    && matchesAny(recipe.madeWith, filter.madeWith)
    && (filter.efforts.length === 0 || filter.efforts.includes(recipe.effort ?? 0))
    && (filter.rating === null || (recipe.rating ?? 0) >= filter.rating));
}

function matchesAny(has: string[] | undefined, wanted: string[]): boolean {
  return wanted.length === 0 || wanted.some(choice => has?.includes(choice));
}

/** How many filter buttons are on. The type isn't one, as it has a chapter of its own. */
export function countChosen(filter: RecipeFilter): number {
  return filter.madeWith.length + filter.efforts.length + (filter.rating === null ? 0 : 1);
}

/** The filter as it appears in the page address, such as ?type=Main&rating=4. */
export function toQueryParams(filter: RecipeFilter): Params {
  return {
    ...(filter.name.trim() && { name: filter.name.trim() }),
    ...(filter.types.length && { type: filter.types }),
    ...(filter.madeWith.length && { with: filter.madeWith }),
    ...(filter.rating !== null && { rating: filter.rating }),
    ...(filter.efforts.length && { effort: filter.efforts.map(String) }),
  };
}

/** Reads the page address. Anything that isn't a real choice is ignored. */
export function fromQueryParams(params: ParamMap): RecipeFilter {
  const rating = Number(params.get('rating'));
  return {
    name: params.get('name') ?? '',
    types: [...RECIPE_TYPES, UNSORTED].filter(type => params.getAll('type').includes(type)),
    madeWith: MADE_WITH.filter(food => params.getAll('with').includes(food)),
    rating: RATINGS.includes(rating) ? rating : null,
    efforts: EFFORTS.map(({ value }) => value).filter(effort => params.getAll('effort').includes(String(effort))),
  };
}
