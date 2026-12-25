import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ReadLine, ReadRecipe } from '../../models/recipe.models';
import { SavedRecipes } from '../../services/saved-recipes';
import { RecipeNew } from '../recipe-new/recipe-new';

const line = (text: string, more: Partial<ReadLine> = {}): ReadLine => ({ text, heading: false, unclear: false, ...more });

const SOUP: ReadRecipe = {
  name: 'Test soup',
  servings: 'Serves 4',
  time: 'Prep 5 mins, cook 1 hour',
  ingredients: [line('1½ tsp salt'), line('200g peas', { unclear: true }), line('Topping', { heading: true }), line('2 eggs')],
  steps: [line('Boil for ½ hour.'), line('Stir.', { unclear: true })],
  photos: [],
};
const LINK = 'https://www.example.com/soup';

describe('adding a recipe from a link', () => {
  let fixture: ComponentFixture<RecipeNew>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const button = (name: string, inside: Element = page()) =>
    [...inside.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.trim() === name);
  const box = (selector: string) => page().querySelector<HTMLInputElement>(selector)!;
  const reader = () => page().querySelector('app-recipe-link')!;
  const notes = () => [...reader().querySelectorAll('.note')].map(note => note.textContent?.replace(/\s+/g, ' ').trim());
  const marked = (selector: string) => [...page().querySelectorAll(selector)].map(row => row.classList.contains('unclear'));
  const sent = () => http.expectOne(request => request.url.endsWith('/api/v1/recipepage'));
  const list = () => http.expectOne(request => request.url.endsWith('/GetRecipes'));

  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await TestBed.configureTestingModule({
      imports: [RecipeNew],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RecipeNew);
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  async function type(selector: string, text: string) {
    box(selector).value = text;
    box(selector).dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  }

  async function ask(link = LINK) {
    await type('.address', link);
    button('Fill in from a link')!.click();
    fixture.detectChanges();
  }

  async function read(saved: object[] = []) {
    await ask();
    list().flush(saved);
    sent().flush(SOUP);
    await fixture.whenStable();
  }

  it('should fill in the form and mark only the lines to check', async () => {
    await read();

    expect(['#name', '#servings', '[name="hours"]', '[name="minutes"]', '#website'].map(name => box(name).value))
      .toEqual(['Test soup', '4', '1', '5', LINK]);
    expect([...page().querySelectorAll('.ingredient-row')].map(row => row.querySelector('input')!.value)).toEqual(['salt', 'peas', 'Topping', 'eggs']);
    expect(marked('.ingredient-row')).toEqual([false, true, false, false]);
    expect(marked('.step-row')).toEqual([false, true]);
    expect(notes()).toEqual(['Filled in from example.com. Check it before you save.']);
    expect(reader().querySelector('a')?.href).toBe(LINK);
    expect(box('.address').value).toBe('');
  });

  it('should save the link with the recipe', async () => {
    await read();
    button('Save Recipe')!.click();
    const saved = http.expectOne(request => request.url.endsWith('/addrecipe')).request.body as FormData;
    expect([saved.get('Name'), saved.get('SourceUrl')]).toEqual(['Test soup', LINK]);
  });

  it('should keep what was already typed', async () => {
    await type('#name', 'My soup');
    await type('#website', 'example.org');
    await read();
    expect([box('#name').value, box('#website').value]).toEqual(['My soup', 'example.org']);
  });

  it('should read when Enter is pressed, without saving', async () => {
    await type('#name', 'My soup');
    await type('.address', 'example.com/soup');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    box('.address').dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    list().flush([]);
    const request = sent();
    expect(request.request.body).toEqual({ url: 'https://example.com/soup', text: '' });
    request.flush(SOUP);
  });

  it('should keep a refused link, and send it with the pasted text', async () => {
    await ask();
    list().flush([]);
    sent().flush({ detail: "This website wouldn't let your Mac open the page." }, { status: 422, statusText: 'Error' });
    await fixture.whenStable();
    expect(reader().querySelector('.error')?.textContent).toContain("wouldn't let your Mac");
    expect(box('.address').value).toBe(LINK);

    await type('app-recipe-link textarea', 'Soup\n2 eggs');
    button('Fill in from the text')!.click();
    list().flush([]);
    const request = sent();
    expect(request.request.body).toEqual({ url: LINK, text: 'Soup\n2 eggs' });
    request.flush(SOUP);
    await fixture.whenStable();
    expect(reader().querySelector('.error')).toBeNull();
    expect(box('#website').value).toBe(LINK);
  });

  it('should not use text from another page that could not be read', async () => {
    await type('app-recipe-link textarea', 'Stew');
    await type('.address', 'https://example.com/stew');
    button('Fill in from the text')!.click();
    list().flush([]);
    sent().flush({ detail: 'Too slow.' }, { status: 422, statusText: 'Error' });
    await fixture.whenStable();
    expect(reader().querySelector('details')!.open).toBe(true);

    await type('.address', LINK);
    button('Fill in from the text')!.click();
    list().flush([]);
    const request = sent();
    expect(request.request.body).toEqual({ url: LINK, text: '' });
    request.flush(SOUP);
  });

  it('should read pasted text without a link', async () => {
    await type('app-recipe-link textarea', 'Soup');
    button('Fill in from the text')!.click();
    sent().flush(SOUP);
    await fixture.whenStable();
    expect(notes()).toEqual(['Filled in from your text. Check it before you save.']);
    expect(box('#website').value).toBe('');
  });

  it('should say when the page was already added, and still fill in the form', async () => {
    await read([{ id: 1, name: 'Old stew' }, { id: 2, name: 'Old soup', sourceUrl: 'https://example.com/soup/?from=app' }]);
    expect(notes()[0]).toContain('You already have this one: “Old soup”');
    expect(box('#name').value).toBe('Test soup');
  });

  it('should still read the page when the saved recipes cannot be checked', async () => {
    await ask();
    list().flush(null, { status: 500, statusText: 'Error' });
    sent().flush(SOUP);
    await fixture.whenStable();
    expect(box('#name').value).toBe('Test soup');
  });

  it.each([[502, 'did not answer, so the page'], [500, 'Something went wrong while reading the page']])(
    'should explain error %s and leave the form alone', async (status, message) => {
      await type('#name', 'My soup');
      await ask();
      list().flush([]);
      sent().flush(null, { status, statusText: 'Error' });
      await fixture.whenStable();
      expect(reader().querySelector('.error')?.textContent).toContain(message);
      expect(box('#name').value).toBe('My soup');
    });

  it('should not save until the page has been read', async () => {
    await type('#name', 'My soup');
    await ask();
    await fixture.whenStable();
    expect(button('Save Recipe')!.disabled).toBe(true);
    list().flush([]);
    sent().flush(SOUP);
    await fixture.whenStable();
    expect(button('Save Recipe')!.disabled).toBe(false);
  });

  it('should stop when cancelled or when the page is left', async () => {
    for (const stop of [() => button('Cancel')!.click(), () => fixture.destroy()]) {
      await ask();
      const requests = [list(), sent()];
      stop();
      expect(requests.map(request => request.cancelled)).toEqual([true, true]);
      if (!fixture.componentRef.hostView.destroyed) await fixture.whenStable();
    }
  });

  it('should have nothing to press without a link or text', () => {
    expect(button('Fill in from a link')!.disabled).toBe(true);
  });

  it('should be off while the Mac cannot be reached', async () => {
    fixture.destroy();
    Object.defineProperty(TestBed.inject(SavedRecipes), 'readOnly', { value: () => true });
    fixture = TestBed.createComponent(RecipeNew);
    await fixture.whenStable();
    await type('.address', LINK);
    expect(button('Fill in from a link')!.disabled).toBe(true);
  });

  it('should not be offered while editing a recipe', async () => {
    fixture.componentInstance.editingId = 7;
    fixture.componentRef.changeDetectorRef.markForCheck();
    await fixture.whenStable();
    expect(reader()).toBeNull();
  });
});
