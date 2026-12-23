import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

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

  describe('saving an amount', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    const saveButton = () => page().querySelector<HTMLButtonElement>('.submit-btn')!;

    async function type(selector: string, text: string) {
      const box = page().querySelector<HTMLInputElement>(selector)!;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }

    beforeEach(async () => {
      vi.spyOn(window, 'alert').mockImplementation(() => {});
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

    it('should not save while an amount cannot be read', async () => {
      await type('input[placeholder="Amount"]', 'some');
      expect(saveButton().disabled).toBe(true);

      component.onSubmit();
      TestBed.inject(HttpTestingController).expectNone(() => true);
    });
  });
});
