import { Recipe } from '../models/recipe.models';
import { ON_THE_MENU, RECIPE_TYPES, typeName } from './recipe-categories';

/** A recipe pinned to the board. What is on the menu is grouped by kind of dish. */
export interface Note {
  recipe: Recipe;
  kind?: string;
  /** The first of its kind, which has the heading. */
  startsKind?: boolean;
}

/** Two rows of four on a computer. An even number, so a phone with two columns has no gaps. */
export const NOTES_PER_BOARD = 8;

/**
 * The notes in the order they are pinned. With On the menu chosen they go under a heading for each kind of dish,
 * so a recipe that is two kinds is there twice. When kinds are chosen too, only those get a heading.
 */
export function toNotes(recipes: Recipe[], chosenTypes: string[]): Note[] {
  if (!chosenTypes.includes(ON_THE_MENU)) return recipes.map(recipe => ({ recipe }));

  const kinds = RECIPE_TYPES.filter(type => type !== ON_THE_MENU);
  const chosen = kinds.filter(kind => chosenTypes.includes(kind));
  const groups = [
    ...(chosen.length ? chosen : kinds).map(kind => ({
      kind: typeName(kind), recipes: recipes.filter(recipe => recipe.types?.includes(kind)),
    })),
    { kind: 'Anything else', recipes: recipes.filter(recipe => !recipe.types?.some(type => kinds.includes(type))) },
  ];
  return groups.flatMap(({ kind, recipes }) => recipes.map((recipe, index) => ({ recipe, kind, startsKind: index === 0 })));
}

export function toBoards(notes: Note[]): Note[][] {
  const boards: Note[][] = [];
  for (let start = 0; start < notes.length; start += NOTES_PER_BOARD) boards.push(notes.slice(start, start + NOTES_PER_BOARD));
  return boards;
}
