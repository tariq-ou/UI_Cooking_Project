import { Component, computed, input } from '@angular/core';

import { Recipe } from '../../models/recipe.models';
import { effortOf, formatMinutes } from '../../utils/time-and-effort';

/** Shows a recipe's slime and total time. Shows nothing when neither was filled in. */
@Component({
  selector: 'app-time-and-effort',
  template: `
    @if (effort(); as effort) {
      <img [src]="effort.image" [alt]="effort.name" />
    }
    @if (time()) {
      <span>{{ time() }}</span>
    }
  `,
  styles: `
    :host { display: flex; align-items: center; gap: 0.5rem; }
    :host:not(:has(*)) { display: none; }
    img { width: 36px; height: 36px; }
  `,
})
export class TimeAndEffort {
  recipe = input.required<Pick<Recipe, 'effort' | 'totalMinutes'>>();

  protected effort = computed(() => effortOf(this.recipe()));
  protected time = computed(() => formatMinutes(this.recipe().totalMinutes));
}
