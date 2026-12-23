import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RecipeNew } from './recipe-new';

describe('RecipeNew', () => {
  let component: RecipeNew;
  let fixture: ComponentFixture<RecipeNew>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecipeNew],
      providers: [provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RecipeNew);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
