import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RecipeRow } from './recipe-row';

const RECIPES = [
  { id: 7, name: 'Pizza', servings: 2, ingredients: [], steps: [] },
  { id: 8, name: 'Curry', servings: 2, ingredients: [], steps: [], rating: 4, types: ['Main'], madeWith: ['Chicken'], totalMinutes: 240, effort: 1 },
];

describe('RecipeRow', () => {
  let fixture: ComponentFixture<RecipeRow>;
  const row = () => fixture.nativeElement as HTMLElement;
  const strip = () => row().querySelector<HTMLElement>('.strip')!;
  const arrows = () => [...row().querySelectorAll<HTMLButtonElement>('.arrows button')];

  /** The test browser has no layout, so say how wide the cards and the row are. */
  async function open(cardsWidth: number, rowWidth: number, recipes = RECIPES) {
    fixture = TestBed.createComponent(RecipeRow);
    Object.defineProperties(strip(), { scrollWidth: { value: cardsWidth }, clientWidth: { value: rowWidth } });
    strip().scrollBy = vi.fn();
    strip().scrollTo = vi.fn();
    fixture.componentRef.setInput('heading', 'Mains');
    fixture.componentRef.setInput('recipes', recipes);
    await fixture.whenStable();
  }

  async function scrollTo(position: number) {
    strip().scrollLeft = position;
    strip().dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
  }

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('should show each recipe with its rating, slime, time, categories and link', async () => {
    await open(400, 400);

    const cards = [...row().querySelectorAll('.card')];
    expect(cards.map(card => card.querySelector('h3')?.textContent)).toEqual(['Pizza', 'Curry']);
    expect(cards.map(card => card.querySelectorAll('app-ball-rating img').length)).toEqual([0, 4]);
    expect(cards.map(card => card.querySelector('.categories')?.textContent)).toEqual([undefined, 'Main · Chicken']);
    const plans = cards.map(card => card.querySelector('app-time-and-effort')!);
    expect(plans.map(plan => plan.textContent?.trim())).toEqual(['', '4 h']);
    expect(plans.map(plan => plan.querySelector('img')?.alt)).toEqual([undefined, 'Little work']);
    expect(cards[0].getAttribute('href')).toBe('/recipes/7');
    expect(row().querySelector('input'), 'ratings are not changed here').toBeNull();
  });

  it('should have no arrows when every card fits', async () => {
    await open(400, 400);

    expect(arrows()).toEqual([]);
  });

  it('should only offer the arrows that lead somewhere', async () => {
    await open(1000, 400);
    expect(arrows().map(arrow => arrow.disabled)).toEqual([true, false]);
    expect([...strip().classList].sort()).toEqual(['fade-end', 'strip']);

    arrows()[1].click();
    expect(strip().scrollBy).toHaveBeenCalledWith({ left: 340 });

    await scrollTo(340);
    expect(arrows().map(arrow => arrow.disabled)).toEqual([false, false]);
    expect([...strip().classList].sort()).toEqual(['fade-end', 'fade-start', 'strip']);

    await scrollTo(600);
    expect(arrows().map(arrow => arrow.disabled)).toEqual([false, true]);
    expect([...strip().classList].sort()).toEqual(['fade-start', 'strip']);

    arrows()[0].click();
    expect(strip().scrollBy).toHaveBeenLastCalledWith({ left: -340 });
  });

  it.each([
    { by: 'the keyboard', keyboard: true, times: 1 },
    { by: 'the mouse', keyboard: false, times: 0 },
  ])('should bring a card into view $times times when reached with $by', async ({ keyboard, times }) => {
    await open(1000, 400);
    const card = row().querySelectorAll<HTMLElement>('.card')[1];
    card.matches = selector => selector === ':focus-visible' && keyboard;
    card.scrollIntoView = vi.fn();

    card.dispatchEvent(new Event('focus'));

    expect(card.scrollIntoView).toHaveBeenCalledTimes(times);
  });

  it('should carry on from the same place when the page is opened again', async () => {
    await open(1000, 400);
    await scrollTo(340);
    fixture.destroy();

    await open(1000, 400);

    expect(strip().scrollTo).toHaveBeenCalledWith({ left: 340, behavior: 'instant' });
  });

  it('should start from the beginning when it opens again with other recipes', async () => {
    await open(1000, 400);
    await scrollTo(340);
    fixture.destroy();

    await open(1000, 400, [RECIPES[1]]);

    expect(strip().scrollTo).not.toHaveBeenCalled();
    expect(strip().scrollLeft).toBe(0);
  });

  it('should stay where it is when a filter leaves its recipes the same', async () => {
    await open(1000, 400);
    await scrollTo(340);

    fixture.componentRef.setInput('recipes', [...RECIPES]);
    await fixture.whenStable();

    expect(strip().scrollLeft).toBe(340);
  });

  it('should go back to the start when the recipes change', async () => {
    await open(1000, 400);
    await scrollTo(340);

    fixture.componentRef.setInput('recipes', [RECIPES[1]]);
    await fixture.whenStable();

    expect(strip().scrollLeft).toBe(0);
  });
});
