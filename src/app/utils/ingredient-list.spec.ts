import { Ingredient } from '../models/recipe.models';
import { toIngredientSections, toShoppingList } from './ingredient-list';

const ingredient = (name: string, amount: number, unit: string): Ingredient => ({ name, amount, unit });

/** The only line shown for one ingredient. */
const lineFor = (...args: Parameters<typeof ingredient>) =>
  toIngredientSections([ingredient(...args)])[0].lines[0];

describe('toIngredientSections', () => {
  it.each([
    ['olive oil', 4, 'tbsp ', '4 tbsp', 'Olive oil', ''],
    ['bulgur', 0.5, 'cup', '½ cup', 'Bulgur', ''],
    ['Spring onions', 3, 'count', '3', 'Spring onions', ''],
    ['onion', 0.5, 'Count', '½', 'Onion', ''],
    ['Juice of a lemon', 2, 'count- (1.5 also works)', '2', 'Juice of a lemon', '1.5 also works'],
    ['spring onion', 4, '(4-5) count', '4', 'Spring onion', '4-5'],
    ['tomatos', 200, 'grams(3 or 4 tomatos)', '200 grams', 'Tomatos', '3 or 4 tomatos'],
    ['parsley', 1, 'LargeBunch', '1 large bunch', 'Parsley', ''],
    ['butter', 1, 'toCookWith', 'to cook with', 'Butter', ''],
    ['parsley', 1, 'toGarnish', 'to garnish', 'Parsley', ''],
    ['pasta', 1, 'asYouWIsh', 'as you wish', 'Pasta', ''],
    ['seeds from 8 cardamom pods', 1, 'as needed', 'as needed', 'Seeds from 8 cardamom pods', ''],
    ['tomatoes', 200, 'grams (3 (or 4) tomatoes)', '200 grams (3 (or 4) tomatoes)', 'Tomatoes', ''],
  ])('should show %s, %s %s', (name, amount, unit, shownAmount, shownName, note) => {
    expect(lineFor(name, amount, unit)).toEqual({ amount: shownAmount, name: shownName, note });
  });

  it.each([
    ['warm water', 3, '2-3 tbsp', '3 2-3 tbsp'],
    ['mint', 0, '0.5/1 cup', '0 0.5/1 cup'],
    ['butter', 2, 'toCookWith', '2 to cook with'],
    ['salt', 2, 'to taste', '2 to taste'],
  ])('should not hide the amount of %s, %s %s', (name, amount, unit, shownAmount) => {
    expect(lineFor(name, amount, unit).amount).toBe(shownAmount);
  });

  it('should group every spelling of "to taste" and "as needed" after the other ingredients', () => {
    const units = ['toTaste', 'ToTaste', 'totaste', 'to Taste', 'to taste ', 'taste', 'to-taste', 'to taste.'];
    const [section, ...others] = toIngredientSections([
      ...units.map((unit, i) => ingredient(`spice ${i}`, 1, unit)),
      ingredient('salt', 0, 'toTaste (go easy)'),
      ingredient('potato starch', 1, 'As needed'),
      ingredient('onion', 1, 'count'),
    ]);

    expect(others).toEqual([]);
    expect(section.asNeeded).toEqual(
      ['Spice 0', 'Spice 1', 'Spice 2', 'Spice 3', 'Spice 4', 'Spice 5', 'Spice 6', 'Spice 7', 'Salt (go easy)', 'Potato starch']);
    expect(section.lines.map(line => line.name)).toEqual(['Onion']);
  });

  it('should put everything to serve under its own heading, at the end', () => {
    const sections = toIngredientSections([
      ingredient('rice', 1, 'toServe'),
      ingredient('mince', 750, 'grams'),
      ingredient('lemons, to serve', 2, 'count'),
      ingredient('Sauce', 0, 'SubCategory'),
      ingredient('rolls', 4, 'to serve (warm)'),
      ingredient('stock', 1, 'cup'),
    ]);

    expect(sections.map(section => section.title)).toEqual(['', 'Sauce', 'To serve']);
    expect(sections[2].lines).toEqual([
      { amount: 'as needed', name: 'Rice', note: '' },
      { amount: '2', name: 'Lemons', note: '' },
      { amount: '4', name: 'Rolls', note: 'warm' },
    ]);
  });

  it('should use the "To serve" heading a recipe already has', () => {
    const sections = toIngredientSections([
      ingredient('TO SERVE', 0, 'SubCategory'),
      ingredient('chapatis', 1, 'as needed'),
      ingredient('rice', 1, 'to serve'),
    ]);

    expect(sections.map(section => [section.title, section.lines.map(line => line.name)])).toEqual([['TO SERVE', ['Chapatis', 'Rice']]]);
  });

  it('should turn section names into headings and keep each ingredient in its section', () => {
    const sections = toIngredientSections([
      ingredient('oil', 1, 'tbsp'),
      ingredient('MeatLoaf--------', 0, 'SubCategory'),
      ingredient('mince', 750, 'grams'),
      ingredient('salt', 0, 'toTaste'),
      ingredient('dressing', 0, 'step'),
      ingredient('honey', 1, 'tsp'),
    ]);

    expect(sections.map(s => [s.title, s.lines.map(line => line.name), s.asNeeded])).toEqual([
      ['', ['Oil'], []],
      ['MeatLoaf', ['Mince'], ['Salt']],
      ['Dressing', ['Honey'], []],
    ]);
  });

  it.each([
    ['Dressing', 'step (make first)', 'Dressing (make first)'],
    ['-----', 'SubCategory', '-----'],
  ])('should not lose text from the section name %s, %s', (name, unit, title) => {
    expect(toIngredientSections([ingredient(name, 0, unit)])[0].title).toBe(title);
  });

  it('should show nothing for a recipe without ingredients', () => {
    expect(toIngredientSections([])).toEqual([]);
  });
});

describe('toShoppingList', () => {
  it('should put each ingredient on its own line, name first, without section names', () => {
    const sections = toIngredientSections([
      ingredient('salt', 1, 'toTaste'),
      ingredient('onion', 1.5, 'count (small)'),
      ingredient('pasta', 1, 'as needed'),
      ingredient('Dressing', 0, 'step'),
      ingredient('honey', 2, 'tbsp'),
    ]);

    expect(toShoppingList(sections)).toBe('Onion (small), 1½\nSalt\nPasta\nHoney, 2 tbsp');
  });
});
