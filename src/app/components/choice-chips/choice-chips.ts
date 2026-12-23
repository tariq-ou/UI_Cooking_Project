import { Component, input, output } from '@angular/core';

export interface Choice {
  value: string;
  /** Shown instead of the value. */
  text?: string;
  image?: string;
  /** How many recipes choosing this would show. */
  count?: number;
}

/** A labelled row of buttons that can each be on or off. */
@Component({
  standalone: true,
  selector: 'app-choice-chips',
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
