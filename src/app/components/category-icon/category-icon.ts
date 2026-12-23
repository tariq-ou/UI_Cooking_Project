import { Component, input } from '@angular/core';

/** A small drawing for a recipe type. Shows nothing for a type it doesn't know. */
@Component({
  standalone: true,
  selector: 'app-category-icon',
  templateUrl: './category-icon.html',
  styles: `
    :host { display: inline-flex; }
    svg { width: 100%; height: 100%; }
  `,
})
export class CategoryIcon {
  type = input.required<string>();
}
