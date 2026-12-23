import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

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
        id: 7, name: 'Soup', servings: 2, steps: [],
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

  it('should show amounts first, then what goes in to taste, under each section', () => {
    const page = fixture.nativeElement as HTMLElement;
    const shown = [...page.querySelectorAll('.ingredient-list li, .ingredient-to-taste, .ingredient-section')]
      .map(element => element.textContent?.replace(/\s+/g, ' ').trim());
    expect(shown).toEqual(['½ Onion small', 'To taste Salt', 'Dressing', '1 tsp Honey']);
  });
});
