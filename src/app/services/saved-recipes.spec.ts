import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SavedRecipes, SAVES_RECIPES, watchConnection } from './saved-recipes';

const SOUP = { id: 7, name: 'Soup', servings: 2, ingredients: [], steps: [] };
const PIZZA = { ...SOUP, id: 8, name: 'Pizza' };

describe('SavedRecipes', () => {
  const http = () => TestBed.inject(HttpTestingController);
  const list = () => http().expectOne(request => request.url.endsWith('/GetRecipes'));
  const names = (saved: SavedRecipes) => saved.copy()?.recipes.map(recipe => recipe.name);

  /** Opens the app afresh, with whatever is already saved on the phone. */
  function open(savesRecipes = true) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([watchConnection])),
        provideHttpClientTesting(),
        { provide: SAVES_RECIPES, useValue: savesRecipes },
      ]
    });
    return TestBed.inject(SavedRecipes);
  }

  function openWithSoupSaved() {
    open().refresh();
    list().flush([SOUP]);
    return open();
  }

  beforeEach(() => {
    // Node has an unfinished localStorage of its own, which hides the test browser's.
    vi.stubGlobal('localStorage', sessionStorage);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('should have the recipes the next time, before the Mac answers', () => {
    const saved = openWithSoupSaved();

    expect(names(saved)).toEqual(['Soup']);
    expect(saved.readOnly()).toBe(true);

    saved.refresh();
    list().flush([SOUP, PIZZA]);

    expect(names(saved)).toEqual(['Soup', 'Pizza']);
    expect(saved.readOnly()).toBe(false);
  });

  it('should only be the latest after a refresh that worked, until something changes', () => {
    const saved = openWithSoupSaved();
    expect(saved.latest()).toBe(false);

    saved.refresh();
    expect(saved.latest()).toBe(false);
    list().flush([SOUP]);
    expect(saved.latest()).toBe(true);

    saved.refresh();
    list().flush('', { status: 500, statusText: 'Error' });
    expect(saved.latest()).toBe(false);

    saved.changeStarted();
    saved.changeEnded();
    expect(saved.latest()).toBe(false);
    list().flush([SOUP, PIZZA]);
    expect(saved.latest()).toBe(true);
  });

  it.each([0, 404, 500, 502, 503, 504])('should keep the copy, for reading only, when the answer is %i', status => {
    const saved = openWithSoupSaved();
    saved.refresh();
    if (status === 0) list().error(new ProgressEvent('error'));
    else list().flush('', { status, statusText: 'Unreachable' });

    expect(names(saved)).toEqual(['Soup']);
    expect(saved.connected()).toBe(false);
    expect(saved.readOnly()).toBe(true);
  });

  it('should stop waiting for a Mac that never answers', () => {
    vi.useFakeTimers();
    const saved = openWithSoupSaved();
    saved.refresh();
    const request = list();

    vi.advanceTimersByTime(14_000);
    expect(saved.checked()).toBe(false);

    vi.advanceTimersByTime(2_000);
    expect(request.cancelled).toBe(true);
    expect(saved.checked()).toBe(true);
    expect(saved.readOnly()).toBe(true);
  });

  it('should still count as connected when the Mac answers with its own error', () => {
    const saved = openWithSoupSaved();
    saved.refresh();
    list().flush([SOUP]);
    TestBed.inject(HttpClient).get('/api/v1/recipe/99/recipeid').subscribe({ error: () => {} });
    http().expectOne('/api/v1/recipe/99/recipeid').flush('', { status: 500, statusText: 'Server Error' });

    expect(saved.connected()).toBe(true);
  });

  it('should refresh after a change, and ignore a list that was read during it', () => {
    const saved = openWithSoupSaved();
    TestBed.inject(HttpClient).post('/api/v1/recipe/addrecipe', {}).subscribe();
    saved.refresh();
    list().flush([]);
    expect(names(saved)).toEqual(['Soup']);

    http().expectOne('/api/v1/recipe/addrecipe').flush({ id: 8 });
    list().flush([SOUP, PIZZA]);

    expect(names(saved)).toEqual(['Soup', 'Pizza']);
  });

  it('should be busy from the start of a change until the refresh after it is done', () => {
    const saved = openWithSoupSaved();
    saved.refresh();
    list().flush([SOUP]);
    expect(saved.busy()).toBe(false);

    TestBed.inject(HttpClient).post('/api/v1/recipe/export', {}).subscribe();
    expect([saved.busy(), saved.latest()]).toEqual([true, false]);
    http().expectOne('/api/v1/recipe/export').flush({});
    expect(saved.busy()).toBe(true);
    list().flush([SOUP]);
    expect([saved.busy(), saved.latest()]).toEqual([false, true]);
  });

  it('should not allow changes after coming back to the app until the Mac answers', () => {
    const saved = openWithSoupSaved();
    saved.refresh();
    list().flush([SOUP]);
    expect(saved.readOnly()).toBe(false);

    document.dispatchEvent(new Event('visibilitychange'));
    expect(saved.readOnly()).toBe(true);

    list().flush([SOUP]);
    expect(saved.readOnly()).toBe(false);
  });

  it('should keep the copy when the answer is not a list of recipes', () => {
    const saved = openWithSoupSaved();
    saved.refresh();
    list().flush(null);

    expect(names(saved)).toEqual(['Soup']);
    expect(saved.readOnly()).toBe(true);
    expect(names(open())).toEqual(['Soup']);
  });

  it('should still show the recipes when the phone has no room to save them', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('Full'); } });
    const saved = open();
    saved.refresh();
    list().flush([SOUP]);

    expect(names(saved)).toEqual(['Soup']);
  });

  it('should ignore a saved copy it cannot read', () => {
    localStorage.setItem('saved-recipes', '{"recipes":');

    expect(open().copy()).toBeNull();
  });

  it('should do nothing on the Mac itself', () => {
    openWithSoupSaved();
    const saved = open(false);
    saved.refresh();
    TestBed.inject(HttpClient).post('/api/v1/recipe/export', {}).subscribe({ error: () => {} });
    http().expectOne('/api/v1/recipe/export').error(new ProgressEvent('error'));

    expect(saved.copy()).toBeNull();
    expect(saved.readOnly()).toBe(false);
    http().verify();
  });
});
