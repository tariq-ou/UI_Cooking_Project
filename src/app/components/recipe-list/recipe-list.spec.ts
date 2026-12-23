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
  const names = () => [...page().querySelectorAll('.card h2')].map(name => name.textContent);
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

  it('should show each recipe with a link to its page', async () => {
    await open('/recipes');

    expect(names()).toEqual(['Pizza', 'Curry', 'Pasta salad']);
    expect(page().querySelector('.card a')?.getAttribute('href')).toBe('/recipes/7');
    expect(summary()).toBe('3 recipes');
  });

  it('should show the balls of rated recipes only, and not let them be changed here', async () => {
    await open('/recipes');

    const cards = [...page().querySelectorAll('.card')];
    expect(cards.map(card => card.querySelectorAll('app-ball-rating img').length)).toEqual([0, 4, 5]);
    expect(cards[1].querySelector('input')).toBeNull();
  });

  it('should show the categories of sorted recipes', async () => {
    await open('/recipes');

    expect([...page().querySelectorAll('.card')].map(card => card.querySelector('.categories')?.textContent))
      .toEqual([undefined, 'Main · Chicken', 'Main · Salad · Vegetarian']);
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
    expect(page().querySelector('.filters-toggle')?.textContent?.trim()).toBe('Filters (3)');
    expect(address()).toBe('/recipes?type=Main&with=Vegetarian&rating=4');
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

  it('should say when the recipes cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await open('/recipes', request => request.error(new ProgressEvent('error')));

    expect(page().querySelector('.message')?.textContent).toContain('could not be loaded');
  });
});
