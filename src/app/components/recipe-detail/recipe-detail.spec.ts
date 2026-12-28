import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { By } from '@angular/platform-browser';

import { RecipeNotes } from '../recipe-notes/recipe-notes';
import { RecipeDetail } from './recipe-detail';

describe('RecipeDetail', () => {
  let component: RecipeDetail;
  let fixture: ComponentFixture<RecipeDetail>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecipeDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } } }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RecipeDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne(request => request.url.endsWith('/7/recipeid'))
      .flush({
        id: 7, name: 'Soup', servings: 2, rating: 2, totalMinutes: 105, effort: 3, sourceUrl: 'https://www.example.com/soup', types: ['Main', 'Soup'], madeWith: ['Vegetarian'],
        steps: ['heat oil', 'Make the dressing----', 'Mix:', '•\thoney'],
        ingredients: [
          { name: 'salt', amount: 1, unit: 'toTaste' },
          { name: 'onion', amount: 0.5, unit: 'count (small)' },
          { name: 'Dressing', amount: 0, unit: 'step' },
          { name: 'honey', amount: 1, unit: 'tsp' }
        ]
      });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show amounts first, then what goes in as needed, under each section', () => {
    const page = fixture.nativeElement as HTMLElement;
    const shown = [...page.querySelectorAll('.ingredient-list li, .ingredient-as-needed, .section-title')]
      .map(element => element.textContent?.replace(/\s+/g, ' ').trim());
    expect(shown).toEqual(['½ Onion small', 'As needed Salt', 'Dressing', '1 tsp Honey', 'Make the dressing']);
  });

  it('should show its slime and total time', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector<HTMLImageElement>('app-effort-badge img')?.alt).toBe('A lot of work');
    expect(page.querySelector('.recipe-content')?.textContent).toContain('Total time: 1 h 45 min');
  });

  it('should link to the web page it came from', async () => {
    const link = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.recipe-source a');
    expect([link()?.textContent, link()?.href]).toEqual(['example.com', 'https://www.example.com/soup']);

    component.recipe!.sourceUrl = null;
    fixture.componentRef.changeDetectorRef.markForCheck();
    await fixture.whenStable();
    expect(link()).toBeNull();
  });

  it('should start at the top, with the steps on a paper of their own', () => {
    const papers = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.paper')];
    expect(papers.map(paper => [...paper.querySelectorAll('h1, h2')].map(heading => heading.textContent))).toEqual([['Soup', 'My notes', 'Ingredients'], ['Steps']]);

    document.documentElement.scrollTop = 900;
    TestBed.createComponent(RecipeDetail).detectChanges();
    expect(document.documentElement.scrollTop).toBe(0);
  });

  it('should keep showing changed notes', async () => {
    const page = fixture.nativeElement as HTMLElement;
    fixture.debugElement.query(By.directive(RecipeNotes)).triggerEventHandler('notesChange', 'More salt');
    await fixture.whenStable();
    expect(page.querySelector('app-recipe-notes .text')?.textContent).toBe('More salt');
  });

  it('should show its categories', () => {
    expect((fixture.nativeElement as HTMLElement).querySelector('.recipe-categories')?.textContent).toBe('Main · Soup · Vegetarian');
  });

  describe('copying the ingredients', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    const copyButton = () => page().querySelector<HTMLButtonElement>('.copy-btn')!;
    const writeText = vi.fn();

    beforeEach(() => vi.stubGlobal('navigator', { clipboard: { writeText } }));
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      writeText.mockReset();
    });

    it('should copy them and say so for a moment', async () => {
      vi.useFakeTimers();
      writeText.mockResolvedValue(undefined);
      copyButton().click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(writeText).toHaveBeenCalledExactlyOnceWith('Onion (small), ½\nSalt\nHoney, 1 tsp');
      expect(copyButton().textContent?.trim()).toBe('Copied');

      await vi.advanceTimersByTimeAsync(2000);
      fixture.detectChanges();
      expect(copyButton().textContent?.trim()).toBe('Copy');
    });

    it('should say when they could not be copied', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      writeText.mockRejectedValue(new Error('Not allowed'));
      copyButton().click();
      await fixture.whenStable();

      expect(page().querySelector('.copy-error')?.textContent).toContain('could not be copied');
      expect(copyButton().textContent?.trim()).toBe('Copy');
    });
  });

  describe('rating', () => {
    const page = () => fixture.nativeElement as HTMLElement;
    const shown = () => page().querySelector('.value')?.textContent;
    const click = (ball: number) => page().querySelectorAll<HTMLInputElement>('input[name="rating"]')[ball - 1].click();
    const nextSave = () => TestBed.inject(HttpTestingController).expectOne(r => r.method === 'PUT' && r.url.endsWith('/7/rating'));

    afterEach(() => {
      TestBed.inject(HttpTestingController).verify();
      vi.restoreAllMocks();
    });

    it('should save only the rating as soon as a ball is clicked', async () => {
      expect(shown()).toBe('2 out of 5');
      click(4);
      await fixture.whenStable();
      expect(shown()).toBe('4 out of 5');

      const save = nextSave();
      expect(save.request.body).toEqual({ rating: 4 });
      save.flush(null);
      await fixture.whenStable();
      expect(shown()).toBe('4 out of 5');
    });

    it('should clear the rating', async () => {
      page().querySelector<HTMLButtonElement>('.clear')!.click();

      const save = nextSave();
      expect(save.request.body).toEqual({ rating: null });
      save.flush(null);
      await fixture.whenStable();
      expect(shown()).toBe('Not rated');
    });

    it('should go back to the saved rating and say so when a save fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      click(5);
      await fixture.whenStable();
      nextSave().error(new ProgressEvent('error'));
      await fixture.whenStable();

      expect(shown()).toBe('2 out of 5');
      expect(page().querySelectorAll<HTMLInputElement>('input[name="rating"]')[1].checked).toBe(true);
      expect(page().querySelector('.rating-error')?.textContent).toContain('Your rating was not saved.');

      click(3);
      nextSave().flush(null);
      await fixture.whenStable();
      expect(shown()).toBe('3 out of 5');
      expect(page().querySelector('.rating-error')).toBeNull();
    });

    it('should hold the Edit button until the rating is saved', async () => {
      const edit = [...page().querySelectorAll<HTMLButtonElement>('.edit-btn')].find(b => b.textContent?.includes('Edit'))!;
      expect(edit.disabled).toBe(false);

      click(4);
      await fixture.whenStable();
      expect(edit.disabled).toBe(true);

      nextSave().flush(null);
      await fixture.whenStable();
      expect(edit.disabled).toBe(false);
    });

    it('should keep the first of two quick clicks when only the second fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      click(3);
      click(5);
      nextSave().flush(null);
      nextSave().flush('', { status: 500, statusText: 'Server Error' });
      await fixture.whenStable();

      expect(shown()).toBe('3 out of 5');
      expect(page().querySelector('.rating-error')?.textContent).toContain('Your rating was not saved.');
    });

    it('should save quick clicks in order, keeping the last one on screen', async () => {
      click(3);
      click(5);
      const first = nextSave(); // the second waits its turn
      expect(first.request.body).toEqual({ rating: 3 });
      first.flush(null);
      await fixture.whenStable();
      expect(shown()).toBe('5 out of 5');

      const second = nextSave();
      expect(second.request.body).toEqual({ rating: 5 });
      second.flush(null);
      await fixture.whenStable();
      expect(shown()).toBe('5 out of 5');
    });
  });

  it('should number the steps under each heading, with bullets under their step', () => {
    const lists = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ol')];
    expect(lists.map(list => [...list.children].map(step => step.textContent?.trim()))).toEqual([
      ['Heat oil'],
      [expect.stringMatching(/^Mix:/)],
    ]);
    expect(lists[1].querySelector('.step-details li')?.textContent).toBe('Honey');
  });
});
