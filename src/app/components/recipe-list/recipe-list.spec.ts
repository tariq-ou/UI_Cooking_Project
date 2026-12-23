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
      { id: 7, name: 'Pizza', servings: 2, ingredients: [], steps: [] }
    ]);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show each recipe with a link to its page', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.card h2')?.textContent).toContain('Pizza');
    expect(page.querySelector('.card a')?.getAttribute('href')).toBe('/recipes/7');
  });
});
