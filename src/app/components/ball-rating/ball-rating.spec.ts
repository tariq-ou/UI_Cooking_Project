import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BallRating } from './ball-rating';

describe('BallRating', () => {
  let fixture: ComponentFixture<BallRating>;
  let chosen: (number | null)[];
  const page = () => fixture.nativeElement as HTMLElement;
  const choices = () => [...page().querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  const litBalls = () => page().querySelectorAll('img:not(.off)').length;

  async function show(rating: number | null | undefined, editable: boolean) {
    fixture = TestBed.createComponent(BallRating);
    fixture.componentRef.setInput('rating', rating);
    fixture.componentRef.setInput('editable', editable);
    chosen = [];
    fixture.componentInstance.rated.subscribe(rating => chosen.push(rating));
    await fixture.whenStable();
  }

  it('should show the 1, 2 and 3-star balls for a rating of 3', async () => {
    await show(3, false);

    const images = [...page().querySelectorAll('img')].map(image => image.src);
    expect(images).toEqual([1, 2, 3].map(ball => expect.stringMatching(`/rating/${ball}\\.webp$`)));
    expect(page().querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Rated 3 out of 5');
    expect(choices()).toEqual([]);
  });

  it.each([null, undefined])('should show nothing for a recipe that is not rated (%s)', async rating => {
    await show(rating, false);

    expect(page().textContent?.trim()).toBe('');
    expect(page().querySelector('img')).toBeNull();
  });

  it('should show the current rating when it can be changed', async () => {
    await show(2, true);

    expect(litBalls()).toBe(2);
    expect(choices().map(choice => choice.checked)).toEqual([false, true, false, false, false]);
    expect(page().querySelector('.value')?.textContent).toBe('2 out of 5');
  });

  it('should offer all five balls, unlit and with nothing to clear, before a rating is given', async () => {
    await show(null, true);

    expect(choices()).toHaveLength(5);
    expect(litBalls()).toBe(0);
    expect(page().querySelector('.value')?.textContent).toBe('Not rated');
    expect(page().querySelector('.clear')).toBeNull();
  });

  it('should report the ball that was clicked', async () => {
    await show(null, true);

    choices()[3].click();

    expect(chosen).toEqual([4]);
  });

  it('should report null when the rating is cleared', async () => {
    await show(4, true);

    page().querySelector<HTMLButtonElement>('.clear')!.click();

    expect(chosen).toEqual([null]);
  });

  it('should move the keyboard back to the balls when Clear disappears', async () => {
    await show(4, true);
    document.body.appendChild(page());
    const clear = page().querySelector<HTMLButtonElement>('.clear')!;
    clear.focus();

    clear.click();
    fixture.componentRef.setInput('rating', null);
    await fixture.whenStable();

    expect(page().querySelector('.clear')).toBeNull();
    expect(document.activeElement).toBe(choices()[0]);
    expect(choices().some(choice => choice.checked)).toBe(false);
  });

  it('should light the balls up to the mouse, then go back', async () => {
    await show(1, true);

    choices()[4].parentElement!.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();
    expect(litBalls()).toBe(5);

    page().querySelector('fieldset')!.dispatchEvent(new MouseEvent('mouseleave'));
    await fixture.whenStable();
    expect(litBalls()).toBe(1);
    expect(chosen).toEqual([]);
  });
});
