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
  const texts = (selector: string) => [...page().querySelectorAll(selector)].map(element => element.textContent?.replace(/\s+/g, ' ').trim());
  /** The recipes in reading order. */
  const names = () => texts('.lines .name');
  const large = () => page().querySelector('.first h2')?.textContent;
  const title = () => page().querySelector('h1')?.textContent;
  const link = (start: string) =>
    [...page().querySelectorAll<HTMLAnchorElement>('.contents a, .tab')].find(a => a.textContent?.trim().startsWith(start))!;
  const chip = (start: string) =>
    [...page().querySelectorAll<HTMLButtonElement>('.chip')].find(c => c.textContent?.trim().startsWith(start))!;
  const summary = () => page().querySelector('.summary [role="status"]')?.textContent;
  const search = () => page().querySelector<HTMLInputElement>('.search')!;
  const address = () => TestBed.inject(Router).url;

  async function open(url: string, respond = (request: TestRequest) => request.flush(RECIPES)) {
    await harness.navigateByUrl(url);
    // Answer the request here, so the test never needs the real API.
    respond(TestBed.inject(HttpTestingController).expectOne(request => request.url.endsWith('/GetRecipes')));
    await harness.fixture.whenStable();
  }

  async function press(button: HTMLElement) {
    button.click();
    await harness.fixture.whenStable();
  }

  async function openRecipe(recipe: { id: number }) {
    await harness.navigateByUrl(`/recipes/${recipe.id}`);
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith(`/${recipe.id}/recipeid`)).flush(recipe);
    await harness.fixture.whenStable();
  }
  const backLink = () => page().querySelector('.back-link');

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
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('should open at the contents, with a count for each chapter and what is on the menu', async () => {
    await open('/recipes', request => request.flush([...RECIPES, { ...RECIPES[0], id: 10, name: 'Ramen', types: ['On the menu'] }]));

    expect(title()).toBe('Contents');
    expect(summary()).toBe('4 recipes');
    expect(texts('.contents a').filter(text => !text?.endsWith('0'))).toEqual(['On the menu1', 'Mains2', 'Salads1', 'Not sorted yet1']);
    expect(texts('.menu .name')).toEqual(['Ramen']);
  });

  it('should open a chapter from the contents or its tab', async () => {
    await open('/recipes');

    await press(link('Mains'));
    expect(title()).toBe('Mains');
    expect(page().querySelector('.first')?.getAttribute('href')).toBe('/recipes/9');
    expect(names()).toEqual(['Pasta salad', 'Curry']);
    expect(address()).toBe('/recipes?type=Main');

    await press([...page().querySelectorAll<HTMLElement>('.tab')].at(-1)!);
    expect(title()).toBe('Not sorted yet');
    expect(names()).toEqual(['Pizza']);
    expect(page().querySelector('.tab[aria-current]')?.textContent?.trim()).toBe('Not sorted yet');
  });

  it('should open the first chapter of an address with several', async () => {
    await open('/recipes?type=Salad&type=Main');
    expect([title(), summary()]).toEqual(['Mains', '2 recipes']);
  });

  it('should have the chapter for recipes without a type while it is open, even when it is empty', async () => {
    await open('/recipes?type=Not%20sorted%20yet', request => request.flush([RECIPES[1]]));
    expect([title(), ...texts('.kicker')]).toEqual(['Not sorted yet', 'Chapter 12']);
    expect(page().querySelector('.tab[aria-current]')?.textContent?.trim()).toBe('Not sorted yet');
    expect(texts('.message')).toEqual(['No recipes in this chapter yet.']);
  });

  it('should show the whole menu in the contents, and be as far down in it when returning', async () => {
    const menu = (count: number) => Array.from({ length: count }, (_, id) => ({ ...RECIPES[0], id, types: ['On the menu'] }));
    await open('/recipes', request => request.flush(menu(20)));
    expect(texts('.menu .name')).toHaveLength(20);

    page().querySelector('.menu-list')!.scrollTop = 500;
    await openRecipe(RECIPES[1]);
    await open('/recipes', request => request.flush(menu(20)));
    expect(page().querySelector('.menu-list')!.scrollTop).toBe(500);
  });

  it('should say when a chapter is empty', async () => {
    await open('/recipes?type=Bread');
    expect(texts('.message')).toEqual(['No recipes in this chapter yet.']);
  });

  describe('turning pages', () => {
    const many = Array.from({ length: 20 }, (_, index) => ({ ...RECIPES[1], id: index + 1, name: `Pie ${String(index + 1).padStart(2, '0')}` }));
    const shown = () => texts('.lines:not(.turned) .name');
    const turning = () => [...page().querySelectorAll<HTMLButtonElement>('.turning button')];
    const openMany = (url: string) => open(url, request => request.flush(many));

    it('should show a few recipes at a time, and keep the page in the address', async () => {
      await openMany('/recipes?type=Main');
      expect([shown()[0], shown().at(-1), shown().length]).toEqual(['Pie 01', 'Pie 09', 9]);
      expect(turning().map(button => button.disabled)).toEqual([true, false]);

      await press(turning()[1]);
      expect([shown()[0], shown().at(-1), large()]).toEqual(['Pie 10', 'Pie 18', 'Pie 10']);
      expect(turning().map(button => button.disabled)).toEqual([false, false]);
      expect(texts('.turning span')).toEqual(['Page 2 of 3']);
      expect(address()).toBe('/recipes?type=Main&page=2');
      expect(TestBed.inject(RecipeListAddress).queryParams).toEqual({ type: ['Main'], page: 2 });
    });

    it('should open at the page in the address, or the last one there is', async () => {
      await openMany('/recipes?type=Main&page=9');
      expect(shown()[0]).toBe('Pie 19');
      expect(turning().map(button => button.disabled)).toEqual([false, true]);
    });

    it.each(['0', '-2', 'x', '1.5'])('should open at the first page for page=%s', async page => {
      await openMany(`/recipes?type=Main&page=${page}`);
      expect(shown()[0]).toBe('Pie 01');
    });

    it('should go back to the first page when a filter or the sorting changes', async () => {
      await openMany('/recipes?type=Main&page=2');
      await press(chip('Chicken'));
      expect(address()).toBe('/recipes?type=Main&with=Chicken');
      expect(shown()[0]).toBe('Pie 01');

      await press(turning()[1]);
      const sorting = page().querySelector<HTMLSelectElement>('.sort select')!;
      sorting.value = 'name';
      sorting.dispatchEvent(new Event('change'));
      await harness.fixture.whenStable();
      expect(address()).toBe('/recipes?type=Main&with=Chicken&sort=name');
      expect(shown()[0]).toBe('Pie 01');
    });

    it('should return to the same page from a recipe', async () => {
      await openMany('/recipes?type=Main&page=2');
      await openRecipe(many[9]);
      expect(backLink()?.getAttribute('href')).toBe('/recipes?type=Main&page=2');
      await openMany('/recipes?type=Main&page=2');
      expect(shown()[0]).toBe('Pie 10');
    });

    it('should show the recipe that is clicked in the large photo, until the page is turned', async () => {
      const scrolled = Element.prototype.scrollIntoView = vi.fn();
      vi.stubGlobal('matchMedia', () => ({ matches: false }));
      const picks = () => [...page().querySelectorAll<HTMLButtonElement>('.lines:not(.turned) .pick')];
      const current = () => texts('.current .name');
      await openMany('/recipes?type=Main');
      expect([large(), ...current()]).toEqual(['Pie 01', 'Pie 01']);

      await press(picks()[4]);
      expect([large(), ...current()]).toEqual(['Pie 05', 'Pie 05']);
      expect(page().querySelector('.first')?.getAttribute('href')).toBe('/recipes/5');
      expect(page().querySelector('.first .note'), 'only the first is the highest rated').toBeNull();
      expect(shown()[0], 'the list stays as it was').toBe('Pie 01');
      expect(scrolled).toHaveBeenCalledOnce();
      expect(address()).toBe('/recipes?type=Main');

      await openRecipe(many[7]);
      await openMany('/recipes?type=Main');
      expect(large(), 'after coming back from a recipe').toBe('Pie 05');

      await press(turning()[1]);
      expect(large()).toBe('Pie 10');
    });

    it('should flick through the chapter by swiping the large photo, across the pages on a wide screen', async () => {
      let wide = false;
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') || wide }));
      const swipe = async (distance: number) => {
        for (const [type, clientX] of [['pointerdown', 200], ['pointermove', 200 + distance], ['pointerup', 200 + distance]]) {
          const event = Object.assign(new Event(type as string), { pointerId: 1, isPrimary: true, pointerType: 'touch', clientX });
          page().querySelector('.first')!.dispatchEvent(event);
        }
        await harness.fixture.whenStable();
      };
      await openMany('/recipes?type=Main');
      await swipe(100);
      expect(large(), 'nothing comes before the first').toBe('Pie 01');

      for (let count = 0; count < 9; count++) await swipe(-100);
      expect([large(), ...texts('.current .name')]).toEqual(['Pie 10', 'Pie 10']);
      expect(address(), 'a phone shows every page').toBe('/recipes?type=Main');

      wide = true;
      await swipe(-100);
      expect([large(), address()]).toEqual(['Pie 11', '/recipes?type=Main&page=2']);
      await swipe(100);
      await swipe(100);
      expect([large(), address()]).toEqual(['Pie 09', '/recipes?type=Main']);
    });

    it('should have nothing to turn when it all fits', async () => {
      await open('/recipes?type=Main');
      expect(turning()).toEqual([]);
    });
  });

  describe('sorting', () => {
    const sorting = () => page().querySelector<HTMLSelectElement>('.sort select')!;

    async function sortBy(sort: string) {
      sorting().value = sort;
      sorting().dispatchEvent(new Event('change'));
      await harness.fixture.whenStable();
    }

    it('should start with the highest rated in a chapter, until another choice is made', async () => {
      await open('/recipes?type=Main');
      expect(sorting().value).toBe('highest');
      expect(names()).toEqual(['Pasta salad', 'Curry']);

      await sortBy('lowest');
      expect(names()).toEqual(['Curry', 'Pasta salad']);
      expect(address()).toBe('/recipes?type=Main&sort=lowest');

      await sortBy('highest');
      expect(address()).toBe('/recipes?type=Main');
    });

    it('should work together with the filters, and stay when they are cleared', async () => {
      await open('/recipes?sort=name');
      expect(sorting().value).toBe('name');
      expect(summary()).toBe('3 recipes');

      await press(link('Mains'));
      expect(names()).toEqual(['Curry', 'Pasta salad']);
      await press(chip('4 or more'));
      expect(address()).toBe('/recipes?type=Main&rating=4&sort=name');

      await press(page().querySelector<HTMLButtonElement>('.clear')!);
      expect(address()).toBe('/recipes?type=Main&sort=name');
      expect(sorting().value).toBe('name');
    });

    it('should be remembered for the way back from a recipe', async () => {
      await open('/recipes');
      await sortBy('newest');
      expect(TestBed.inject(RecipeListAddress).queryParams).toEqual({ sort: 'newest' });
    });
  });

  it('should filter with the buttons, update the counts and keep it all in the address', async () => {
    await open('/recipes');

    await press(link('Mains'));
    await press(chip('Vegetarian'));
    await press(chip('4 or more'));

    expect(names()).toEqual(['Pasta salad']);
    expect(summary()).toBe('1 of 2 recipes');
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

    await press(link('On the menu'));
    expect(slime('Little work').textContent?.trim()).toBe('1');
    await press(slime('Little work'));

    expect(names()).toEqual(['Stew']);
    expect(address()).toBe('/recipes?type=On%20the%20menu&effort=1');

    await press(slime('A lot of work'));
    expect(names()).toEqual(['Ramen', 'Stew']);
    await press(slime('Little work'));
    expect(names()).toEqual(['Ramen']);
  });

  it('should say what kind of dishes are on the menu, without the recipes already cooked', async () => {
    const plain = { servings: 2, ingredients: [], steps: [] };
    await open('/recipes?type=On%20the%20menu', request => request.flush([
      { id: 1, name: 'Stew', ...plain, types: ['On the menu', 'Main'] },
      { id: 2, name: 'Ramen', ...plain, types: ['On the menu', 'Main', 'Soup'] },
      { id: 3, name: 'Eggs', ...plain, types: ['Main'] },
    ]));

    expect(page().querySelector('.first, .pick'), 'these have no photo yet').toBeNull();
    expect(texts('.kind, .name')).toEqual(['Mains', 'Ramen', 'Stew', 'Soups', 'Ramen']);
    expect(summary()).toBe('2 recipes');
  });

  it('should keep the filters in another chapter', async () => {
    await open('/recipes?type=Salad&with=Vegetarian');
    await press(link('Mains'));
    expect(names()).toEqual(['Pasta salad']);
    expect(address()).toBe('/recipes?with=Vegetarian&type=Main');
  });

  it('should allow one rating at a time, and turn it off when pressed again', async () => {
    await open('/recipes');

    await press(chip('4 or more'));
    await press(chip('5 only'));
    expect([title(), ...names()]).toEqual(['Found', 'Pasta salad']);

    await press(chip('5 only'));
    expect(title()).toBe('Contents');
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

  it('should search the whole book from a chapter, without losing the box, then return to the chapter', async () => {
    await open('/recipes?type=Salad');
    const box = search();

    async function type(text: string) {
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    }

    await type('curry');
    expect([title(), summary(), ...names()]).toEqual(['Found', '1 of 3 recipes', 'Curry']);
    expect(search()).toBe(box);
    await type('');
    expect(title()).toBe('Salads');
  });

  it('should put the name in the address after a pause in typing', async () => {
    await open('/recipes');

    search().value = 'pasta';
    search().dispatchEvent(new Event('input'));

    await vi.waitFor(() => expect(address()).toBe('/recipes?name=pasta'));
  });

  it('should keep a space at the end of the search after a pause in typing', async () => {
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
    await open('/recipes?name=x&rating=4');
    expect(names()).toEqual([]);
    expect(page().querySelector('.message')?.textContent).toContain('No recipes match');
    expect(search().value).toBe('x');

    await press(page().querySelector<HTMLButtonElement>('.clear')!);

    expect(title()).toBe('Contents');
    expect(search().value).toBe('');
    expect(address()).toBe('/recipes');
  });

  it('should show the contents again when the Recipes button opens the plain address', async () => {
    await open('/recipes?type=Salad');
    expect(names()).toEqual(['Pasta salad']);

    await harness.navigateByUrl('/recipes');
    await harness.fixture.whenStable();

    expect(title()).toBe('Contents');
  });

  it('should return to the same chapter from a recipe', async () => {
    await open('/recipes');
    await press(link('Salads'));

    await harness.navigateByUrl('/recipes/9');
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/9/recipeid')).flush(RECIPES[2]);
    await harness.fixture.whenStable();

    expect(page().querySelector('.back-link')?.getAttribute('href')).toBe('/recipes?type=Salad');
    expect(page().querySelector('.back-link')?.textContent).toBe('← Back to Salads');
    expect(page().querySelector('.tab[aria-current]')?.textContent?.trim()).toBe('Salads');
  });

  it('should return to what was found from a recipe', async () => {
    await open('/recipes?rating=4');
    await openRecipe(RECIPES[2]);
    expect(backLink()?.textContent).toBe('← Back to what you found');
    expect(backLink()?.getAttribute('href')).toBe('/recipes?rating=4');
  });

  it('should have a tab for a recipe without a type', async () => {
    await open('/recipes');
    await openRecipe(RECIPES[0]);
    const tab = page().querySelector('.tab[aria-current]')!;
    expect([tab.textContent?.trim(), tab.getAttribute('aria-current')]).toEqual(['Not sorted yet', 'true']);
  });

  it('should have the filter buttons open again when returning to a chapter, but not in another one', async () => {
    const toggle = () => page().querySelector<HTMLButtonElement>('.filters-toggle')!;
    await open('/recipes?type=Main');
    await press(toggle());
    await openRecipe(RECIPES[2]);
    await open('/recipes?type=Main');
    expect(toggle().getAttribute('aria-expanded')).toBe('true');

    await openRecipe(RECIPES[2]);
    await open('/recipes?type=Salad');
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it('should be as far down as before when returning to a chapter, and start other pages at the top', async () => {
    const top = () => document.documentElement.scrollTop;
    await open('/recipes?type=Main');
    // As in a real browser, the page can't be scrolled any more once the list is gone.
    let position = 300;
    vi.spyOn(document.documentElement, 'scrollTop', 'get').mockImplementation(() => document.querySelector('app-book') ? position : 0);
    vi.spyOn(document.documentElement, 'scrollTop', 'set').mockImplementation(to => position = to);
    await harness.navigateByUrl('/recipes/9');
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/9/recipeid')).flush(RECIPES[2]);
    expect(top()).toBe(0);

    await open('/recipes?type=Main');
    expect(top()).toBe(300);
    await press(link('Salads'));
    expect(top()).toBe(0);
  });

  it('should remember the filters when a recipe page is refreshed', async () => {
    await open('/recipes?type=Salad');

    // A refresh starts the website again, so nothing in memory is left.
    const afterRefresh = TestBed.runInInjectionContext(() => new RecipeListAddress());

    expect(afterRefresh.queryParams).toEqual({ type: ['Salad'] });
  });

  it('should say when the recipes cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await open('/recipes', request => request.error(new ProgressEvent('error')));

    expect(page().querySelector('.message')?.textContent).toContain('could not be loaded');
  });
});
