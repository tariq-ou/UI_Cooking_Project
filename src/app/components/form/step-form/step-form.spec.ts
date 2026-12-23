import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StepsForm } from './step-form';

describe('StepsForm', () => {
  let component: StepsForm;
  let fixture: ComponentFixture<StepsForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StepsForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StepsForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
