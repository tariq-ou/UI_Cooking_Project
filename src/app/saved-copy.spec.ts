import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { App } from './app';
import { routes } from './app.routes';
import { OfflineApp } from './services/offline-app';
import { SAVES_RECIPES, watchConnection } from './services/saved-recipes';

const SOUP = { id: 7, name: 'Soup', servings: 2, rating: 2, types: ['Soup'], ingredients: [{ name: 'onion', amount: 2, unit: 'count' }], steps: ['Chop'] };

/** The whole app as it is on the phone, with and without the Mac. */
describe('the app on a phone', () => {
  let fixture: ComponentFixture<App>;
  const page = () => fixture.nativeElement as HTMLElement;
  const http = () => TestBed.inject(HttpTestingController);
  const notice = () => page().querySelector('app-saved-copy-notice')?.textContent?.replace(/\s+/g, ' ').trim();
  const button = (text: string) => [...page().querySelectorAll('button')].find(b => b.textContent?.trim() === text)!;
  /** The one request for the list that still counts, as asking again cancels the one before. */
  const list = () => {
    const waiting = http().match(request => request.url.endsWith('/GetRecipes')).filter(request => !request.cancelled);
    expect(waiting).toHaveLength(1);
    return waiting[0];
  };

  async function open(address: string) {
    await TestBed.inject(Router).navigateByUrl(address);
    await fixture.whenStable();
  }

  async function answer(recipes: object[]) {
    list().flush(recipes);
    await fixture.whenStable();
  }

  async function noAnswer() {
    list().error(new ProgressEvent('error'));
    await fixture.whenStable();
  }

  function start(copy?: object[]) {
    if (copy) localStorage.setItem('saved-recipes', JSON.stringify({ savedAt: '2026-12-20T15:04:00', recipes: copy }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([watchConnection])),
        provideHttpClientTesting(),
        provideRouter(routes),
        { provide: SAVES_RECIPES, useValue: true },
      ]
    });
    fixture = TestBed.createComponent(App);
  }

  beforeEach(() => {
    // Node has an unfinished localStorage of its own, which hides the test browser's.
    vi.stubGlobal('localStorage', sessionStorage);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    http().verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('should list the saved recipes at once, then the new ones', async () => {
    start([SOUP]);
    await open('/recipes');
    expect(page().querySelector('app-recipe-note h3')?.textContent).toBe('Soup');

    await answer([{ ...SOUP, name: 'Better soup' }]);
    expect(page().querySelector('app-recipe-note h3')?.textContent).toBe('Better soup');
    expect(notice()).toBe('');
  });

  it('should say on the home page whether all is up to date, but not above the recipes', async () => {
    const status = () => page().querySelector('app-sync-status [role=status]')?.textContent;
    start([SOUP]);
    await open('/');
    await answer([SOUP]);
    expect(status()).toContain('Up to date');

    await open('/recipes');
    http().match(request => request.url.endsWith('/GetRecipes')).filter(request => !request.cancelled).forEach(request => request.flush([SOUP]));
    await fixture.whenStable();
    expect(status()).toBeUndefined();
  });

  it('should open a saved recipe for reading only when the Mac cannot be reached', async () => {
    start([SOUP]);
    await open('/recipes/7');
    await noAnswer();

    expect(page().querySelector<HTMLButtonElement>('header [aria-label="Add Recipe"]')!.disabled).toBe(true);
    expect(page().querySelector('.ingredient-list')?.textContent).toContain('Onion');
    expect(notice()).toMatch(/^Can't reach your Mac\. These recipes were saved on .*You can read them, but not change them\. Try again$/);
    expect(['Edit', 'Delete', 'Export', 'Import'].map(name => button(name).disabled)).toEqual([true, true, true, true]);
    expect(page().querySelector('input[name="rating"]')).toBeNull();
  });

  it('should allow changes again once the Mac answers', async () => {
    start([SOUP]);
    await open('/recipes/7');
    await noAnswer();

    button('Try again').click();
    await answer([SOUP]);

    expect(notice()).toBe('');
    expect(['Edit', 'Delete', 'Export', 'Import'].map(name => button(name).disabled)).toEqual([false, false, false, false]);
  });

  it('should keep a new rating on screen while the copy is refreshed', async () => {
    start([SOUP]);
    await open('/recipes/7');
    await answer([SOUP]);
    const shown = () => page().querySelector('.value')?.textContent;

    page().querySelectorAll<HTMLInputElement>('input[name="rating"]')[3].click();
    http().expectOne(request => request.url.endsWith('/7/rating')).flush(null);
    await fixture.whenStable();
    expect(shown()).toBe('4 out of 5');

    await answer([{ ...SOUP, rating: 4 }]);
    expect(shown()).toBe('4 out of 5');
  });

  it('should wait for the refresh before saying a recipe does not exist', async () => {
    start([]);
    await open('/recipes/7');
    expect(page().textContent).toContain('Loading recipe');

    await answer([]);
    expect(page().textContent).toContain('Recipe not found');
  });

  it('should say when nothing is saved yet', async () => {
    start();
    await open('/recipes');
    await noAnswer();

    expect(notice()).toContain('No recipes are saved on this phone yet.');
    expect(page().querySelector('.message')?.textContent).toContain('could not be loaded');
  });

  it('should never fill the edit form from the saved copy, or save it', async () => {
    start([SOUP]);
    await open('/edit-recipe/7');
    http().expectOne(request => request.url.endsWith('/7/recipeid')).error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(page().querySelector<HTMLInputElement>('#name')?.value).toBe('');
    expect(page().textContent).toContain('This recipe could not be loaded');
    expect(button('Save Recipe').disabled).toBe(true);
  });

  it.each([['/', 'Add Your Own'], ['/add-recipe', 'Save Recipe']])('should allow adding at %s once the Mac answers', async (address, name) => {
    start([SOUP]);
    TestBed.inject(OfflineApp);
    await open(address);
    const nameBox = page().querySelector<HTMLInputElement>('#name');
    if (nameBox) {
      nameBox.value = 'Stew';
      nameBox.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }
    expect(button(name).disabled).toBe(true);

    await answer([SOUP]);
    expect(button(name).disabled).toBe(false);
    expect(page().querySelector<HTMLInputElement>('#name')?.value ?? 'Stew').toBe('Stew');
  });
});
