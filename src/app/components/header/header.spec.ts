import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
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
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', component: AnyPage }])]
    });
    fixture = TestBed.createComponent(Header);
    await fixture.whenStable();
  });

  it('should link to the home and recipes pages', () => {
    expect(link('BaBadoosh').getAttribute('href')).toBe('/');
    expect(link('Recipes').getAttribute('href')).toBe('/recipes');
  });

  it('should open the form for a new recipe', async () => {
    const add = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[aria-label="Add Recipe"]')!;
    add.click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/add-recipe');
    expect(add.getAttribute('aria-current')).toBe('page');
    expect(link('Recipes').getAttribute('aria-current')).toBeNull();
  });

  describe('Export', () => {
    const button = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
      .find(b => /^(Export|Saving…)$/.test(b.textContent!.trim()))!;
    const request = () => TestBed.inject(HttpTestingController).expectOne(r => r.method === 'POST' && r.url.endsWith('/export'));
    let alert: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      vi.spyOn(console, 'error').mockImplementation(() => {});
      alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    });
    afterEach(() => vi.restoreAllMocks());

    it.each([
      [{ recipes: 27, backup: 'sent', problem: null }, /^27 recipes backed up to GitHub\.$/],
      [{ recipes: 1, backup: 'sent', problem: null }, /^1 recipe backed up/],
      [{ recipes: 27, backup: 'unchanged', problem: null }, /^Already backed up/],
      [{ recipes: 27, backup: 'failed', problem: 'No internet.' }, /^27 recipes saved on your Mac, but not sent to GitHub\.\s+No internet\./],
      [{ recipes: 27, backup: 'off', problem: null }, /^27 recipes saved on your Mac only/],
      [null, /^Recipes exported successfully$/],
    ])('should say how it went: %j', (answer, message) => {
      button().click();
      request().flush(answer);
      expect(alert).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(message));
    });

    it('should not be pressed twice while it is saving', async () => {
      button().click();
      await fixture.whenStable();
      expect(button().textContent).toBe('Saving…');
      expect(button().disabled).toBe(true);

      request().flush('', { status: 500, statusText: 'Error' });
      await fixture.whenStable();
      expect(alert).toHaveBeenCalledExactlyOnceWith('Export failed');
      expect(button().textContent).toBe('Export');
      expect(button().disabled).toBe(false);
    });

    it('should do nothing when the user changes their mind', () => {
      vi.mocked(window.confirm).mockReturnValue(false);
      button().click();
      TestBed.inject(HttpTestingController).expectNone(r => r.url.endsWith('/export'));
    });
  });

  it('should mark Recipes while on the recipes page, filtered or not', async () => {
    expect(link('Recipes').getAttribute('aria-current')).toBeNull();

    await TestBed.inject(Router).navigateByUrl('/recipes?type=Main');
    await fixture.whenStable();

    expect(link('Recipes').getAttribute('aria-current')).toBe('page');
  });
});
