import { Recipe } from '../models/recipe.models';
import { chapterTypes, Line, toLines, toSpreads } from './chapters';

const recipe = (name: string, types?: string[]): Recipe => ({ name, types, servings: 1, ingredients: [], steps: [] });
const recipes = (count: number, types?: string[]) => Array.from({ length: count }, (_, index) => recipe(`${index + 1}`, types));
const text = (lines: Line[]) => lines.map(line => line.recipe?.name ?? `[${line.heading}]`).join(' ');

describe('chapterTypes', () => {
  it('should have pasta and noodles between the soups and the bread', () => {
    expect(chapterTypes([]).slice(6, 10)).toEqual(['Soup', 'Pasta', 'Noodles', 'Bread']);
  });

  it('should only have a chapter for recipes without a type when there are some', () => {
    expect(chapterTypes([recipe('Pie', ['Main'])])).not.toContain('Not sorted yet');
    expect(chapterTypes([recipe('Pie', ['Main']), recipe('Jam', []), recipe('Toast')]).at(-1)).toBe('Not sorted yet');
    expect(chapterTypes([recipe('Tagine', ['Clay pot'])]).at(-1)).toBe('Not sorted yet');
  });
});

describe('toLines', () => {
  it('should list the recipes of a chapter in the order they came', () => {
    expect(text(toLines([recipe('Stew', ['Main']), recipe('Broth', ['Main', 'Soup'])], 'Main'))).toBe('Stew Broth');
  });

  it('should say what kind of dishes are on the menu', () => {
    const menu = [recipe('Ramen', ['On the menu', 'Main', 'Soup']), recipe('Pie', ['On the menu']), recipe('Stew', ['On the menu', 'Main'])];
    expect(text(toLines(menu, 'On the menu'))).toBe('[Mains] Ramen Stew [Soups] Ramen [Anything else] Pie');
  });
});

describe('toSpreads', () => {
  const pages = (lines: Line[], leftRoom?: number) => toSpreads(lines, leftRoom).map(({ left, right }) => [text(left), text(right)]);

  it('should always have one spread, even without recipes', () => {
    expect(pages([])).toEqual([['', '']]);
  });

  it('should fill the pages in reading order, without losing a recipe', () => {
    expect(pages(toLines(recipes(16), null))).toEqual([['1 2 3 4 5 6', '7 8 9 10 11 12 13 14 15'], ['16', '']]);
  });

  it('should leave the left pages free for something else', () => {
    expect(pages(toLines(recipes(10), 'Main'), 0)).toEqual([['', '1 2 3 4 5 6 7 8 9'], ['', '10']]);
  });

  it('should not leave a heading alone at the bottom of a page', () => {
    const lines: Line[] = [...toLines(recipes(5), null), { heading: 'Soups' }, { recipe: recipe('Broth') }];
    expect(pages(lines)).toEqual([['1 2 3 4 5', '[Soups] Broth']]);
  });
});
