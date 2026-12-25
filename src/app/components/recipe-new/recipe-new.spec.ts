import { MockInstance } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { RecipeNew } from './recipe-new';

describe('RecipeNew', () => {
  let component: RecipeNew;
  let fixture: ComponentFixture<RecipeNew>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecipeNew],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RecipeNew);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should say when an edited recipe no longer exists', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    component.editingId = 7;
    component.recipeAdd = { name: 'Soup', servings: 1, ingredients: [], steps: ['Chop'] };

    component.onSubmit();
    TestBed.inject(HttpTestingController)
      .expectOne(r => r.url.endsWith('/7/updaterecipe'))
      .flush('', { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    const message = (fixture.nativeElement as HTMLElement).querySelector('.save-error');
    expect(message?.textContent?.trim()).toBe('Your recipe was not saved. This recipe no longer exists.');
    vi.restoreAllMocks();
  });

  describe('editing a rated recipe', () => {
    let http: HttpTestingController;
    let navigate: MockInstance;
    const page = () => fixture.nativeElement as HTMLElement;

    beforeEach(async () => {
      navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      vi.spyOn(TestBed.inject(ActivatedRoute).snapshot.paramMap, 'get').mockReturnValue('7');
      http = TestBed.inject(HttpTestingController);
      component.ngOnInit();
      http.expectOne(r => r.url.endsWith('/7/recipeid'))
        .flush({ id: 7, name: 'Soup', servings: 1, ingredients: [], steps: ['Chop'], rating: 3, types: ['Soup'], madeWith: ['Lamb', 'Pork'], totalMinutes: 105, effort: 2, sourceUrl: 'https://example.com/soup' });
      await fixture.whenStable();
    });

    afterEach(() => vi.restoreAllMocks());

    function savedForm(): FormData {
      page().querySelector<HTMLButtonElement>('.submit-btn')!.click();
      const request = http.expectOne(r => r.url.endsWith('/7/updaterecipe'));
      request.flush(null);
      return request.request.body;
    }

    it('should open the recipe once the changes are saved', () => {
      savedForm();
      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/recipes', 7]);
    });

    it('should stay on the page, ready for another try, when saving fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const save = page().querySelector<HTMLButtonElement>('.submit-btn')!;
      save.click();
      http.expectOne(r => r.url.endsWith('/7/updaterecipe')).flush('', { status: 500, statusText: 'Server Error' });
      await fixture.whenStable();

      expect(navigate).not.toHaveBeenCalled();
      expect(page().querySelector('.save-error')?.textContent).toContain('Your recipe was not saved.');
      expect(page().querySelector<HTMLInputElement>('#name')!.value).toBe('Soup');
      expect(save.disabled).toBe(false);
    });

    it('should keep the rating when something else is edited', () => {
      expect(page().querySelector('app-ball-rating .value')?.textContent).toBe('3 out of 5');
      expect(savedForm().get('Rating')).toBe('3');
    });

    it('should be able to clear the rating', async () => {
      page().querySelector<HTMLButtonElement>('app-ball-rating .clear')!.click();
      await fixture.whenStable();
      expect(savedForm().get('Rating')).toBeNull();
    });

    const box = (name: string) => page().querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    const slimes = () => [...page().querySelectorAll<HTMLButtonElement>('.effort')];
    const type = (name: string, value: string) => {
      box(name).value = value;
      box(name).dispatchEvent(new Event('input'));
    };

    it('should show the time and slime, and keep them when something else is edited', () => {
      expect([box('hours').value, box('minutes').value]).toEqual(['1', '45']);
      expect(slimes().map(slime => slime.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
      const saved = savedForm();
      expect([saved.get('TotalMinutes'), saved.get('Effort')]).toEqual(['105', '2']);
    });

    it('should save another time and slime', async () => {
      type('hours', '');
      type('minutes', '90');
      slimes()[0].click();
      await fixture.whenStable();
      const saved = savedForm();
      expect([saved.get('TotalMinutes'), saved.get('Effort')]).toEqual(['90', '1']);
    });

    it('should be able to clear the time and slime', async () => {
      type('hours', '');
      type('minutes', '');
      slimes()[1].click();
      await fixture.whenStable();
      const saved = savedForm();
      expect([saved.get('TotalMinutes'), saved.get('Effort')]).toEqual([null, null]);
    });

    it('should keep, change and clear the website', async () => {
      const save = async (typed?: string) => {
        if (typed !== undefined) type('website', typed);
        await fixture.whenStable();
        component.saving.set(false);
        await fixture.whenStable();
        return savedForm().get('SourceUrl');
      };
      expect(await save()).toBe('https://example.com/soup');
      expect(await save('example.org/stew')).toBe('https://example.org/stew');
      expect(await save('')).toBeNull();
    });

    it('should not save a time below zero', async () => {
      type('minutes', '-5');
      await fixture.whenStable();
      expect(page().querySelector<HTMLButtonElement>('.submit-btn')!.disabled).toBe(true);
    });

    it('should keep the categories when something else is edited', () => {
      const saved = savedForm();
      expect(saved.getAll('Types')).toEqual(['Soup']);
      expect(saved.getAll('MadeWith')).toEqual(['Lamb', 'Pork']);
    });

    it('should save the categories that were switched on and off', async () => {
      const chip = (name: string) => [...page().querySelectorAll<HTMLButtonElement>('.chip')].find(c => c.textContent?.trim() === name)!;
      expect(chip('Soup').getAttribute('aria-pressed')).toBe('true');
      chip('Main').click();
      chip('Lamb').click();
      chip('Pork').click();
      await fixture.whenStable();

      const saved = savedForm();
      expect(saved.getAll('Types')).toEqual(['Main', 'Soup']);
      expect(saved.getAll('MadeWith')).toEqual([]);
    });
  });

  describe('saving an amount', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    let navigate: MockInstance;
    const saveButton = () => page().querySelector<HTMLButtonElement>('.submit-btn')!;

    async function type(selector: string, text: string) {
      const box = page().querySelector<HTMLInputElement>(selector)!;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }

    beforeEach(async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await type('#name', 'Soup');
      [...page().querySelectorAll('button')].find(b => b.textContent === 'Add Ingredient')!.click();
      await fixture.whenStable();
    });

    afterEach(() => vi.restoreAllMocks());

    it('should send half an onion to the API as 0.5', async () => {
      await type('input[placeholder="Amount"]', '1/2');
      saveButton().click();

      const request = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe'));
      expect(request.request.body.get('Ingredients[0].Amount')).toBe('0.5');
      request.flush({});
    });

    it('should save the ingredients in their new order, with a heading that was just typed', async () => {
      await type('.ingredient-row input', 'For the sauce:');
      [...page().querySelectorAll('button')].find(b => b.textContent === 'Add Ingredient')!.click();
      await fixture.whenStable();
      const names = page().querySelectorAll<HTMLInputElement>('.handle + input');
      names[1].value = 'onion';
      names[1].dispatchEvent(new Event('input', { bubbles: true }));
      page().querySelectorAll('.handle')[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      saveButton().click();

      const saved = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe')).request.body as FormData;
      expect([saved.get('Ingredients[0].Name'), saved.get('Ingredients[1].Name')]).toEqual(['onion', 'For the sauce']);
      expect(saved.get('Ingredients[1].Unit')).toBe('SubCategory');
    });

    it('should not save while an amount cannot be read', async () => {
      await type('input[placeholder="Amount"]', 'some');
      expect(saveButton().disabled).toBe(true);

      component.onSubmit();
      TestBed.inject(HttpTestingController).expectNone(() => true);
    });

    it('should move text left in the paste boxes into the lists, and save on the next press', async () => {
      await type('#paste-ingredients', 'a glug of oil');
      await type('#paste-steps', 'For the sauce:\n1. Heat it');
      const http = TestBed.inject(HttpTestingController);
      const now = vi.spyOn(Date, 'now').mockReturnValue(10_000);
      saveButton().click();
      saveButton().click(); // a double-click
      await fixture.whenStable();
      http.expectNone(() => true);
      expect(page().querySelector('.check-first')?.textContent).toContain('Not saved yet');

      now.mockReturnValue(12_000);
      saveButton().click();
      await fixture.whenStable();
      const request = http.expectOne(r => r.url.endsWith('/addrecipe'));
      expect(request.request.body.get('Ingredients[1].Name')).toBe('a glug of oil');
      expect([request.request.body.get('Steps[0]'), request.request.body.get('Steps[1]')]).toEqual(['For the sauce---', 'Heat it']);
      expect(page().querySelector('.check-first')).toBeNull();
      request.flush({});
    });

    it('should save only once when Save is double-clicked', async () => {
      saveButton().click();
      saveButton().click();
      const http = TestBed.inject(HttpTestingController);
      const request = http.expectOne(r => r.url.endsWith('/addrecipe'));
      await fixture.whenStable();
      expect(saveButton().disabled).toBe(true);
      expect(saveButton().textContent?.trim()).toBe('Saving…');

      request.flush({ id: 7 });
      await fixture.whenStable();
      expect(saveButton().disabled).toBe(true);
      saveButton().click();
      http.expectNone(() => true);
    });

    it('should open the new recipe once it is saved', () => {
      saveButton().click();
      TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe')).flush({ id: 7 });

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/recipes', 7]);
    });

    it('should open the recipe list when the server does not say which recipe is new', () => {
      saveButton().click();
      TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe')).flush(null);

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/recipes']);
    });

    it('should save the chosen rating with the recipe', async () => {
      page().querySelectorAll<HTMLInputElement>('input[name="rating"]')[3].click();
      await fixture.whenStable();
      expect(page().querySelector('app-ball-rating .value')?.textContent).toBe('4 out of 5');
      saveButton().click();

      const request = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe'));
      expect(request.request.body.get('Rating')).toBe('4');
      request.flush({ id: 7 });
    });

    it('should save the chosen categories with the recipe', async () => {
      const press = (name: string) => [...page().querySelectorAll<HTMLButtonElement>('.chip')].find(c => c.textContent?.trim() === name)!.click();
      press('Salad');
      press('Side');
      press('Fish & seafood');
      await fixture.whenStable();
      saveButton().click();

      const request = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe'));
      expect(request.request.body.getAll('Types')).toEqual(['Side', 'Salad']);
      expect(request.request.body.getAll('MadeWith')).toEqual(['Fish & seafood']);
      request.flush({ id: 7 });
    });

    it('should save the time and slime with a new recipe', async () => {
      const page = fixture.nativeElement as HTMLElement;
      const hours = page.querySelector<HTMLInputElement>('input[name="hours"]')!;
      hours.value = '4';
      hours.dispatchEvent(new Event('input'));
      page.querySelectorAll<HTMLButtonElement>('.effort')[0].click();
      await fixture.whenStable();

      component.onSubmit();

      const saved: FormData = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe')).request.body;
      expect([saved.get('TotalMinutes'), saved.get('Effort')]).toEqual(['240', '1']);
    });

    it('should send no rating for a recipe that is not rated', () => {
      saveButton().click();

      const request = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe'));
      expect(request.request.body.has('Rating')).toBe(false);
      request.flush({ id: 7 });
    });

    describe('when the save fails', () => {
      const message = () => page().querySelector('.save-error')?.textContent?.trim();

      async function failSave(respond: (request: TestRequest) => void) {
        saveButton().click();
        respond(TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/addrecipe')));
        await fixture.whenStable();
      }

      it('should say what the server refused, and keep what was typed', async () => {
        await failSave(request => request.flush(
          { errors: { Steps: ['The Steps field is required.'] } },
          { status: 400, statusText: 'Bad Request' }
        ));

        expect(message()).toBe('Your recipe was not saved. The Steps field is required.');
        expect(page().querySelector<HTMLInputElement>('#name')!.value).toBe('Soup');
        expect(navigate).not.toHaveBeenCalled();
      });

      it('should say which ingredient was refused', async () => {
        await failSave(request => request.flush(
          { errors: { 'Ingredients[1].Unit': ['The Unit field is required.'] } },
          { status: 400, statusText: 'Bad Request' }
        ));

        expect(message()).toBe('Your recipe was not saved. Ingredient 2: The Unit field is required.');
      });

      it('should say when the server cannot be reached', async () => {
        await failSave(request => request.error(new ProgressEvent('error')));

        expect(message()).toBe('The recipe server did not answer, so your recipe may not have been saved. Look for it in your recipes before you try again.');
      });

      it('should say when something else goes wrong', async () => {
        await failSave(request => request.flush('', { status: 500, statusText: 'Server Error' }));

        expect(message()).toBe('Your recipe was not saved. Something went wrong. Please try again.');
        expect(saveButton().disabled).toBe(false);
      });

      it('should clear the message when the next try works', async () => {
        await failSave(request => request.flush('', { status: 500, statusText: 'Server Error' }));
        await failSave(request => request.flush({}));

        expect(message()).toBeUndefined();
        expect(navigate).toHaveBeenCalledOnce();
      });
    });
  });
});
