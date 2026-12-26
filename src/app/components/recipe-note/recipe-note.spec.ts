import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Recipe } from '../../models/recipe.models';
import { RecipeNote } from './recipe-note';

describe('RecipeNote', () => {
  let fixture: ComponentFixture<RecipeNote>;
  const note = () => (fixture.nativeElement as HTMLElement).querySelector('a')!;
  const text = (selector: string) => note().querySelector(selector)?.textContent;

  async function open(recipe: Partial<Recipe>) {
    fixture = TestBed.createComponent(RecipeNote);
    fixture.componentRef.setInput('recipe', { id: 8, name: 'Curry', servings: 2, ingredients: [], steps: [], ...recipe });
    await fixture.whenStable();
  }

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('should show the recipe and lead to it', async () => {
    await open({ rating: 4, types: ['Main', 'Soup'], madeWith: ['Chicken'], totalMinutes: 240, effort: 1 });

    expect(note().getAttribute('href')).toBe('/recipes/8');
    expect(text('h3')).toBe('Curry');
    expect(text('.details')).toBe('Mains · Soups · 4 h');
    expect(note().querySelectorAll('app-ball-rating img')).toHaveLength(4);
    expect(note().querySelector<HTMLImageElement>('.slime')?.alt).toBe('Little work');
    expect(note().querySelector('input'), 'ratings are not changed here').toBeNull();
  });

  it.each([
    { types: ['On the menu', 'Main'], rating: null, stamped: true, brassPin: true },
    { types: ['On the menu', 'Main'], rating: 3, stamped: false, brassPin: true },
    { types: ['Main'], rating: null, stamped: false, brassPin: false },
  ])('should be stamped New ($stamped) with $types and rating $rating', async ({ types, rating, stamped, brassPin }) => {
    await open({ types, rating });

    expect(text('.stamp')).toBe(stamped ? 'New' : undefined);
    expect(note().classList.contains('on-the-menu')).toBe(brassPin);
    expect(note().querySelectorAll('app-ball-rating img')).toHaveLength(rating ?? 0);
  });

  it.each([
    [undefined, 'Not sorted yet'],
    [[], 'Not sorted yet'],
    [['On the menu'], 'On the menu'],
    [['Drink'], 'Drink'],
  ])('should say what kind of dish it is for %j', async (types, expected) => {
    await open({ types });
    expect(text('.details')).toBe(expected);
  });
});
