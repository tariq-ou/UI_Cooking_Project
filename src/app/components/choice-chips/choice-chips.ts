import { Component, input, output } from '@angular/core';

import { CategoryIcon } from '../category-icon/category-icon';

export interface Choice {
  value: string;
  /** Shown instead of the value. */
  text?: string;
  image?: string;
  /** Says what the image shows, for a button without words. */
  imageName?: string;
  /** A recipe type, to show its drawing. */
  icon?: string;
  /** How many recipes choosing this would show. */
  count?: number;
}

/** A labelled row of buttons that can each be on or off. */
@Component({
  standalone: true,
  selector: 'app-choice-chips',
  imports: [CategoryIcon],
  templateUrl: './choice-chips.html',
  styleUrl: './choice-chips.css',
})
export class ChoiceChips {
  label = input.required<string>();
  choices = input.required<Choice[]>();
  chosen = input.required<string[]>();
  /** The value of the button that was pressed. */
  toggled = output<string>();
}
