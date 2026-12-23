import { convertToParamMap } from '@angular/router';
import { Recipe } from '../models/recipe.models';
import { countChosen, filterRecipes, fromQueryParams, NO_FILTER, RecipeFilter, toQueryParams } from './recipe-filter';

const recipe = (name: string, types: string[], madeWith: string[], rating: number | null): Recipe =>
  ({ name, types, madeWith, rating, servings: 1, ingredients: [], steps: [] });

const RECIPES = [
  recipe('Green salad', ['Side', 'Salad'], ['Vegetarian'], 4),
  recipe('Roast chicken', ['Main'], ['Chicken'], 5),
  recipe('Beef stew', ['Main'], ['Beef'], 3),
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
    ['part of a name, in any case', { name: ' SALAD ' }, ['Green salad', 'Halloumi Salad']],
    ['nothing when no recipe matches', { types: ['Bread'] }, []],
  ])('should show %s', (_, filter, expected) => {
    expect(filterRecipes(RECIPES, { ...NO_FILTER, ...filter }).map(r => r.name)).toEqual(expected);
  });
});

describe('the filter in the page address', () => {
  it('should come back the same', () => {
    const filter = { name: 'stew & dumplings', types: ['Main', 'Starter & snack'], madeWith: ['Beef'], rating: 3 };

    expect(fromQueryParams(convertToParamMap(toQueryParams(filter)))).toEqual(filter);
    expect(countChosen(filter)).toBe(4);
  });

  it('should leave the address clean without a filter', () => {
    expect(toQueryParams(NO_FILTER)).toEqual({});
  });

  it('should ignore choices that do not exist', () => {
    expect(fromQueryParams(convertToParamMap({ type: ['Pudding', 'Main'], with: 'Tofu', rating: '9' })))
      .toEqual({ ...NO_FILTER, types: ['Main'] });
  });
});
