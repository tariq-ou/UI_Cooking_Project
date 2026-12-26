import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';

import { CategoryIcon } from '../category-icon/category-icon';
import { Choice } from '../choice-chips/choice-chips';

/** The recipe types as signs hanging from the beam. On a phone they are tabs down the right side, with only the drawing. */
@Component({
  selector: 'app-type-signs',
  imports: [CategoryIcon],
  templateUrl: './type-signs.html',
  styleUrl: './type-signs.css',
})
export class TypeSigns {
  choices = input.required<Choice[]>();
  chosen = input.required<string[]>();
  toggled = output<string>();

  private signs = viewChild.required<ElementRef<HTMLElement>>('signs');

  constructor() {
    // On a phone not all signs fit, so start where a chosen one can be seen.
    afterNextRender(() => {
      const signs = this.signs().nativeElement;
      const sign = signs.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (sign) signs.scrollTop = sign.offsetTop - (signs.clientHeight - sign.offsetHeight) / 2;
    });
  }
}
