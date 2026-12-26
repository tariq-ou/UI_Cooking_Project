import { convertToParamMap } from '@angular/router';
import { Recipe } from '../models/recipe.models';
import { fromSortParams, RecipeSort, sortRecipes, SORTS, toSortParams } from './recipe-sort';

const recipe = (id: number, name: string, rating?: number | null) =>
  ({ id, name, rating, servings: 2, ingredients: [], steps: [] }) as unknown as Recipe;

const RECIPES = [
  recipe(1, 'Unrated pie', null), recipe(2, 'soup', 3), recipe(3, 'Wraps', 5),
  recipe(4, 'Bread', 1), recipe(5, ' Lamb', 5), recipe(6, 'Apple cake'),
];

describe('sortRecipes', () => {
  it.each<[RecipeSort, string[]]>([
    ['highest', ['Lamb', 'Wraps', 'soup', 'Bread', 'Apple cake', 'Unrated pie']],
    ['lowest', ['Bread', 'soup', 'Lamb', 'Wraps', 'Apple cake', 'Unrated pie']],
    ['name', ['Apple cake', 'Bread', 'Lamb', 'soup', 'Unrated pie', 'Wraps']],
    ['newest', ['Apple cake', 'Lamb', 'Bread', 'Wraps', 'soup', 'Unrated pie']],
  ])('should sort by %s', (sort, expected) => {
    expect(sortRecipes(RECIPES, sort).map(r => r.name.trim())).toEqual(expected);
  });

  it.each<[RecipeSort, string[]]>([
    ['highest', ['Naan', 'Loaf', 'Paratha', 'Wraps', 'Carrot bread', 'Crêpes']],
    ['lowest', ['Loaf', 'Naan', 'Paratha', 'Wraps', 'Carrot bread', 'Crêpes']],
  ])('should put what still has to be cooked last by %s rating, unless it has one', (sort, expected) => {
    const menu = (recipe: Recipe) => ({ ...recipe, types: ['On the menu', 'Bread'] });
    const recipes = [
      menu(recipe(1, 'Crêpes')), recipe(2, 'Wraps'), menu(recipe(3, 'Carrot bread', null)), recipe(4, 'Loaf', 1),
      recipe(5, 'Paratha', null), menu(recipe(6, 'Naan', 4)),
    ];
    expect(sortRecipes(recipes, sort).map(r => r.name)).toEqual(expected);
  });

  it('should sort by least work, then the quickest, with those that say nothing last', () => {
    const planned = (name: string, effort?: number | null, totalMinutes?: number | null) => ({ ...recipe(1, name), effort, totalMinutes });
    const recipes = [
      planned('Pie'), planned('Ramen', 3, 20), planned('Stew', 1, 240), planned('Eggs', 1, 5), planned('Dal', 1), planned('Cake', 2, 90),
      planned('Buns', 2, 90), planned('Quick but no slime', null, 1),
    ];
    expect(sortRecipes(recipes, 'least-work').map(r => r.name))
      .toEqual(['Eggs', 'Stew', 'Dal', 'Buns', 'Cake', 'Ramen', 'Quick but no slime', 'Pie']);
  });

  it('should leave the original list as it was', () => {
    sortRecipes(RECIPES, 'name');
    expect(RECIPES.map(r => r.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('sorting in the page address', () => {
  it.each(SORTS.map(({ value }) => value))('should read back %s', sort => {
    expect(fromSortParams(convertToParamMap(toSortParams(sort)))).toBe(sort);
  });

  it('should keep the address short for the usual sorting, and ignore one it does not know', () => {
    expect(toSortParams('highest')).toEqual({});
    expect(fromSortParams(convertToParamMap({ sort: 'price' }))).toBe('highest');
  });
});
