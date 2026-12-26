import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RecipeListAddress } from '../../services/recipe-list-address';
import { Book } from './book';

describe('Book', () => {
  let fixture: ComponentFixture<Book>;
  const tabs = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.tab')];
  const tab = (name: string) => tabs().find(each => each.textContent?.trim() === name)!;
  const current = () => tabs().filter(each => each.getAttribute('aria-current') === 'page').map(each => each.textContent?.trim());

  async function open(type?: string | null) {
    fixture.componentRef.setInput('open', type);
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Book);
  });

  afterEach(() => sessionStorage.clear());

  it('should have a tab with a drawing for the contents and each type', async () => {
    await open(null);
    expect(tabs()).toHaveLength(12);
    expect(tabs().every(each => each.querySelector('svg path, svg rect, svg circle'))).toBe(true);
  });

  it('should mark the chapter that is open, if there is one', async () => {
    await open(null);
    expect(current()).toEqual(['Contents']);
    await open('Main');
    expect(current()).toEqual(['Mains']);
    await open(undefined);
    expect(current()).toEqual([]);
  });

  it('should say that a recipe is in the chapter, rather than being its page', async () => {
    fixture.componentRef.setInput('current', 'true');
    await open('Main');
    expect(tab('Mains').getAttribute('aria-current')).toBe('true');
  });

  it('should keep the sorting and filters for another chapter, but not the page or search', async () => {
    TestBed.inject(RecipeListAddress).queryParams = { type: ['Main'], name: 'pie', page: 2, rating: 4, sort: 'name' };
    await open('Main');
    expect(tab('Soups').getAttribute('href')).toBe('/recipes?rating=4&sort=name&type=Soup');
    expect(tab('Contents').getAttribute('href')).toBe('/recipes?sort=name');
  });
});
