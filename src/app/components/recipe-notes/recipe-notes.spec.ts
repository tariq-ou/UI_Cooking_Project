import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RecipeNotes } from './recipe-notes';

describe('RecipeNotes', () => {
  let fixture: ComponentFixture<RecipeNotes>;
  const page = () => fixture.nativeElement as HTMLElement;
  const find = <T extends HTMLElement>(selector: string) => page().querySelector<T>(selector);
  const dialog = () => find<HTMLDialogElement>('dialog')!;
  const box = () => find<HTMLTextAreaElement>('textarea')!;
  const button = (name: string) => [...page().querySelectorAll('button')].find(b => b.textContent?.trim() === name)!;
  const nextSave = () => TestBed.inject(HttpTestingController).expectOne(r => r.method === 'PUT' && r.url.endsWith('/7/notes'));

  async function show(notes: string | null) {
    fixture = TestBed.createComponent(RecipeNotes);
    fixture.componentRef.setInput('recipeId', 7);
    fixture.componentRef.setInput('recipeName', 'Soup');
    fixture.componentRef.setInput('notes', notes);
    fixture.componentInstance.notesChange.subscribe(changed => fixture.componentRef.setInput('notes', changed));
    await fixture.whenStable();
  }

  async function click(element: HTMLElement) {
    element.click();
    await fixture.whenStable();
  }

  async function type(text: string) {
    box().value = text;
    box().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  beforeEach(() => {
    // Node has an unfinished localStorage of its own, which hides the test browser's.
    vi.stubGlobal('localStorage', sessionStorage);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    // The test browser has no pop-ups.
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('should add a first note', async () => {
    await show(null);
    expect(find('.note')).toBeNull();
    await click(button('＋ Add a note'));
    expect(dialog().open).toBe(true);
    expect(document.activeElement).toBe(box());

    await type('More ginger\n');
    await click(button('Save'));
    const save = nextSave();
    expect(save.request.body).toEqual({ notes: 'More ginger', previous: '' });
    save.flush({ notes: 'More ginger' });
    await fixture.whenStable();

    expect(dialog().open).toBe(false);
    expect(find('.text')?.textContent).toBe('More ginger');
    expect(sessionStorage.length).toBe(0);
  });

  it('should open with the notes there are, from anywhere on the paper', async () => {
    await show('More ginger');
    await click(find('.text')!);
    expect(box().value).toBe('More ginger');

    await click(button('Save'));
    expect(dialog().open).toBe(false);
  });

  it('should go back to the button when the notes are removed', async () => {
    await show('More ginger');
    await click(button('Edit'));
    await type('');
    await click(button('Save'));
    nextSave().flush({ notes: null });
    await fixture.whenStable();
    expect(button('＋ Add a note')).toBeTruthy();
  });

  it('should stay open with the text when saving fails, and save it again', async () => {
    await show('Old');
    await click(button('Edit'));
    await type('New');
    await click(button('Save'));
    nextSave().error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(dialog().open).toBe(true);
    expect(box().value).toBe('New');
    expect(find('.error')?.textContent).toContain('Your note was not saved.');

    await click(button('Save'));
    nextSave().flush({ notes: 'New' });
    await fixture.whenStable();
    expect(dialog().open).toBe(false);
  });

  it('should stop waiting for a computer that never answers', async () => {
    await show('Old');
    await click(button('Edit'));
    await type('New');
    vi.useFakeTimers();
    button('Save').click();
    nextSave();
    vi.advanceTimersByTime(15_000);
    fixture.detectChanges();
    expect(button('Save').disabled).toBe(false);
    expect(find('.error')?.textContent).toContain('Your note was not saved.');
  });

  it('should show what the notes say when they were changed somewhere else, and replace them only when asked again', async () => {
    await show('Old');
    await click(button('Edit'));
    await type('Mine');
    await click(button('Save'));
    nextSave().flush({ notes: 'From the phone' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();

    expect(dialog().open).toBe(true);
    expect(box().value).toBe('Mine');
    expect(find('.now')?.textContent).toContain('From the phone');

    await click(button('Save'));
    const again = nextSave();
    expect(again.request.body).toEqual({ notes: 'Mine', previous: 'From the phone' });
    again.flush({ notes: 'Mine' });
  });

  it('should ask before leaving with changes, also with Escape', async () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await show('Old');
    await click(button('Edit'));
    await type('New');

    const escape = new Event('cancel', { cancelable: true });
    dialog().dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(dialog().open).toBe(true);

    ask.mockReturnValue(true);
    await click(button('Cancel'));
    expect(ask).toHaveBeenCalledTimes(2);
    expect(dialog().open).toBe(false);
    expect(find('.unsaved')).toBeNull();

    await click(button('Edit'));
    expect(box().value).toBe('Old');
    await click(button('Cancel'));
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('should bring back text that was not saved when the app was closed', async () => {
    await show('Old');
    await click(button('Edit'));
    await type('New');
    fixture.destroy();

    await show('Changed since');
    expect(find('.unsaved')).not.toBeNull();
    await click(button('Edit'));
    expect(box().value).toBe('New');

    await click(button('Save'));
    const save = nextSave();
    expect(save.request.body.previous).toBe('Old');
    save.flush({ notes: 'New' });
  });

  it('should forget kept text once the notes say the same', async () => {
    await show('Old');
    await click(button('Edit'));
    await type('New');
    // Saved, but the answer never came
    fixture.destroy();
    await show('New');
    expect(sessionStorage.length).toBe(0);

    fixture.componentRef.setInput('notes', 'New, less salt');
    await fixture.whenStable();
    expect(find('.unsaved')).toBeNull();
  });

  it('should not keep a change that was undone', async () => {
    await show('Old');
    await click(button('Edit'));
    await type('Olde');
    await type('Old');
    expect(sessionStorage.length).toBe(0);
  });

  it('should keep what is being typed when the notes change on the page', async () => {
    await show('Old');
    await click(button('Edit'));
    await type('Mine');
    fixture.componentRef.setInput('notes', 'From the phone');
    await fixture.whenStable();
    expect(box().value).toBe('Mine');

    await click(button('Save'));
    const save = nextSave();
    expect(save.request.body).toEqual({ notes: 'Mine', previous: 'Old' });
    save.flush({ notes: 'Mine' });
  });

  it('should let text be selected on the paper, without blocking the button', async () => {
    vi.stubGlobal('getSelection', () => 'ginger');
    await show('More ginger');
    await click(find('.text')!);
    expect(dialog().open).toBe(false);
    await click(button('Edit'));
    expect(dialog().open).toBe(true);
  });

  it('should only show the notes without a connection', async () => {
    await show('More ginger');
    fixture.componentRef.setInput('editable', false);
    await fixture.whenStable();
    expect(button('Edit').disabled).toBe(true);
    await click(find('.text')!);
    expect(dialog().open).toBe(false);
  });
});
