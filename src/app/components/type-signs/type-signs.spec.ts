import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TypeSigns } from './type-signs';

const CHOICES = [
  { value: 'On the menu', count: 9 },
  { value: 'Breakfast & lunch', text: 'Breakfast', count: 2 },
  { value: 'Soup', text: 'Soups', count: 0 },
];

describe('TypeSigns', () => {
  let fixture: ComponentFixture<TypeSigns>;
  const signs = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];

  beforeEach(async () => {
    fixture = TestBed.createComponent(TypeSigns);
    fixture.componentRef.setInput('choices', CHOICES);
    fixture.componentRef.setInput('chosen', ['Soup', 'On the menu']);
  });

  it('should show a drawing, name and count on each sign', async () => {
    await fixture.whenStable();
    expect(signs().map(sign => sign.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['On the menu 9', 'Breakfast 2', 'Soups 0']);
    expect(signs().every(sign => sign.querySelector('svg path, svg circle'))).toBe(true);
  });

  it('should say which signs are on, and which was pressed', async () => {
    await fixture.whenStable();
    expect(signs().map(sign => sign.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'true']);

    const pressed = vi.fn();
    fixture.componentInstance.toggled.subscribe(pressed);
    signs()[1].click();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('Breakfast & lunch');
  });

  it('should start where a chosen sign can be seen', async () => {
    fixture.componentRef.setInput('chosen', ['Soup']);
    // The test browser has no layout, so say where the sign is.
    const place = (name: 'offsetTop' | 'offsetHeight' | 'clientHeight', value: number) =>
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value });
    const before = (['offsetTop', 'offsetHeight', 'clientHeight'] as const).map(name =>
      [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)] as const);
    place('offsetTop', 700);
    place('offsetHeight', 100);
    place('clientHeight', 300);
    try {
      await fixture.whenStable();
      expect((fixture.nativeElement as HTMLElement).querySelector('.signs')!.scrollTop).toBe(600);
    } finally {
      for (const [name, was] of before) {
        if (was) Object.defineProperty(HTMLElement.prototype, name, was);
        else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
      }
    }
  });
});
