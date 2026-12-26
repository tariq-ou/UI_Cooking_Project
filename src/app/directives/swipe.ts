import { booleanAttribute, DestroyRef, Directive, ElementRef, inject, input, output } from '@angular/core';

/** How far a finger has to go before it counts as a swipe rather than a tap, and before it changes anything. */
const STARTS = 8;
const ENOUGH = 50;
/** How long after a swipe a click still belongs to it, in milliseconds. */
const CLICK = 400;

/**
 * Lets a finger flick something aside for the next or previous one. It follows the finger, and springs back when there is
 * nothing on that side. Scrolling up and down still works, and so does tapping.
 */
@Directive({
  selector: '[appSwipe]',
  host: {
    style: 'touch-action: pan-y',
    '(pointerdown)': 'start($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'end($event)',
    '(pointercancel)': 'cancel()',
  },
})
export class Swipe {
  hasNext = input(false, { transform: booleanAttribute });
  hasPrevious = input(false, { transform: booleanAttribute });
  /** 1 for the next one, which comes in from the right, or -1 for the previous one. */
  swiped = output<1 | -1>();

  private element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private from?: { id: number; x: number };
  private moved = 0;
  private forget?: ReturnType<typeof setTimeout>;
  private leaving = false;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.forget);
    });
    // Letting go after a swipe can also count as a click, which would open the link.
    this.element.addEventListener('click', event => {
      if (!this.moved) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true });
  }

  protected start(event: PointerEvent) {
    if (event.pointerType === 'mouse' || !event.isPrimary || this.leaving) return;
    clearTimeout(this.forget);
    this.from = { id: event.pointerId, x: event.clientX };
    this.moved = 0;
  }

  protected move(event: PointerEvent) {
    if (event.pointerId !== this.from?.id) return;
    const distance = event.clientX - this.from.x;
    if (!this.moved && Math.abs(distance) < STARTS) return;
    this.moved = distance || 1;
    this.element.style.transform = `translateX(${this.allowed(distance) ? distance : distance / 4}px)`;
  }

  protected async end(event: PointerEvent) {
    if (event.pointerId !== this.from?.id) return;
    this.from = undefined;
    this.forget = setTimeout(() => this.moved = 0, CLICK);
    if (Math.abs(this.moved) < ENOUGH || !this.allowed(this.moved)) {
      this.cancel();
      return;
    }
    const step = this.moved < 0 ? 1 : -1;
    const away = `translateX(${-step * 110}%)`;
    this.leaving = true;
    const leave = this.animate([{ transform: this.element.style.transform }, { transform: away }], 140);
    this.element.style.transform = away;
    await leave?.finished.catch(() => {});
    this.leaving = false;
    if (this.destroyed) return;
    this.swiped.emit(step);
    this.element.style.transform = '';
    this.animate([{ transform: `translateX(${step * 110}%)` }, { transform: 'none' }], 200);
  }

  protected cancel() {
    this.from = undefined;
    const { transform } = this.element.style;
    if (!transform) return;
    this.element.style.transform = '';
    this.animate([{ transform }, { transform: 'none' }], 150);
  }

  private allowed(distance: number) {
    return distance < 0 ? this.hasNext() : this.hasPrevious();
  }

  private animate(frames: Keyframe[], duration: number): Animation | undefined {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    return this.element.animate(frames, { duration, easing: 'ease-out' });
  }
}
