import { Recipe } from '../models/recipe.models';
import { toGroups } from './boards';

const recipe = (name: string, types?: string[]): Recipe => ({ name, types, servings: 1, ingredients: [], steps: [] });
const MENU = [recipe('Pie', ['On the menu']), recipe('Ramen', ['On the menu', 'Main', 'Soup']), recipe('Stew', ['On the menu', 'Main'])];

const summary = (recipes: Recipe[], chosen: string[]) =>
  toGroups(recipes, chosen).map(group => [group.kind, group.recipes.map(recipe => recipe.name).join(', ')].filter(Boolean).join(': '));

describe('toGroups', () => {
  it('should pin each recipe once, in the order given', () => {
    const recipes = [recipe('Toast'), recipe('Broth', ['Main', 'Soup']), recipe('Loaf', ['Bread'])];
    expect(summary(recipes, [])).toEqual(['Toast, Broth, Loaf']);
  });

  it('should group by the chosen kinds', () => {
    expect(summary(MENU.slice(1), ['Main'])).toEqual(['Mains: Ramen, Stew']);
    expect(summary(MENU.slice(1), ['Main', 'Soup'])).toEqual(['Mains: Ramen, Stew', 'Soups: Ramen']);
  });

  it('should group what is on the menu by kind of dish', () => {
    expect(summary(MENU, ['On the menu'])).toEqual(['Mains: Ramen, Stew', 'Soups: Ramen', 'Anything else: Pie']);
  });

  it('should only have the chosen kinds as headings', () => {
    expect(summary(MENU.slice(1), ['On the menu', 'Main'])).toEqual(['Mains: Ramen, Stew']);
  });

  it('should keep a recipe whose type this website does not know', () => {
    expect(summary([recipe('Shake', ['On the menu', 'Drink'])], ['On the menu'])).toEqual(['Anything else: Shake']);
  });
});
