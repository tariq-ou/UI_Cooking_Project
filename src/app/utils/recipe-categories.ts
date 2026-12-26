import { Recipe } from '../models/recipe.models';

/** For recipes that have not been cooked yet, whatever kind of dish they are. */
export const ON_THE_MENU = 'On the menu';

/** Stands in for a type, for the recipes that have none. */
export const UNSORTED = 'Not sorted yet';

/** The choices a recipe can be sorted by. The API keeps the same lists in RecipeCategories.cs, so change both together. */
export const RECIPE_TYPES = [
  ON_THE_MENU, 'Main', 'Breakfast & lunch', 'Side', 'Starter & snack', 'Salad', 'Soup', 'Pasta', 'Noodles', 'Bread', 'Dessert & baking'
];

export const MADE_WITH = ['Chicken', 'Beef', 'Lamb', 'Pork', 'Fish & seafood', 'Vegetarian'];

/**
 * The types whose chapters a recipe is in. A type this website doesn't know has no chapter, which can happen on a phone
 * that has the newest recipes but not the newest website. The recipe would be nowhere, so it counts as not sorted.
 */
export function chaptersOf(recipe: Recipe): string[] {
  const known = recipe.types?.filter(type => RECIPE_TYPES.includes(type)) ?? [];
  return known.length ? known : [UNSORTED];
}

/** Adds the choice, or removes it if it was already chosen. Keeps the order of the list. */
export function toggleChoice(all: string[], chosen: string[], choice: string): string[] {
  return all.filter(each => chosen.includes(each) !== (each === choice));
}
