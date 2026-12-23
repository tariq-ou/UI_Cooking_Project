import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { Header } from './header';

@Component({ template: '' })
class AnyPage {}

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  const link = (name: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].find(a => a.textContent?.trim() === name)!;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter([{ path: '**', component: AnyPage }])]
    });
    fixture = TestBed.createComponent(Header);
    await fixture.whenStable();
  });

  it('should link to the home and recipes pages', () => {
    expect(link('BaBadoosh').getAttribute('href')).toBe('/');
    expect(link('Recipes').getAttribute('href')).toBe('/recipes');
  });

  it('should mark Recipes while on the recipes page, filtered or not', async () => {
    expect(link('Recipes').getAttribute('aria-current')).toBeNull();

    await TestBed.inject(Router).navigateByUrl('/recipes?type=Main');
    await fixture.whenStable();

    expect(link('Recipes').getAttribute('aria-current')).toBe('page');
  });
});
