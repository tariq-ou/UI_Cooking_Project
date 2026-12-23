import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IngredientForm } from './ingredient-form';

describe('IngredientForm', () => {
  let component: IngredientForm;
  let fixture: ComponentFixture<IngredientForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IngredientForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IngredientForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('amount box', () => {
    let box: HTMLInputElement;

    beforeEach(async () => {
      fixture.componentRef.setInput('ingredients', [{ name: 'onion', amount: 1.5, unit: 'whole' }]);
      await fixture.whenStable();
      box = fixture.nativeElement.querySelector('input[placeholder="Amount"]');
    });

    async function type(text: string) {
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }

    const error = () => fixture.nativeElement.querySelector('.amount-error');

    it('should show a saved amount as a fraction', () => {
      expect(box.value).toBe('1½');
      expect(error()).toBeNull();
    });

    it('should turn a typed fraction into a number, then tidy the text', async () => {
      await type('1/2');
      expect(component.ingredients[0].amount).toBe(0.5);
      expect(box.value).toBe('1/2');

      box.dispatchEvent(new Event('blur'));
      expect(box.value).toBe('½');
    });

    it('should show a message until the amount can be read', async () => {
      await type('some');
      expect(error()?.textContent).toContain('Enter an amount');

      await type('2');
      expect(error()).toBeNull();
    });
  });
});
