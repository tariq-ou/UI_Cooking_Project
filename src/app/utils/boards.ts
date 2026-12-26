import { Recipe } from '../models/recipe.models';
import { ON_THE_MENU, RECIPE_TYPES, typeName } from './recipe-categories';

/** Recipes that hang together on the board. What is on the menu is grouped by kind of dish, under a plaque. */
export interface NoteGroup {
  recipes: Recipe[];
  /** The name on the plaque. */
  kind?: string;
  /** The recipe type it stands for, which has a drawing. */
  type?: string;
}

/**
 * The recipes in the order they are pinned. With On the menu chosen there is a group for each kind of dish,
 * so a recipe that is two kinds is there twice. When kinds are chosen too, only those get a group.
 */
export function toGroups(recipes: Recipe[], chosenTypes: string[]): NoteGroup[] {
  if (!chosenTypes.includes(ON_THE_MENU)) return recipes.length ? [{ recipes }] : [];

  const kinds = RECIPE_TYPES.filter(type => type !== ON_THE_MENU);
  const chosen = kinds.filter(kind => chosenTypes.includes(kind));
  return [
    ...(chosen.length ? chosen : kinds).map(type => ({
      type, kind: typeName(type), recipes: recipes.filter(recipe => recipe.types?.includes(type)),
    })),
    { kind: 'Anything else', recipes: recipes.filter(recipe => !recipe.types?.some(type => kinds.includes(type))) },
  ].filter(group => group.recipes.length);
}
