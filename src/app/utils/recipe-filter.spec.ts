import { convertToParamMap } from '@angular/router';
import { Recipe } from '../models/recipe.models';
import { countChosen, filterRecipes, fromQueryParams, NO_FILTER, RecipeFilter, toQueryParams } from './recipe-filter';

const recipe = (name: string, types: string[], madeWith: string[], rating: number | null, effort?: number): Recipe =>
  ({ name, types, madeWith, rating, effort, servings: 1, ingredients: [], steps: [] });

const RECIPES = [
  recipe('Green salad', ['Side', 'Salad'], ['Vegetarian'], 4, 1),
  recipe('Roast chicken', ['Main'], ['Chicken'], 5, 2),
  recipe('Beef stew', ['Main'], ['Beef'], 3, 1),
  recipe('Halloumi Salad', ['Main', 'Salad'], ['Vegetarian'], null),
  { name: 'Not sorted', servings: 1, ingredients: [], steps: [] },
];

describe('filterRecipes', () => {
  it.each<[string, Partial<RecipeFilter>, string[]]>([
    ['everything without a filter', {}, RECIPES.map(r => r.name)],
    ['either of two types', { types: ['Side', 'Main'] }, ['Green salad', 'Roast chicken', 'Beef stew', 'Halloumi Salad']],
    ['either of two foods', { madeWith: ['Chicken', 'Beef'] }, ['Roast chicken', 'Beef stew']],
    ['only what matches both groups', { types: ['Main'], madeWith: ['Vegetarian'] }, ['Halloumi Salad']],
    ['the rating or higher, without unrated recipes', { rating: 4 }, ['Green salad', 'Roast chicken']],
    ['one slime, without recipes that have none', { efforts: [1] }, ['Green salad', 'Beef stew']],
    ['either of two slimes', { efforts: [1, 2] }, ['Green salad', 'Roast chicken', 'Beef stew']],
    ['only what matches the type and slime', { types: ['Main'], efforts: [1] }, ['Beef stew']],
    ['part of a name, in any case', { name: ' SALAD ' }, ['Green salad', 'Halloumi Salad']],
    ['recipes without a type', { types: ['Not sorted yet'] }, ['Not sorted']],
    ['nothing when no recipe matches', { types: ['Bread'] }, []],
  ])('should show %s', (_, filter, expected) => {
    expect(filterRecipes(RECIPES, { ...NO_FILTER, ...filter }).map(r => r.name)).toEqual(expected);
  });

  it('should count a recipe as not sorted when this website does not know its type', () => {
    const recipes = [recipe('Tagine', ['Clay pot'], [], null), recipe('Hotpot', ['Clay pot', 'Main'], [], null)];
    expect(filterRecipes(recipes, { ...NO_FILTER, types: ['Not sorted yet'] }).map(r => r.name)).toEqual(['Tagine']);
  });
});

describe('the filter in the page address', () => {
  it('should come back the same', () => {
    const filter = { name: 'stew & dumplings', types: ['Main', 'Starter & snack'], madeWith: ['Beef'], rating: 3, efforts: [1, 3] };

    expect(fromQueryParams(convertToParamMap(toQueryParams(filter)))).toEqual(filter);
    expect(countChosen(filter), 'the types are chapters, not filters').toBe(4);
  });

  it('should leave the address clean without a filter', () => {
    expect(toQueryParams(NO_FILTER)).toEqual({});
  });

  it('should ignore choices that do not exist', () => {
    expect(fromQueryParams(convertToParamMap({ type: ['Pudding', 'Main'], with: 'Tofu', rating: '9', effort: ['4', 'x'] })))
      .toEqual({ ...NO_FILTER, types: ['Main'] });
  });
});
