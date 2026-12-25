import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChoiceChips } from './choice-chips';

describe('ChoiceChips', () => {
  let fixture: ComponentFixture<ChoiceChips>;
  const chips = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ChoiceChips);
    fixture.componentRef.setInput('label', 'Type');
    fixture.componentRef.setInput('choices', [{ value: 'Main', count: 3 }, { value: 'Side', count: 0 }, { value: '4', text: '4 or more' }]);
    fixture.componentRef.setInput('chosen', ['Main']);
    await fixture.whenStable();
  });

  it('should show each choice with its count, and which are on', () => {
    expect(chips().map(chip => chip.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Main 3', 'Side 0', '4 or more']);
    expect(chips().map(chip => chip.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
  });

  it('should show only the image, with its name for screen readers, when it has one', async () => {
    fixture.componentRef.setInput('choices', [{ value: '1', image: '/slime.svg', imageName: 'Little work', count: 2 }]);
    await fixture.whenStable();

    expect(chips()[0].textContent?.trim()).toBe('2');
    expect(chips()[0].querySelector('img')?.alt).toBe('Little work');
  });

  it('should report the value that was pressed', () => {
    const pressed: string[] = [];
    fixture.componentInstance.toggled.subscribe(value => pressed.push(value));

    chips()[2].click();

    expect(pressed).toEqual(['4']);
  });
});
