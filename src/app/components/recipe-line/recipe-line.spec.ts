import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Recipe } from '../../models/recipe.models';
import { RecipeLine } from './recipe-line';

describe('RecipeLine', () => {
  async function show(recipe: Partial<Recipe>, chapter: string | null = null) {
    const fixture = TestBed.createComponent(RecipeLine);
    fixture.componentRef.setInput('recipe', { id: 7, name: 'Curry', servings: 2, ingredients: [], steps: [], ...recipe });
    fixture.componentRef.setInput('chapter', chapter);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('should show a recipe with its rating, slime, time, categories and link', async () => {
    const line = await show({ rating: 4, types: ['Main', 'Soup'], madeWith: ['Chicken'], totalMinutes: 240, effort: 1 }, 'Main');

    expect(line.querySelector('.name')?.textContent).toBe('Curry');
    expect(line.querySelector('.details')?.textContent).toBe('Soup · Chicken · 4 h');
    expect(line.querySelectorAll('app-ball-rating img')).toHaveLength(4);
    expect(line.querySelector<HTMLImageElement>('.slime')?.alt).toBe('Little work');
    expect(line.querySelector('a')?.getAttribute('href')).toBe('/recipes/7');
    expect(line.querySelector('input'), 'ratings are not changed here').toBeNull();
  });

  it('should only have something to pick when asked for', async () => {
    const pick = (line: HTMLElement) => line.querySelector<HTMLButtonElement>('.pick');
    expect(pick(await show({}))).toBeNull();

    const fixture = TestBed.createComponent(RecipeLine);
    fixture.componentRef.setInput('recipe', { id: 7, name: 'Curry', servings: 2, ingredients: [], steps: [] });
    fixture.componentRef.setInput('pickable', true);
    fixture.componentRef.setInput('current', true);
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    await fixture.whenStable();

    const button = pick(fixture.nativeElement)!;
    expect([button.getAttribute('aria-label'), button.getAttribute('aria-pressed')]).toEqual(['Show the photo of Curry', 'true']);
    button.click();
    expect(picked).toHaveBeenCalledOnce();
  });

  it('should leave out what a recipe does not have', async () => {
    const line = await show({});
    expect([line.querySelector('.details'), line.querySelector('.slime'), line.querySelector('app-ball-rating img')]).toEqual([null, null, null]);
  });
});
