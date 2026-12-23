import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RecipeListComponent } from './recipe-list';

describe('RecipeListComponent', () => {
  let component: RecipeListComponent;
  let fixture: ComponentFixture<RecipeListComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecipeListComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RecipeListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    // Answer the request here, so the test never needs the real API.
    http.expectOne(request => request.url.endsWith('/GetRecipes')).flush([
      { id: 7, name: 'Pizza', servings: 2, ingredients: [], steps: [] },
      { id: 8, name: 'Curry', servings: 2, ingredients: [], steps: [], rating: 4 }
    ]);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show the balls of rated recipes only, and not let them be changed here', () => {
    const cards = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.card')];
    expect(cards.map(card => card.querySelectorAll('app-ball-rating img').length)).toEqual([0, 4]);
    expect(cards[1].querySelector('input')).toBeNull();
  });

  it('should show each recipe with a link to its page', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.card h2')?.textContent).toContain('Pizza');
    expect(page.querySelector('.card a')?.getAttribute('href')).toBe('/recipes/7');
  });
});
