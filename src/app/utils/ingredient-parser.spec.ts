import { parseIngredients } from './ingredient-parser';

/** One line as "amount | unit | name", with "?" in front when it needs checking. */
function read(line: string): string {
  const [{ ingredient, unclear }] = parseIngredients(line);
  return `${unclear ? '? ' : ''}${ingredient.amount} | ${ingredient.unit} | ${ingredient.name}`;
}

describe('parseIngredients', () => {
  it.each([
    // Amounts
    ['2 tbsp olive oil', '2 | tbsp | olive oil'],
    ['½ onion', '0.5 | count | onion'],
    ['1½ onions', '1.5 | count | onions'],
    ['1 ½ onions', '1.5 | count | onions'],
    ['1 1/2 cups flour, sifted', '1.5 | cups | flour, sifted'],
    ['1-1/2 cups milk', '1.5 | cups | milk'],
    ['1⁄2 cup milk', '0.5 | cup | milk'],
    ['1.5kg beef', '1.5 | kg | beef'],
    ['.5 tsp salt', '0.5 | tsp | salt'],
    ['1 and 1/2 cups flour', '1.5 | cups | flour'],
    ['1 and ½ cups flour', '1.5 | cups | flour'],
    ['1 & 1/2 cups flour', '1.5 | cups | flour'],
    ['2 and a half cups flour', '2.5 | cups | flour'],
    // Units
    ['750g beef mince', '750 | grams | beef mince'],
    ['50 g of butter', '50 | grams | butter'],
    ['¼ C milk', '0.25 | cup | milk'],
    ['1 T sugar', '1 | tbsp | sugar'],
    ['1 t salt', '1 | tsp | salt'],
    ['2 Tablespoons honey', '2 | tbsp | honey'],
    ['1 tbsp. honey', '1 | tbsp | honey'],
    ['1 l milk', '1 | litre | milk'],
    ['10fl oz cream', '10 | fl oz | cream'],
    ['1 can chickpeas', '1 | can | chickpeas'],
    ['pinch of salt', '1 | pinch | salt'],
    ['a handful of parsley', '1 | handful | parsley'],
    // Words that only look like units
    ['1 white wine', '1 | count | white wine'],
    ['4 burger patties', '4 | count | burger patties'],
    ['2 garlic cloves', '2 | count | garlic cloves'],
    ['3 cloves', '3 | count | cloves'],
    ['2 cloves, crushed', '2 | count | cloves, crushed'],
    ['2 limes', '2 | count | limes'],
    ['1 large egg', '1 | count | large egg'],
    ['1 T-bone steak', '1 | count | T-bone steak'],
    // Extra detail about the amount becomes a note
    ['2-3 cloves garlic', '2 | cloves (2-3) | garlic'],
    ['2 to 3 tbsp honey', '2 | tbsp (2-3) | honey'],
    ['2 or 3 tomatoes', '2 | count (2-3) | tomatoes'],
    ['10–12 basil leaves', '10 | count (10-12) | basil leaves'],
    ['1-1 1/2 cups stock', '1 | cups (1-1 1/2) | stock'],
    ['4 tomatoes (3-4)', '4 | count (3-4) | tomatoes'],
    ['2 heaped tbsp sugar', '2 | tbsp (heaped) | sugar'],
    ['1 large bunch parsley', '1 | bunch (large) | parsley'],
    ['300g/10½oz flour', '300 | grams (10½oz) | flour'],
    ['300ml/10fl oz double cream', '300 | ml (10fl oz) | double cream'],
    ['1 cup/8 fl oz milk', '1 | cup (8 fl oz) | milk'],
    ['300g (10½oz) flour', '300 | grams (10½oz) | flour'],
    ['2 x 400g tins tomatoes', '2 | tins (400g) | tomatoes'],
    ['2x400g tins of tomatoes', '2 | tins (400g) | tomatoes'],
    ['1 400g tin tomatoes', '1 | tin (400g) | tomatoes'],
    ['1 (14 oz) can tomatoes', '1 | can (14 oz) | tomatoes'],
    ['2 x onions', '2 | count | onions'],
    ['about 2 tbsp honey', '2 | tbsp (about) | honey'],
    ['~200ml water', '200 | ml (about) | water'],
    // No amount needed
    ['salt, to taste', '1 | to taste | salt'],
    ['Salt and pepper to taste', '1 | to taste | Salt and pepper'],
    ['parsley (to garnish)', '1 | to garnish | parsley'],
    ['parsley (chopped, to garnish)', '1 | to garnish | parsley (chopped)'],
    ['1 tsp salt, or to taste', '1 | tsp | salt, or to taste'],
    ['rice, to serve', '1 | to serve | rice'],
    ['Crusty bread to serve.', '1 | to serve | Crusty bread'],
    ['To serve: rice, pasta or bread.', '1 | to serve | rice, pasta or bread'],
    ['To garnish: parsley', '1 | to garnish | parsley'],
    ['To serve: 300g rice', '300 | grams | rice, to serve'],
    ['2 lemons, to serve', '2 | count | lemons, to serve'],
    ['To serve:', '0 | SubCategory | To serve'],
    // Section names
    ['For the sauce:', '0 | SubCategory | For the sauce'],
    ['Dressing---', '0 | SubCategory | Dressing'],
    // Symbols copied from a website
    ['• 1 egg', '1 | count | egg'],
    ['- 2\u00a0eggs', '2 | count | eggs'],
    ['▢ 3 eggs', '3 | count | eggs'],
  ])('should read "%s"', (line, expected) => {
    expect(read(line)).toBe(expected);
  });

  it.each([
    'a good glug of oil', 'salt and pepper', 'Burger Patties', 'juice of 1 lemon', 'Milk, 1 ounce',
    '5-spice powder', '7up', '1,000 ml water', '100g-150g flour', '2',
    '500g', '250 ml', '2 tins', '300g/10oz',
  ])('should keep "%s" whole and ask for a check', line => {
    expect(read(line)).toBe(`? 1 | as needed | ${line}`);
  });

  it.each([
    ['300g, plain flour', '? 300 | grams | plain flour'],
    ['2 slices, toasted', '? 2 | slices | toasted'],
    ['1 and a bit cups flour', '? 1 | count | and a bit cups flour'],
  ])('should ask for a check of the split "%s"', (line, expected) => {
    expect(read(line)).toBe(expected);
  });

  it('should ask for a check when something is left over after the amount', () => {
    expect(read('100 g - 150 g flour')).toBe('? 100 | grams | - 150 g flour');
  });

  it('should read a pasted list in order, skipping empty lines and rules', () => {
    const names = parseIngredients('1 egg\r\n\r\n  \n-----\nFor the top:\n2 tbsp sugar\n').map(p => p.ingredient.name);
    expect(names).toEqual(['egg', 'For the top', 'sugar']);
  });

  it.each([
    '2 heaped tbsp soft brown sugar (packed), plus extra', '1 (14 oz) can chopped tomatoes, drained (reserve juice)',
    'about 2-3 large handfuls fresh basil leaves', '300g/10½oz plain flour, plus extra for dusting',
    '100g-150g flour', '2 x 400g tins of cherry tomatoes (or 800g fresh)', 'a good glug of oil',
  ])('should not lose any word or number of "%s"', line => {
    const [{ ingredient }] = parseIngredients(line);
    const shown = `${ingredient.amount} ${ingredient.unit} ${ingredient.name}`;
    const words = line.match(/\d+½|\d+|[a-z]+/gi)!.filter(word => !['x', 'g', 'of'].includes(word));
    expect(words.filter(word => !shown.includes(word))).toEqual([]);
  });
});
