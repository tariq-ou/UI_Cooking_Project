import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { RecipeListComponent } from './recipe-list';
import { RecipeListAddress } from '../../services/recipe-list-address';
import { RecipeDetail } from '../recipe-detail/recipe-detail';

const RECIPES = [
  { id: 7, name: 'Pizza', servings: 2, ingredients: [], steps: [] },
  { id: 8, name: 'Curry', servings: 2, ingredients: [], steps: [], rating: 4, types: ['Main'], madeWith: ['Chicken'] },
  { id: 9, name: 'Pasta salad', servings: 2, ingredients: [], steps: [], rating: 5, types: ['Main', 'Salad'], madeWith: ['Vegetarian'] },
];

describe('RecipeListComponent', () => {
  let harness: RouterTestingHarness;
  const page = () => harness.routeNativeElement!;
  const text = (element: Element) => element.textContent?.trim();
  const names = (board: Element = page()) => [...board.querySelectorAll('app-recipe-note h3')].map(text);
  /** The notes with the heading above them, if they have one. */
  const kinds = () => [...page().querySelectorAll('.cell')].map(cell =>
    [cell.querySelector('h2.kind'), cell.querySelector('h3')].filter(part => !!part).map(text).join(': '));
  const chip = (start: string) =>
    [...page().querySelectorAll<HTMLButtonElement>('.chip, .sign')].find(c => c.textContent?.trim().startsWith(start))!;
  const summary = () => page().querySelector('.tools [role="status"]')?.textContent;
  const search = () => page().querySelector<HTMLInputElement>('.search')!;
  const address = () => TestBed.inject(Router).url;

  async function open(url: string, respond = (request: TestRequest) => request.flush(RECIPES)) {
    await harness.navigateByUrl(url);
    // Answer the request here, so the test never needs the real API.
    respond(TestBed.inject(HttpTestingController).expectOne(request => request.url.endsWith('/GetRecipes')));
    await harness.fixture.whenStable();
  }

  async function press(button: HTMLButtonElement) {
    button.click();
    await harness.fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'recipes', component: RecipeListComponent },
          { path: 'recipes/:id', component: RecipeDetail },
        ]),
      ]
    });
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('should pin every recipe to the board once, whatever its type', async () => {
    await open('/recipes');

    expect(names()).toEqual(['Pasta salad', 'Curry', 'Pizza']);
    expect(summary()).toBe('3 recipes');
  });

  describe('sorting', () => {
    const sorting = () => page().querySelector<HTMLSelectElement>('select.sort')!;

    async function sortBy(sort: string) {
      sorting().value = sort;
      sorting().dispatchEvent(new Event('change'));
      await harness.fixture.whenStable();
    }

    it('should start with the highest rated, until another choice is made', async () => {
      await open('/recipes');
      expect(sorting().value).toBe('highest');
      expect(names()).toEqual(['Pasta salad', 'Curry', 'Pizza']);

      await sortBy('lowest');
      expect(names()).toEqual(['Curry', 'Pasta salad', 'Pizza']);
      expect(address()).toBe('/recipes?sort=lowest');

      await sortBy('highest');
      expect(address()).toBe('/recipes');
    });

    it('should work together with the filters, and stay when they are cleared', async () => {
      await open('/recipes?sort=name');
      expect(sorting().value).toBe('name');
      expect(summary()).toBe('3 recipes');

      await press(chip('Main'));
      expect(names()).toEqual(['Curry', 'Pasta salad']);
      expect(address()).toBe('/recipes?type=Main&sort=name');

      await press(page().querySelector<HTMLButtonElement>('.clear')!);
      expect(address()).toBe('/recipes?sort=name');
      expect(sorting().value).toBe('name');
    });

    it('should be remembered for the way back from a recipe', async () => {
      await open('/recipes');
      await sortBy('newest');
      expect(TestBed.inject(RecipeListAddress).queryParams).toEqual({ sort: 'newest' });
    });
  });

  it('should show only the types whose sign is on, with several at once', async () => {
    await open('/recipes');

    await press(chip('Salads'));
    expect(names()).toEqual(['Pasta salad']);

    await press(chip('Mains'));
    expect(names()).toEqual(['Pasta salad', 'Curry']);
    expect(address()).toBe('/recipes?type=Main&type=Salad');

    await press(chip('Mains'));
    await press(chip('Salads'));
    expect(names()).toHaveLength(3);
  });

  it('should filter with the buttons, update the counts and keep it all in the address', async () => {
    await open('/recipes');

    await press(chip('Main'));
    await press(chip('Vegetarian'));
    await press(chip('4 or more'));

    expect(names()).toEqual(['Pasta salad']);
    expect(summary()).toBe('1 of 3 recipes');
    expect(chip('Chicken').querySelector('small')?.textContent).toBe('1');
    expect(chip('Beef').querySelector('small')?.textContent).toBe('0');
    expect(page().querySelector('.filters-toggle')?.textContent?.trim()).toBe('Filters (2)');
    expect(address()).toBe('/recipes?type=Main&with=Vegetarian&rating=4');
  });

  it('should show only the easy recipes that are still on the menu', async () => {
    const plain = { servings: 2, ingredients: [], steps: [] };
    await open('/recipes', request => request.flush([
      { id: 1, name: 'Stew', ...plain, types: ['On the menu'], effort: 1, totalMinutes: 240 },
      { id: 2, name: 'Ramen', ...plain, types: ['On the menu'], effort: 3, totalMinutes: 60 },
      { id: 3, name: 'Eggs', ...plain, types: ['Main'], effort: 1 },
      { id: 4, name: 'Pie', ...plain, types: ['On the menu'] },
    ]));
    const slime = (name: string) => page().querySelector<HTMLImageElement>(`.chip img[alt="${name}"]`)!.closest('button')!;

    await press(chip('On the menu'));
    expect(slime('Little work').textContent?.trim()).toBe('1');
    await press(slime('Little work'));

    expect(names()).toEqual(['Stew']);
    expect(address()).toBe('/recipes?type=On%20the%20menu&effort=1');

    await press(slime('A lot of work'));
    expect(names()).toEqual(['Ramen', 'Stew']);
    await press(slime('Little work'));
    expect(names()).toEqual(['Ramen']);
  });

  it('should group what is on the menu by kind of dish, without the recipes already cooked', async () => {
    const plain = { servings: 2, ingredients: [], steps: [] };
    await open('/recipes', request => request.flush([
      { id: 1, name: 'Stew', ...plain, types: ['On the menu', 'Main'] },
      { id: 2, name: 'Ramen', ...plain, types: ['On the menu', 'Main', 'Soup'] },
      { id: 3, name: 'Eggs', ...plain, types: ['Main'] },
      { id: 4, name: 'Naan', ...plain, types: ['Bread'] },
    ]));
    const count = (type: string) => chip(type).querySelector('small')?.textContent;

    await press(chip('On the menu'));
    expect(kinds()).toEqual(['Mains: Ramen', 'Stew', 'Soups: Ramen']);
    expect(summary()).toBe('2 of 4 recipes');
    expect([count('Main'), count('Soup'), count('Bread')]).toEqual(['2', '1', '0']);

    await press(chip('Soup'));
    expect(kinds()).toEqual(['Soups: Ramen']);
    expect([count('On the menu'), count('Main')]).toEqual(['1', '2']);

    await press(chip('Main'));
    expect(kinds()).toEqual(['Mains: Ramen', 'Stew', 'Soups: Ramen']);

    await press(chip('On the menu'));
    expect(kinds()).toEqual(['Eggs', 'Ramen', 'Stew']);
  });

  it('should allow one rating at a time, and turn it off when pressed again', async () => {
    await open('/recipes');

    await press(chip('4 or more'));
    await press(chip('5 only'));
    expect(names()).toEqual(['Pasta salad']);

    await press(chip('5 only'));
    expect(names()).toHaveLength(3);
    expect(address()).toBe('/recipes');
  });

  it('should filter by name while typing, and keep it in the address afterwards', async () => {
    await open('/recipes');

    search().value = 'PASTA';
    search().dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    expect(names()).toEqual(['Pasta salad']);

    search().dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    expect(address()).toBe('/recipes?name=PASTA');
  });

  it('should put the name in the address after a pause in typing', async () => {
    await open('/recipes');

    search().value = 'pasta';
    search().dispatchEvent(new Event('input'));

    await vi.waitFor(() => expect(address()).toBe('/recipes?name=pasta'));
  });

  it('should keep a space at the end while typing, for the next word', async () => {
    await open('/recipes');
    search().value = 'pasta ';
    search().dispatchEvent(new Event('input'));

    await vi.waitFor(() => expect(address()).toBe('/recipes?name=pasta'));
    await harness.fixture.whenStable();
    expect(search().value).toBe('pasta ');
  });

  it('should not come back to this page after leaving it while typing', async () => {
    await open('/recipes');
    search().value = 'pasta';
    search().dispatchEvent(new Event('input'));

    await harness.navigateByUrl('/recipes/9');
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/9/recipeid')).flush(RECIPES[2]);
    await new Promise(resolve => setTimeout(resolve, 400));

    expect(address()).toBe('/recipes/9');
  });

  it('should say when nothing matches, and clear everything', async () => {
    await open('/recipes?type=Bread&name=x');
    expect(names()).toEqual([]);
    expect(page().querySelector('.message')?.textContent).toContain('No recipes match');
    expect(search().value).toBe('x');

    await press(page().querySelector<HTMLButtonElement>('.clear')!);

    expect(names()).toHaveLength(3);
    expect(search().value).toBe('');
    expect(address()).toBe('/recipes');
  });

  it('should show every recipe again when the Recipes button opens the plain address', async () => {
    await open('/recipes?type=Salad');
    expect(names()).toEqual(['Pasta salad']);

    await harness.navigateByUrl('/recipes');
    await harness.fixture.whenStable();

    expect(names()).toHaveLength(3);
  });

  it('should return to the same filters from a recipe', async () => {
    await open('/recipes');
    await press(chip('Salad'));

    await harness.navigateByUrl('/recipes/9');
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/9/recipeid')).flush(RECIPES[2]);
    await harness.fixture.whenStable();

    expect(page().querySelector('.back-link')?.getAttribute('href')).toBe('/recipes?type=Salad');
  });

  it('should remember the filters when a recipe page is refreshed', async () => {
    await open('/recipes?type=Salad');

    // A refresh starts the website again, so nothing in memory is left.
    const afterRefresh = TestBed.runInInjectionContext(() => new RecipeListAddress());

    expect(afterRefresh.queryParams).toEqual({ type: ['Salad'] });
  });

  describe('boards', () => {
    const MANY = Array.from({ length: 20 }, (_, n) => ({
      id: n + 1, name: `Recipe ${String(n + 1).padStart(2, '0')}`, servings: 2, ingredients: [], steps: [],
      types: n < 10 ? ['On the menu', 'Main'] : ['Main', 'Soup'],
    }));
    const openMany = (url: string) => open(url, request => request.flush(MANY));
    const openBoard = () => names(page().querySelector('.notes:not(.turned)')!);
    const buttons = () => [...page().querySelectorAll<HTMLButtonElement>('.turning button')];
    const position = () => page().querySelector('.turning [role="status"]')?.textContent;

    /** Opens a recipe and comes back with the link on its page. */
    async function visitRecipe() {
      await harness.navigateByUrl('/recipes/9');
      TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/9/recipeid')).flush(MANY[8]);
      await harness.fixture.whenStable();
      await openMany(page().querySelector('.back-link')!.getAttribute('href')!);
    }

    it('should have nothing to turn when all recipes fit', async () => {
      await open('/recipes');
      expect(buttons()).toEqual([]);
    });

    it('should turn between boards of eight, and keep the open one in the address', async () => {
      await openMany('/recipes');
      expect(openBoard()).toHaveLength(8);
      expect(position()).toBe('Board 1 of 3');
      expect(buttons().map(button => button.disabled)).toEqual([true, false]);

      await press(buttons()[1]);
      await press(buttons()[1]);
      expect(openBoard()).toEqual(['Recipe 17', 'Recipe 18', 'Recipe 19', 'Recipe 20']);
      expect(buttons().map(button => button.disabled)).toEqual([false, true]);
      expect(address()).toBe('/recipes?board=3');

      await press(buttons()[0]);
      expect(position()).toBe('Board 2 of 3');
    });

    it('should go back to the first board when the recipes on it change', async () => {
      await openMany('/recipes?board=2');
      expect(openBoard()[0]).toBe('Recipe 09');

      await press(chip('Soups'));
      expect(position()).toBe('Board 1 of 2');
      expect(address()).toBe('/recipes?type=Soup');
    });

    it('should stay on the same board when the search box is left', async () => {
      await openMany('/recipes?name=recipe&board=2');
      search().dispatchEvent(new Event('change'));
      await harness.fixture.whenStable();
      expect(position()).toBe('Board 2 of 3');
      expect(address()).toBe('/recipes?name=recipe&board=2');
    });

    it('should be as far down after a refresh', async () => {
      await openMany('/recipes?board=2');
      document.documentElement.scrollTop = 500;
      window.dispatchEvent(new Event('pagehide'));

      // The refreshed page starts at the top, with nothing left in memory.
      harness.fixture.destroy();
      document.documentElement.scrollTop = 0;
      TestBed.inject(RecipeListAddress).queryParams = {};
      const again = TestBed.createComponent(RecipeListComponent);
      await again.whenStable();
      TestBed.inject(HttpTestingController).expectOne(request => request.url.endsWith('/GetRecipes')).flush(MANY);
      await again.whenStable();

      expect(document.documentElement.scrollTop).toBe(500);
    });

    it.each(['99', '-1', 'x', '1.5'])('should open a real board for the address board=%s', async board => {
      await openMany(`/recipes?board=${board}`);
      expect(position()).toBe(board === '99' ? 'Board 3 of 3' : 'Board 1 of 3');
    });

    it('should say the kind of dish again where it carries on over a new board', async () => {
      await openMany('/recipes?type=On%20the%20menu&board=2');
      expect(openBoard()).toEqual(['Recipe 09', 'Recipe 10']);
      expect([...page().querySelectorAll('.notes:not(.turned) .kind')].map(text)).toEqual(['Mains', '']);
    });

    it('should return from a recipe to the same board, as far down, with the filters open', async () => {
      await openMany('/recipes?board=2');
      await press(page().querySelector<HTMLButtonElement>('.filters-toggle')!);
      document.documentElement.scrollTop = 640;

      await visitRecipe();

      expect(position()).toBe('Board 2 of 3');
      expect(document.documentElement.scrollTop).toBe(640);
      expect(page().querySelector('.filter-groups')?.hasAttribute('hidden')).toBe(false);
    });

    it('should start at the top when a sign is pressed further down', async () => {
      await openMany('/recipes');
      document.documentElement.scrollTop = 640;
      await press(chip('Soups'));
      expect(document.documentElement.scrollTop).toBe(0);
    });
  });

  it('should say when the recipes cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await open('/recipes', request => request.error(new ProgressEvent('error')));

    expect(page().querySelector('.message')?.textContent).toContain('could not be loaded');
  });
});
