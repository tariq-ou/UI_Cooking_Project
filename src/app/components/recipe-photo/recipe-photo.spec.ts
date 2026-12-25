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
  ingredients: [line('200ml stock'), line('1½ tsp salt'), line('?0g peas', { unclear: true }), line('Topping', { heading: true }), line('2 eggs')],
  steps: [line('Boil the stock.'), line('Stir in ½ tsp salt.'), line('Wait ? minutes.', { unclear: true })],
  photos: ['data:image/jpeg;base64,AQID'],
};

describe('adding a recipe from a photo', () => {
  let fixture: ComponentFixture<RecipeNew>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const button = (name: string, inside: Element = page()) =>
    [...inside.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.trim() === name);
  const box = (selector: string) => page().querySelector<HTMLInputElement>(selector)!;
  const error = () => page().querySelector('app-recipe-photo .error')?.textContent;
  const values = (selector: string, boxes: string) => [...page().querySelectorAll(selector)]
    .map(row => [...row.querySelectorAll<HTMLInputElement>(boxes)].map(input => input.value).join('|'));
  const ingredients = () => values('.ingredient-row', 'input');
  const steps = () => values('.step-row', 'textarea');
  const marked = (selector: string) => [...page().querySelectorAll(selector)].map(row => row.classList.contains('unclear'));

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

  async function choose(count = 1) {
    const files = Array.from({ length: count }, (_, i) => new File(['photo'], `${i + 1}.jpg`));
    const input = box('app-recipe-photo input');
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  const sent = () => http.expectOne(request => request.url.endsWith('/api/v1/recipephoto'));

  async function read(recipe: Partial<ReadRecipe> = {}) {
    await choose();
    sent().flush({ ...SOUP, ...recipe });
    await fixture.whenStable();
  }

  it('should fill in the form and mark fractions and unclear lines', async () => {
    await read();

    expect([box('#name').value, box('#servings').value]).toEqual(['Test soup', '4']);
    expect(ingredients()).toEqual(['stock|200|ml', 'salt|1½|tsp', '?0g peas|1|as needed', 'Topping', 'eggs|2|count']);
    expect(marked('.ingredient-row')).toEqual([false, true, true, false, false]);
    expect(steps()).toEqual(['Boil the stock.', 'Stir in ½ tsp salt.', 'Wait ? minutes.']);
    expect(marked('.step-row')).toEqual([false, true, true]);
    expect(page().querySelector('.servings-note')).toBeNull();
  });

  it('should show the photos to check against', async () => {
    expect(page().querySelector('app-photo-viewer')).toBeNull();
    await read();

    expect(page().querySelector<HTMLImageElement>('app-photo-viewer img')?.src).toBe(SOUP.photos[0]);
    const dialog = page().querySelector('dialog')!;
    dialog.showModal = vi.fn();
    button('Show photo')!.click();
    expect(dialog.showModal).toHaveBeenCalled();
  });

  it('should save what was read', async () => {
    await read();
    button('Save Recipe')!.click();

    const saved = http.expectOne(request => request.url.endsWith('/addrecipe')).request.body as FormData;
    expect(saved.get('Name')).toBe('Test soup');
    expect(saved.get('Ingredients[1].Amount')).toBe('1.5');
    expect(saved.get('Steps[1]')).toBe('Stir in ½ tsp salt.');
    expect(saved.has('imageFile')).toBe(false);
  });

  it('should remove a mark once the line is ticked or edited', async () => {
    await read();
    for (const selector of ['.ingredient-row', '.step-row']) {
      button('✓ Looks right', page().querySelector(`${selector}.unclear`)!)!.click();
      await fixture.whenStable();
      expect(marked(selector).filter(Boolean).length).toBe(1);

      await type(`${selector}.unclear ${selector === '.step-row' ? 'textarea' : 'input'}`, 'Checked');
      expect(marked(selector)).not.toContain(true);
    }
  });

  it('should keep what was already typed', async () => {
    await type('#name', 'My soup');
    await type('#servings', '3');
    button('Add Ingredient')!.click();
    await fixture.whenStable();
    await type('.ingredient-row input', 'onion');
    await read();

    expect([box('#name').value, box('#servings').value]).toEqual(['My soup', '3']);
    expect(ingredients().length).toBe(6);
    expect(ingredients()[0]).toContain('onion');
  });

  it('should ask for a check when the servings are a range', async () => {
    await read({ servings: 'Serves 8–10' });
    expect(box('#servings').value).toBe('8');
    expect(page().querySelector('.servings-note')?.textContent).toContain('Serves 8–10');

    await type('#servings', '9');
    expect(page().querySelector('.servings-note')).toBeNull();
  });

  it.each([
    ['Serves 4 people', '4', false],
    ['SERVES: 6', '6', false],
    ['Serves 4 as a main', '4', true],
    ['Serves four', '1', true],
    ['Serves ?4', '1', true],
    ['Makes a 900g loaf', '1', true],
    ['900g', '1', true],
    ['', '1', false],
  ])('should read the servings "%s" as %s', async (servings, number, toCheck) => {
    await read({ servings });
    expect(box('#servings').value).toBe(number);
    expect(page().querySelector('.servings-note') !== null).toBe(toCheck);
  });

  const time = () => [box('[name="hours"]').value, box('[name="minutes"]').value];
  const timeNote = () => page().querySelector('.time + .check-first')?.textContent;

  it('should add up the printed times, and show them to check until the time is changed', async () => {
    await read({ time: 'Prep 15 mins, cook 1 hour' });
    expect(time()).toEqual(['1', '15']);
    expect(timeNote()).toContain('Prep 15 mins, cook 1 hour');

    await type('[name="minutes"]', '20');
    expect(timeNote()).toBeUndefined();
  });

  it('should leave an unclear time empty, but show what the page says', async () => {
    await read({ time: 'Prep 20 mins, chill overnight' });
    expect(time()).toEqual(['', '']);
    expect(timeNote()).toContain('chill overnight');
  });

  it('should keep a time that was typed, and manage without one on the page', async () => {
    await type('[name="hours"]', '2');
    await read({ time: '45 mins' });
    expect(time()).toEqual(['2', '']);
    expect(timeNote()).toBeUndefined();
    await read();
    expect(time()).toEqual(['2', '']);
  });

  it('should keep servings of 1 that were typed', async () => {
    await type('#servings', '2');
    await type('#servings', '1');
    await read();
    expect(box('#servings').value).toBe('1');
  });

  it('should show and mark an ingredient that could not be read at all', async () => {
    await read({ ingredients: [line('?', { unclear: true })] });
    expect(ingredients()).toEqual(['?|1|as needed']);
    expect(marked('.ingredient-row')).toEqual([true]);
  });

  it('should mark less common fractions', async () => {
    await read({ steps: [line('Add ⅙ of the dough.'), line('Add 3/4 of it.'), line('Bake at 180C.')] });
    expect(marked('.step-row')).toEqual([true, true, false]);
  });

  it('should keep the mark on a bullet that becomes a step', async () => {
    await read({ steps: [line('Boil.'), line('Add ½ tsp salt.')] });
    const select = page().querySelectorAll<HTMLSelectElement>('.step-row select')[1];
    select.value = 'bullet';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    button('Remove', page().querySelector('.step-row')!)!.click();
    await fixture.whenStable();
    expect(page().querySelector('.step-row')!.classList.contains('step')).toBe(true);
    expect(marked('.step-row')).toEqual([true]);
  });

  it('should add a second reading below the first', async () => {
    await read();
    await read({ name: 'Other', servings: 'Serves 9' });
    expect([box('#name').value, box('#servings').value]).toEqual(['Test soup', '4']);
    expect([ingredients().length, steps().length]).toEqual([10, 6]);
    expect(page().querySelectorAll('app-photo-viewer .beside img').length).toBe(2);
  });

  it('should not save until the photo has been read', async () => {
    await type('#name', 'My soup');
    await choose();
    await fixture.whenStable();
    expect(button('Save Recipe')!.disabled).toBe(true);
    fixture.componentInstance.onSubmit();
    http.expectNone(request => request.url.endsWith('/addrecipe'));

    sent().flush(SOUP);
    await fixture.whenStable();
    expect(button('Save Recipe')!.disabled).toBe(false);
  });

  it('should refuse photos that are too large together', async () => {
    vi.spyOn(File.prototype, 'size', 'get').mockReturnValue(60_000_000);
    await choose(2);
    expect(error()).toContain('too large');
  });

  it('should send several photos in order, but not too many', async () => {
    await choose(5);
    expect(error()).toContain('up to 4');

    await choose(2);
    const request = sent();
    expect((request.request.body as FormData).getAll('photos').map(photo => (photo as File).name)).toEqual(['1.jpg', '2.jpg']);
    expect(error()).toBeUndefined();
    request.flush(SOUP);
  });

  it.each([
    [422, { detail: 'Your plan has reached its limit.' }, 'reached its limit'],
    [502, null, 'did not answer'],
    [500, null, 'Something went wrong'],
  ])('should explain error %s and leave the form alone', async (status, body, message) => {
    await type('#name', 'My soup');
    await choose();
    sent().flush(body, { status, statusText: 'Error' });
    await fixture.whenStable();

    expect(error()).toContain(message);
    expect(box('#name').value).toBe('My soup');
    expect(ingredients()).toEqual([]);
    expect(button('Fill in from a photo')?.disabled).toBe(false);
  });

  it('should stop when cancelled or when the page is left', async () => {
    await choose();
    const first = sent();
    button('Cancel')!.click();
    fixture.detectChanges();
    expect(first.cancelled).toBe(true);
    expect(button('Fill in from a photo')).toBeDefined();

    await choose();
    const second = sent();
    fixture.destroy();
    expect(second.cancelled).toBe(true);
  });

  it('should be off while the Mac cannot be reached', async () => {
    fixture.destroy();
    const saved = TestBed.inject(SavedRecipes);
    Object.defineProperty(saved, 'readOnly', { value: () => true });
    const offline = TestBed.createComponent(RecipeNew);
    await offline.whenStable();
    expect(button('Fill in from a photo', offline.nativeElement)?.disabled).toBe(true);
  });

  it('should not be offered while editing a recipe', async () => {
    fixture.componentInstance.editingId = 7;
    fixture.componentRef.changeDetectorRef.markForCheck();
    await fixture.whenStable();
    expect(page().querySelector('app-recipe-photo')).toBeNull();
  });
});
