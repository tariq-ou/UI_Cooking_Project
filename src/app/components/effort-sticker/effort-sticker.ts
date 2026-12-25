import { Component, computed, input } from '@angular/core';

import { effortOf } from '../../utils/time-and-effort';

/** A recipe's slime, stuck on the corner of its picture. The picture's parent sets where the corner is. */
@Component({
  selector: 'app-effort-sticker',
  template: `
    @if (effort(); as effort) {
      <img [src]="effort.image" [alt]="effort.name" />
    }
  `,
  styles: `
    :host { position: absolute; top: -5px; right: -5px; width: 64px; pointer-events: none; }
    img { display: block; width: 100%; transform: rotate(8deg); }
  `,
})
export class EffortSticker {
  /** From 1 to 3, or nothing when it wasn't filled in. */
  value = input<number | null>();

  protected effort = computed(() => effortOf({ effort: this.value() }));
}
