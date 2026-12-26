import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Swipe } from './swipe';

@Component({
  imports: [Swipe],
  template: `<a appSwipe hasNext [hasPrevious]="false" (swiped)="swiped.push($event)" (click)="clicks = clicks + 1">Pie</a>`,
})
class Page {
  swiped: number[] = [];
  clicks = 0;
}

describe('Swipe', () => {
  let fixture: ComponentFixture<Page>;
  const link = () => (fixture.nativeElement as HTMLElement).querySelector('a')!;

  function touch(type: string, x: number, pointerType = 'touch') {
    link().dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerId: 1, isPrimary: true, clientX: x, pointerType }));
  }

  async function drag(from: number, to: number, pointerType?: string) {
    touch('pointerdown', from, pointerType);
    touch('pointermove', to, pointerType);
    const during = link().style.transform;
    touch('pointerup', to, pointerType);
    link().click();
    await fixture.whenStable();
    return during;
  }

  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    fixture = TestBed.createComponent(Page);
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should follow a finger to the left and ask for the next one, without also being a click', async () => {
    expect(await drag(300, 200)).toBe('translateX(-100px)');
    expect(fixture.componentInstance.swiped).toEqual([1]);
    expect(link().style.transform).toBe('');
    expect(fixture.componentInstance.clicks).toBe(0);
  });

  it('should open the link again when it is clicked later, as with a screen reader', async () => {
    await drag(300, 200);
    await new Promise(resolve => setTimeout(resolve, 450));
    link().click();
    expect(fixture.componentInstance.clicks).toBe(1);
  });

  it('should spring back where there is nothing, or after a short way', async () => {
    expect(await drag(200, 300), 'there is no previous one').toBe('translateX(25px)');
    await drag(300, 270);
    expect(fixture.componentInstance.swiped).toEqual([]);
    expect(link().style.transform).toBe('');
  });

  it('should leave tapping and the mouse alone', async () => {
    await drag(300, 297);
    await drag(300, 100, 'mouse');
    expect(fixture.componentInstance.swiped).toEqual([]);
    expect(fixture.componentInstance.clicks).toBe(2);
  });

  it('should go back when the finger scrolls the page instead', () => {
    touch('pointerdown', 300);
    touch('pointermove', 280);
    touch('pointercancel', 280);
    expect(link().style.transform).toBe('');
  });
});
