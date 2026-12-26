import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';

import { HomeComponent } from './home';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should lead to the board and to the form, on one paper', () => {
    const paper = (fixture.nativeElement as HTMLElement).querySelector('.board > .paper')!;
    expect(paper.querySelector('h1')?.textContent).toBe('BaBadoosh');
    expect(paper.querySelector('a')?.getAttribute('href')).toBe('/recipes');
    expect(paper.querySelector('button')?.textContent).toBe('Add Your Own');
  });
});
