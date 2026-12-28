import { ComponentFixture, TestBed } from '@angular/core/testing';

import { By } from '@angular/platform-browser';
import { CdkDropList } from '@angular/cdk/drag-drop';

import { StepsForm } from './step-form';

describe('StepsForm', () => {
  let component: StepsForm;
  let fixture: ComponentFixture<StepsForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StepsForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StepsForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const page = () => fixture.nativeElement as HTMLElement;
  const rows = () => [...page().querySelectorAll('.step-row')];
  const texts = () => rows().map(row => row.querySelector('.marker')!.textContent + row.querySelector('textarea')!.value);

  async function type(box: HTMLTextAreaElement, text: string) {
    box.value = text;
    box.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function choose(row: number, value: string) {
    const select = rows()[row].querySelector('select')!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function click(button: Element) {
    (button as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  async function open(...steps: string[]) {
    fixture.componentRef.setInput('steps', steps);
    await fixture.whenStable();
  }

  it('should show saved steps without their symbols, numbered as on the recipe page', async () => {
    await open('Heat', 'Sauce---', 'Mix:', '• salt', 'Fry');
    expect(texts()).toEqual(['1.Heat', 'Sauce', '1.Mix:', '•salt', '2.Fry']);
    expect(rows().map(row => row.querySelector('select')!.value)).toEqual(['step', 'heading', 'step', 'bullet', 'step']);
  });

  it('should add pasted lines after the saved ones, and empty the box', async () => {
    await open('Heat');
    await type(page().querySelector('#paste-steps')!, 'To serve:\n1. Plate up');
    await click(page().querySelector('.add-pasted')!);

    expect(component.steps).toEqual(['Heat', 'To serve---', 'Plate up']);
    expect(texts()).toEqual(['1.Heat', 'To serve', '1.Plate up']);
    expect(page().querySelector<HTMLTextAreaElement>('#paste-steps')!.value).toBe('');
  });

  it('should save a line as the type chosen for it', async () => {
    await open('Heat', 'Sauce', 'salt');
    await choose(1, 'heading');
    expect(component.steps).toEqual(['Heat', 'Sauce---', 'salt']);

    await choose(1, 'step');
    await choose(2, 'bullet');
    expect(component.steps).toEqual(['Heat', 'Sauce', '• salt']);
  });

  it('should only offer bullets below a step', async () => {
    await open('Heat', 'Sauce---', 'Mix', '• salt', '• pepper');
    const disabled = rows().map(row => row.querySelector<HTMLOptionElement>('option[value="bullet"]')!.disabled);
    expect(disabled).toEqual([true, false, true, false, false]);
  });

  it('should turn bullets into steps when the step above them is removed', async () => {
    await open('Mix', '• salt', '• pepper');
    await click(rows()[0].querySelector('.remove')!);
    expect(component.steps).toEqual(['salt', 'pepper']);
    expect(texts()).toEqual(['1.salt', '2.pepper']);
  });

  it('should keep the text as typed when the parent form sends the change back', async () => {
    component.stepsChange.subscribe(steps => fixture.componentRef.setInput('steps', steps));
    await click([...page().querySelectorAll('button')].find(button => button.textContent === 'Add Step')!);
    expect(rows().length).toBe(1);

    await type(rows()[0].querySelector('textarea')!, 'Heat ');
    expect(component.steps).toEqual(['Heat']);
    expect(texts()).toEqual(['1.Heat ']);
  });

  const key = async (row: number, name: string) => {
    const handle = rows()[row].querySelector<HTMLElement>('.handle')!;
    handle.focus();
    const event = new KeyboardEvent('keydown', { key: name, cancelable: true });
    handle.dispatchEvent(event);
    await fixture.whenStable();
    return event;
  };

  it('should save and renumber the steps in their new order when a row is dropped', async () => {
    await open('Heat', 'Mix', '• salt', 'Fry');
    fixture.debugElement.query(By.directive(CdkDropList)).triggerEventHandler('cdkDropListDropped', { previousIndex: 1, currentIndex: 0 });
    await fixture.whenStable();

    expect(component.steps).toEqual(['Mix', '• salt', 'Heat', 'Fry']);
    expect(texts()).toEqual(['1.Mix', '•salt', '2.Heat', '3.Fry']);
  });

  it('should make a dropped bullet a step when there is none above it', async () => {
    await open('Mix', '• salt');
    component.move(1, 0);
    expect(component.steps).toEqual(['salt', 'Mix']);
  });

  it('should move a row with the arrow keys, again and again, without scrolling the page', async () => {
    await open('Heat', 'Mix', 'Fry');
    const event = await key(0, 'ArrowDown');
    expect(event.defaultPrevented).toBe(true);
    expect(component.steps).toEqual(['Mix', 'Heat', 'Fry']);
    expect(document.activeElement).toBe(rows()[1].querySelector('.handle'));

    await key(1, 'ArrowDown');
    await key(2, 'ArrowDown');
    expect(component.steps).toEqual(['Mix', 'Fry', 'Heat']);
    await key(2, 'ArrowUp');
    expect(component.steps).toEqual(['Mix', 'Heat', 'Fry']);
  });

  it('should follow presses that come before the page has caught up', async () => {
    await open('Heat', 'Mix', 'Fry');
    const handle = rows()[0].querySelector('.handle')!;
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await fixture.whenStable();
    expect(component.steps).toEqual(['Mix', 'Fry', 'Heat']);
  });

  it('should not send a change when a row is dropped where it was', async () => {
    await open('Heat', 'Mix', '• salt');
    const sent = vi.fn();
    component.stepsChange.subscribe(sent);
    component.move(1, 1);
    component.move(1, 2);
    expect(sent).not.toHaveBeenCalled();
  });

  it('should keep the mark on a moved line that may have been misread', async () => {
    component.addRead([{ text: 'Heat', heading: false, unclear: true }, { text: 'Mix', heading: false, unclear: false }]);
    component.move(0, 1);
    expect(component.lines.map(line => component.isUnclear(line))).toEqual([false, true]);
  });
});
