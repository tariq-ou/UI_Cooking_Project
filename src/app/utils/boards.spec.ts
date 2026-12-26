import { Recipe } from '../models/recipe.models';
import { toBoards, toNotes } from './boards';

const recipe = (name: string, types?: string[]): Recipe => ({ name, types, servings: 1, ingredients: [], steps: [] });
const MENU = [recipe('Pie', ['On the menu']), recipe('Ramen', ['On the menu', 'Main', 'Soup']), recipe('Stew', ['On the menu', 'Main'])];

const summary = (recipes: Recipe[], chosen: string[]) =>
  toNotes(recipes, chosen).map(note => (note.startsKind ? `${note.kind}: ` : '') + note.recipe.name);

describe('toNotes', () => {
  it('should pin each recipe once, in the order given', () => {
    const recipes = [recipe('Toast'), recipe('Broth', ['Main', 'Soup']), recipe('Loaf', ['Bread'])];
    expect(summary(recipes, [])).toEqual(['Toast', 'Broth', 'Loaf']);
    expect(summary(recipes.slice(1, 2), ['Main', 'Soup'])).toEqual(['Broth']);
  });

  it('should group what is on the menu by kind of dish', () => {
    expect(summary(MENU, ['On the menu'])).toEqual(['Mains: Ramen', 'Stew', 'Soups: Ramen', 'Anything else: Pie']);
  });

  it('should only have the chosen kinds as headings', () => {
    expect(summary(MENU.slice(1), ['On the menu', 'Main'])).toEqual(['Mains: Ramen', 'Stew']);
  });

  it('should keep a recipe whose type this website does not know', () => {
    expect(summary([recipe('Shake', ['On the menu', 'Drink'])], ['On the menu'])).toEqual(['Anything else: Shake']);
  });
});

describe('toBoards', () => {
  const boards = (count: number) => toBoards(toNotes(Array.from({ length: count }, (_, n) => recipe(`${n}`)), [])).map(board => board.length);

  it('should pin eight to a board', () => {
    expect([boards(0), boards(8), boards(9), boards(38)]).toEqual([[], [8], [8, 1], [8, 8, 8, 8, 6]]);
  });
});
