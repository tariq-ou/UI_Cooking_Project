import { CdkDropList } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { needsNoAmount, toIngredientSections } from '../../../utils/ingredient-list';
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

  describe('moving rows', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    const names = () => [...page().querySelectorAll<HTMLInputElement>('.handle + input')].map(box => box.value);
    const handles = () => [...page().querySelectorAll<HTMLButtonElement>('.handle')];
    let changed: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
      component.addRead([
        { text: 'For the sauce', heading: true, unclear: false },
        { text: '½ tsp salt', heading: false, unclear: false },
        { text: '2 eggs', heading: false, unclear: false },
      ]);
      fixture.componentRef.changeDetectorRef.markForCheck();
      await fixture.whenStable();
      changed = vi.fn();
      component.ingredientsChange.subscribe(changed);
    });

    async function press(key: string) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      document.activeElement!.dispatchEvent(event);
      await fixture.whenStable();
      return event;
    }

    it('should move a row where it is dropped, with its amount, unit and mark', async () => {
      const list = fixture.debugElement.query(By.directive(CdkDropList));
      list.triggerEventHandler('cdkDropListDropped', { previousIndex: 1, currentIndex: 2 });
      await fixture.whenStable();

      expect(names()).toEqual(['For the sauce', 'eggs', 'salt']);
      expect(component.ingredients[2]).toEqual({ name: 'salt', amount: 0.5, unit: 'tsp' });
      expect([...page().querySelectorAll('.ingredient-row')].map(row => row.classList.contains('unclear'))).toEqual([false, false, true]);
      expect(changed).toHaveBeenCalledWith(component.ingredients);
    });

    it('should move a row with the arrow keys, and keep hold of it', async () => {
      document.body.append(page());
      handles()[0].focus();
      const event = await press('ArrowDown');
      expect(names()).toEqual(['salt', 'For the sauce', 'eggs']);
      expect(event.defaultPrevented).toBe(true);

      await press('ArrowDown');
      expect(names()).toEqual(['salt', 'eggs', 'For the sauce']);
      expect(document.activeElement).toBe(handles()[2]);

      await press('ArrowUp');
      expect(names()).toEqual(['salt', 'For the sauce', 'eggs']);
    });

    it('should count every press when they come quickly', async () => {
      document.body.append(page());
      handles()[0].focus();
      void press('ArrowDown');
      await press('ArrowDown');

      expect(names()).toEqual(['salt', 'eggs', 'For the sauce']);
      expect(document.activeElement).toBe(handles()[2]);
    });

    it('should take the arrow keys after a click, also in Safari', () => {
      document.body.append(page());
      handles()[1].click();
      expect(document.activeElement).toBe(handles()[1]);
    });

    it('should stay put at either end', async () => {
      document.body.append(page());
      handles()[0].focus();
      await press('ArrowUp');
      handles()[2].focus();
      await press('ArrowDown');

      expect(names()).toEqual(['For the sauce', 'salt', 'eggs']);
      expect(changed).not.toHaveBeenCalled();
    });
  });

  describe('typing a heading into a row', () => {
    const boxes = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('.ingredient-row input')];

    async function typeIn(box: number, text: string, next: Element | null = null) {
      boxes()[box].value = text;
      boxes()[box].dispatchEvent(new Event('input', { bubbles: true }));
      boxes()[box].dispatchEvent(new FocusEvent('focusout', { relatedTarget: next, bubbles: true }));
      await fixture.whenStable();
    }
    const typeName = (text: string, next: Element | null = null) => typeIn(0, text, next);

    async function show(name: string, amount: number, unit: string) {
      fixture.componentRef.setInput('ingredients', [{ name, amount, unit }]);
      await fixture.whenStable();
    }

    it('should turn a new row into a heading', async () => {
      await show('', 0, '');
      await typeName('For the sauce: ');

      expect(boxes().map(box => box.value)).toEqual(['For the sauce']);
      expect(component.ingredients).toEqual([{ name: 'For the sauce', amount: 0, unit: 'SubCategory' }]);
    });

    it('should add a heading with its button, without needing a colon', async () => {
      [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(b => b.textContent === 'Add Heading')!.click();
      await fixture.whenStable();
      expect(boxes().map(box => box.placeholder)).toEqual(['Heading']);

      await typeName('Topping');
      expect(component.ingredients).toEqual([{ name: 'Topping', amount: 0, unit: 'SubCategory' }]);
      await typeName('Topping:');
      expect(component.ingredients).toEqual([{ name: 'Topping', amount: 0, unit: 'SubCategory' }]);
    });

    it('should stay in the row when Tab would go to a box that disappears', async () => {
      document.body.append(fixture.nativeElement);
      await show('', 0, '');
      const name = boxes()[0];
      await typeName('For the sauce:', boxes()[1]);
      expect(document.activeElement).toBe(name);

      name.blur();
      await show('', 0, '');
      await typeName('For the sauce:');
      expect(document.activeElement).toBe(document.body);
    });

    it.each([[1, 0], [0, 1]])('should turn a row into a heading when its 0 was deleted, in either order', async (first, second) => {
      await show('', 2, '');
      const text = ['Dressing:', ''];
      await typeIn(first, text[first]);
      expect(boxes().length).toBe(3);
      await typeIn(second, text[second]);

      expect(boxes().map(box => box.value)).toEqual(['Dressing']);
      expect(component.ingredients).toEqual([{ name: 'Dressing', amount: 0, unit: 'SubCategory' }]);
      expect((fixture.nativeElement as HTMLElement).querySelector('.amount-error')).toBeNull();
    });

    it.each([['some', ''], ['', 'tsp']])('should keep the amount "%s" and unit "%s" that were typed', async (amount, unit) => {
      await show('', 0, unit);
      await typeIn(1, amount);
      await typeName('Salt:');

      expect(boxes().map(box => box.value)).toEqual(['Salt:', amount, unit]);
      expect(component.ingredients[0].amount).toBeNaN();
    });

    it.each([
      ['For the sauce', 0, ''],
      [':', 0, ''],
      ['Salt:', 2, ''],
      ['Salt:', 0, 'tsp'],
    ])('should leave "%s" with amount %s and unit "%s" alone', async (name, amount, unit) => {
      await show('', amount, unit);
      await typeName(name);

      expect(boxes().length).toBe(3);
      expect(component.ingredients).toEqual([{ name, amount, unit }]);
    });
  });

  describe('picking a unit', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    const values = () => [...page().querySelectorAll<HTMLInputElement>('.ingredient-row input')].map(box => box.value);
    const select = () => page().querySelector('select')!;

    async function pick(unit: string) {
      select().value = unit;
      select().dispatchEvent(new Event('input', { bubbles: true }));
      select().dispatchEvent(new Event('change', { bubbles: true }));
      await fixture.whenStable();
    }

    it('should replace the unit read from a photo, and count as checked', async () => {
      component.addRead([{ text: 'salt and pepper', heading: false, unclear: true }]);
      fixture.componentRef.changeDetectorRef.markForCheck();
      await fixture.whenStable();
      expect(values()).toEqual(['salt and pepper', '1', 'as needed']);

      await pick('to taste');
      expect(values()).toEqual(['salt and pepper', '1', 'to taste']);
      expect(component.ingredients[0].unit).toBe('to taste');
      expect(page().querySelector('.unclear')).toBeNull();
      expect(select().value).toBe('');
    });

    it('should keep the amount and a note in brackets', async () => {
      fixture.componentRef.setInput('ingredients', [{ name: 'oil', amount: 4, unit: 'tbsp (60ml)' }]);
      await fixture.whenStable();
      await pick('tsp');
      expect(values()).toEqual(['oil', '4', 'tsp (60ml)']);
    });

    it('should accept an empty amount straight away when the unit is enough', async () => {
      fixture.componentRef.setInput('ingredients', [{ name: 'salt', amount: NaN, unit: '' }]);
      await fixture.whenStable();
      expect(page().querySelector('.amount-error')).not.toBeNull();
      await pick('to taste');
      expect(page().querySelector('.amount-error')).toBeNull();
      expect(values()).toEqual(['salt', '', 'to taste']);

      await pick('grams');
      expect(page().querySelector('.amount-error')).not.toBeNull();
    });

    it('should list units where they belong', () => {
      const [without, withAmount] = component.unitChoices;
      expect(without.units.every(needsNoAmount)).toBe(true);
      expect(withAmount.units.some(needsNoAmount)).toBe(false);
    });
  });

  describe('leaving the amount empty', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    const boxes = () => [...page().querySelectorAll<HTMLInputElement>('.ingredient-row input')];
    const values = () => boxes().map(box => box.value);
    const error = () => page().querySelector('.amount-error');

    async function type(box: number, text: string) {
      boxes()[box].value = text;
      boxes()[box].dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
    }
    async function leave(box: number) {
      boxes()[box].dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      await fixture.whenStable();
    }

    beforeEach(async () => {
      fixture.componentRef.setInput('ingredients', [{ name: 'salt', amount: 0, unit: '' }]);
      await fixture.whenStable();
      await type(1, '');
      await leave(1);
      expect(error()).not.toBeNull();
    });

    it.each(['to taste', 'toTaste', 'as needed', 'to serve', 'to garnish', 'to cook with'])('should be fine when the unit is "%s"', async unit => {
      await type(2, unit);
      await leave(2);

      expect(error()).toBeNull();
      expect(values()).toEqual(['salt', '', unit]);
      expect(component.ingredients).toEqual([{ name: 'salt', amount: 0, unit }]);
    });

    it('should ask for an amount again when the unit needs one', async () => {
      await type(2, 'to taste');
      await leave(2);
      await type(2, 'tsp');
      await leave(2);

      expect(error()).not.toBeNull();
      expect(component.ingredients[0].amount).toBeNaN();
    });

    it('should still take an amount, also one that starts with 0', async () => {
      await type(2, 'to taste');
      await leave(2);
      await type(1, '0');
      expect(values()[1]).toBe('0');
      await type(1, '0.5');
      expect(values()[1]).toBe('0.5');
      expect(component.ingredients[0].amount).toBe(0.5);
    });

    it('should not hide an amount that cannot be read', async () => {
      await type(1, 'some');
      await type(2, 'to taste');
      await leave(2);

      expect(error()).not.toBeNull();
      expect(values()[1]).toBe('some');
    });
  });

  describe('paste box', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    const rows = () => [...page().querySelectorAll('.ingredient-row')];
    const boxes = (row: Element) => [...row.querySelectorAll('input')].map(input => input.value);
    const pasteBox = () => page().querySelector('textarea')!;

    async function type(box: HTMLInputElement | HTMLTextAreaElement, text: string) {
      box.value = text;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
    }

    async function paste(text: string) {
      await type(pasteBox(), text);
      page().querySelector<HTMLButtonElement>('.add-pasted')!.click();
      await fixture.whenStable();
    }

    it('should split the lines into rows after the existing ones, and empty the box', async () => {
      fixture.componentRef.setInput('ingredients', [{ name: 'egg', amount: 1, unit: 'count' }]);
      await paste('For the sauce:\n1/2 tsp salt');

      expect(rows().map(boxes)).toEqual([['egg', '1', 'count'], ['For the sauce'], ['salt', '½', 'tsp']]);
      expect(pasteBox().value).toBe('');
      expect(page().querySelector('.unclear')).toBeNull();
    });

    it('should highlight a line it cannot read until that row is edited', async () => {
      await paste('a good glug of oil\nsalt and pepper');
      expect(rows().map(row => row.classList.contains('unclear'))).toEqual([true, true]);
      expect(boxes(rows()[0])).toEqual(['a good glug of oil', '1', 'as needed']);

      await type(rows()[0].querySelector('input')!, 'oil');
      expect(rows().map(row => row.classList.contains('unclear'))).toEqual([false, true]);
    });

    it('should understand every example in the key without asking for a check', async () => {
      const examples = [...page().querySelectorAll('.key dt')].map(example => example.textContent!);
      await paste(examples.join('\n'));

      expect(examples.length).toBeGreaterThan(0);
      expect(rows().length).toBe(examples.length);
      expect(page().querySelector('.unclear')).toBeNull();
      const units = rows().slice(0, -1).map(row => boxes(row)[2]);
      expect(units).toEqual(examples.slice(0, -1).map(example => example.split(', ')[1]));
      expect(rows().at(-1)!.classList.contains('section-row')).toBe(true);
    });

    it('should show each example where the key says the recipe page does', async () => {
      const [inList, separate, toServe, headings] = component.key.map(group => group.entries.map(entry => entry.example));
      await paste([...inList, ...separate, ...toServe, ...headings].join('\n'));
      const [section, next, last] = toIngredientSections(component.ingredients);

      expect(section.lines.map(line => `${line.name}, ${line.amount}`.toLowerCase())).toEqual(inList);
      expect(section.asNeeded.map(name => name.toLowerCase())).toEqual(separate.map(example => example.split(', ')[0]));
      expect(`${next.title}:`).toBe(headings[0]);
      expect(last.lines.map(line => `${line.name}, ${last.title}`.toLowerCase())).toEqual(toServe);
    });

    it('should tell the parent form about the new rows', async () => {
      const changed = vi.fn();
      component.ingredientsChange.subscribe(changed);
      await paste('1 egg');
      expect(changed).toHaveBeenCalledWith([{ name: 'egg', amount: 1, unit: 'count' }]);
    });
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
