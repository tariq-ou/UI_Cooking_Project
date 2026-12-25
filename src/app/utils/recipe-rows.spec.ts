import { Recipe } from '../models/recipe.models';
import { toRows } from './recipe-rows';

const recipe = (name: string, types?: string[]): Recipe => ({ name, types, servings: 1, ingredients: [], steps: [] });
const RECIPES = [recipe('Toast'), recipe('Broth', ['Main', 'Soup']), recipe('Loaf', ['Bread']), recipe('Stew', ['Main']), recipe('Jam', [])];

const summary = (chosenTypes: string[], recipes = RECIPES) =>
  toRows(recipes, chosenTypes).map(row => `${row.heading}: ${row.recipes.map(r => r.name).join(', ')}`);

describe('toRows', () => {
  it('should make a row for each type that has recipes, with unsorted ones last', () => {
    expect(summary([])).toEqual(['Mains: Broth, Stew', 'Soups: Broth', 'Bread: Loaf', 'Not sorted yet: Toast, Jam']);
  });

  it('should put the recipes that have not been cooked yet first', () => {
    expect(summary([], [...RECIPES.slice(2, 4), recipe('Ramen', ['On the menu'])])).toEqual(['On the menu: Ramen', 'Mains: Stew', 'Bread: Loaf']);
  });

  it('should put pasta and noodles between the soups and the bread', () => {
    expect(summary([], [recipe('Loaf', ['Bread']), recipe('Udon', ['Noodles']), recipe('Penne', ['Pasta']), recipe('Broth', ['Soup'])]))
      .toEqual(['Soups: Broth', 'Pasta: Penne', 'Noodles: Udon', 'Bread: Loaf']);
  });

  it('should only make rows for the chosen types', () => {
    expect(summary(['Main', 'Salad'], RECIPES.slice(1, 4))).toEqual(['Mains: Broth, Stew']);
  });

  it('should also show what kind of dishes are on the menu, unless a kind is chosen', () => {
    const menu = [recipe('Ramen', ['On the menu', 'Main', 'Soup']), recipe('Pie', ['On the menu'])];
    expect(summary(['On the menu'], menu)).toEqual(['On the menu: Ramen, Pie', 'Mains: Ramen', 'Soups: Ramen']);
    expect(summary(['On the menu', 'Main'], menu.slice(0, 1))).toEqual(['On the menu: Ramen', 'Mains: Ramen']);
  });

  it('should make no rows without recipes', () => {
    expect(summary([], [])).toEqual([]);
  });
});
