import { Recipe } from '../models/recipe.models';
import { ON_THE_MENU, RECIPE_TYPES, typeName } from './recipe-categories';

/** Recipes that hang together on the board, under a plaque when they are grouped by kind of dish. */
export interface NoteGroup {
  recipes: Recipe[];
  /** The name on the plaque. */
  kind?: string;
  /** The recipe type it stands for, which has a drawing. */
  type?: string;
}

/**
 * The recipes in the order they are pinned. There is a group for each chosen kind of dish, or for every kind
 * when only On the menu is chosen. A recipe that is two of those kinds is there twice.
 */
export function toGroups(recipes: Recipe[], chosenTypes: string[]): NoteGroup[] {
  if (!chosenTypes.length) return recipes.length ? [{ recipes }] : [];

  const kinds = RECIPE_TYPES.filter(type => type !== ON_THE_MENU);
  const chosen = kinds.filter(kind => chosenTypes.includes(kind));
  return [
    ...(chosen.length ? chosen : kinds).map(type => ({
      type, kind: typeName(type), recipes: recipes.filter(recipe => recipe.types?.includes(type)),
    })),
    { kind: 'Anything else', recipes: recipes.filter(recipe => !recipe.types?.some(type => kinds.includes(type))) },
  ].filter(group => group.recipes.length);
}
