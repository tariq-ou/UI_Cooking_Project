import { Component, computed, input } from '@angular/core';

import { effortOf } from '../../utils/time-and-effort';

/** A recipe's slime in a round badge on the corner of its picture, like the drawings beside the headings. */
@Component({
  selector: 'app-effort-badge',
  template: `
    @if (effort(); as effort) {
      <span><img [src]="effort.image" [alt]="effort.name" /></span>
    }
  `,
  styles: `
    :host { position: absolute; top: -10px; right: -7px; width: 58px; pointer-events: none; }
    span {
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      border-radius: 50%;
      background: var(--panel);
      box-shadow: 0 0 0 1.5px var(--line), 0 0 0 4px var(--panel), 0 0 0 5px var(--line), 0 5px 12px 3px rgba(46, 36, 23, 0.3);
    }
    img { width: 78%; }
  `,
})
export class EffortBadge {
  /** From 1 to 3, or nothing when it wasn't filled in. */
  value = input<number | null>();

  protected effort = computed(() => effortOf({ effort: this.value() }));
}
