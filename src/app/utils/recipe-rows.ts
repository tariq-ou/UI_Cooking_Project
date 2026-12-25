import { Recipe } from '../models/recipe.models';
import { ON_THE_MENU, RECIPE_TYPES } from './recipe-categories';

export interface Row {
  heading: string;
  /** Missing for the recipes that have not been sorted. */
  type?: string;
  recipes: Recipe[];
}

const HEADINGS: Record<string, string> = {
  'Main': 'Mains',
  'Side': 'Sides',
  'Starter & snack': 'Starters & snacks',
  'Soup': 'Soups',
  'Salad': 'Salads',
  'Dessert & baking': 'Desserts & baking',
};

/**
 * One row for each type that has recipes. A recipe with two types is in both rows.
 * When the page is filtered by type, only those types get a row. On the menu alone keeps every row,
 * to show what kind of dishes they are.
 */
export function toRows(recipes: Recipe[], chosenTypes: string[]): Row[] {
  const types = chosenTypes.some(type => type !== ON_THE_MENU) ? chosenTypes : RECIPE_TYPES;
  const rows: Row[] = [
    ...types.map(type => ({
      heading: HEADINGS[type] ?? type,
      type,
      recipes: recipes.filter(recipe => recipe.types?.includes(type)),
    })),
    { heading: 'Not sorted yet', recipes: recipes.filter(recipe => !recipe.types?.length) },
  ];
  return rows.filter(row => row.recipes.length > 0);
}
