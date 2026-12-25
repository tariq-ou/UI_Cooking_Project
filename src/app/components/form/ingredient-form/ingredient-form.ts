import {afterNextRender, Component, EventEmitter, inject, Injector, Input, Output} from '@angular/core';
import {CdkDrag, CdkDragHandle, CdkDropList, moveItemInArray} from '@angular/cdk/drag-drop';
import {FormsModule } from '@angular/forms';
import {CommonModule} from '@angular/common';
import {Ingredient, ReadLine} from '../../../models/recipe.models';
import {AmountInput} from './amount-input';
import {isSectionName, needsNoAmount} from '../../../utils/ingredient-list';
import {parseIngredients, SECTION_UNIT} from '../../../utils/ingredient-parser';
import {hasFraction} from '../../../utils/amounts';

/** "For the sauce:" */
const TYPED_HEADING = /^(.*\S)\s*:\s*$/;

@Component({
  standalone: true,
  selector: 'app-ingredient-form',
  imports: [
    FormsModule,CommonModule,AmountInput,CdkDropList,CdkDrag,CdkDragHandle,
  ],
  templateUrl: './ingredient-form.html',
  styleUrl: './ingredient-form.css',
})


export class IngredientForm {
  private injector = inject(Injector);

  @Input() ingredients: Ingredient[] = [];
  @Output() ingredientsChange = new EventEmitter<typeof this.ingredients>();

  /** Wording for ingredients without an amount, grouped by where the recipe page shows them. */
  readonly key = [
    {
      title: 'Stays in the ingredient list, with these words in place of an amount',
      entries: [
        { example: 'butter, to cook with', meaning: 'Only for the pan' },
        { example: 'parsley, to garnish', meaning: 'Added on top at the end' },
      ],
    },
    {
      title: 'Shown separately, below the list',
      entries: [
        { example: 'salt, to taste', meaning: 'Goes on an "As needed" line with any others' },
        { example: 'flour, as needed', meaning: 'Does the same as "to taste"' },
      ],
    },
    {
      title: 'Shown at the end, under a "To serve" heading',
      entries: [{ example: 'rice, to serve', meaning: 'Something to eat it with' }],
    },
    {
      title: 'Makes your own heading',
      entries: [{
        example: 'Dressing:',
        meaning: 'Use any words you like and end with ":", such as "For the sauce:" or "Topping:". ' +
          'Everything below goes under it, until the next heading. You can also press Add Heading.',
      }],
    },
  ];

  readonly unitChoices = [
    { title: 'No amount needed', units: ['to taste', 'as needed', 'to serve', 'to garnish', 'to cook with', 'as you wish'] },
    {
      title: 'With an amount',
      units: ['count', 'grams', 'kg', 'ml', 'litre', 'litres', 'tsp', 'tbsp', 'cup', 'cups', 'pinch', 'handful', 'large bunch', 'can', 'block'],
    },
  ];

  /** Text in the paste box that isn't in the list yet. */
  pasted = '';

  /** Rows whose text may have been misread, until someone edits or ticks them. */
  private unclear = new Set<Ingredient>();

  /** Rows without an amount, because their unit is enough. They are saved with 0, but the box stays empty. */
  protected leftEmpty = new Set<Ingredient>();

  /** Moves the pasted lines into the list. Returns whether there were any. */
  addPasted(): boolean {
    const parsed = parseIngredients(this.pasted);
    this.pasted = '';
    if (parsed.length === 0) return false;

    for (const { ingredient, unclear } of parsed) {
      this.ingredients.push(ingredient);
      if (unclear) this.unclear.add(ingredient);
    }
    this.ingredientsChange.emit(this.ingredients);
    return true;
  }

  /** Adds lines read from a photo. */
  addRead(lines: ReadLine[], checkFractions = true) {
    for (const line of lines) {
      const text = line.heading ? line.text.replace(/:?$/, ':') : line.text;
      const parsed = parseIngredients(text);
      // Nothing could be read, such as "?". Leaving it out would hide that an ingredient is missing.
      if (parsed.length === 0) parsed.push({ ingredient: { name: line.text, amount: 1, unit: 'as needed' }, unclear: true });
      for (const { ingredient, unclear } of parsed) {
        this.ingredients.push(ingredient);
        if (unclear || line.unclear || (checkFractions && hasFraction(line.text))) this.unclear.add(ingredient);
      }
    }
    this.ingredientsChange.emit(this.ingredients);
  }

  isUnclear(ingredient: Ingredient): boolean {
    return this.unclear.has(ingredient);
  }

  markChecked(ingredient: Ingredient) {
    this.unclear.delete(ingredient);
  }

  /** Turns every typed "For the sauce:" into a heading, unless it has an amount or unit that would be lost. */
  makeHeadings() {
    let changed = false;
    for (const ingredient of this.ingredients) {
      const heading = TYPED_HEADING.exec(ingredient.name);
      if (!heading || ingredient.amount !== 0) continue;
      // A heading only loses its ":", as the recipe page doesn't need it.
      if (ingredient.unit.trim() && !isSectionName(ingredient)) continue;

      ingredient.name = heading[1].trim();
      ingredient.unit = SECTION_UNIT;
      changed = true;
    }
    if (changed) this.ingredientsChange.emit(this.ingredients);
  }

  leaveBox(event: FocusEvent, ingredient: Ingredient) {
    const wasHeading = isSectionName(ingredient);
    const row = event.currentTarget as HTMLElement;
    // Deleting the 0 leaves an amount that can't be read, but there is nothing in it to lose.
    if (hasEmptyAmount(row) && TYPED_HEADING.test(ingredient.name) && !ingredient.unit.trim()) ingredient.amount = 0;
    this.allowEmptyAmount(row, ingredient);
    this.makeHeadings();
    if (wasHeading || !isSectionName(ingredient)) return;

    // A heading has no amount or unit box. If one was next, stay in this row instead of losing the place.
    const next = event.relatedTarget;
    if (next instanceof HTMLInputElement && row.contains(next)) {
      afterNextRender(() => row.querySelector('input')?.focus(), { injector: this.injector });
    }
  }

  move(from: number, to: number) {
    if (from === to) return;
    moveItemInArray(this.ingredients, from, to);
    this.ingredientsChange.emit(this.ingredients);
  }

  moveWithKey(event: Event, ingredient: Ingredient, by: 1 | -1) {
    // Or the page would scroll as well.
    event.preventDefault();
    // Looked up now, as the page may not have caught up with the last press yet.
    const from = this.ingredients.indexOf(ingredient);
    const to = from + by;
    if (to < 0 || to >= this.ingredients.length) return;

    const handle = event.currentTarget as HTMLElement;
    this.move(from, to);
    // Moving a row in the page takes the focus off it, which would stop a second press.
    afterNextRender(() => handle.focus(), { injector: this.injector });
  }

  addIngredient() {
    this.ingredients.push({ name: '', amount: 0  , unit: '' });
    this.ingredientsChange.emit(this.ingredients);
  }

  addHeading() {
    this.ingredients.push({ name: '', amount: 0, unit: SECTION_UNIT });
    this.ingredientsChange.emit(this.ingredients);
  }

  changeAmount(ingredient: Ingredient, amount: number) {
    this.leftEmpty.delete(ingredient);
    ingredient.amount = amount;
  }

  changeUnit(ingredient: Ingredient, unit: string) {
    ingredient.unit = unit;
    // "tsp" does need an amount, so ask for it instead of saving 0.
    if (!needsNoAmount(unit) && this.leftEmpty.delete(ingredient)) ingredient.amount = NaN;
  }

  /** Puts the picked unit in the box, keeping a note such as "(60ml)". */
  pickUnit(ingredient: Ingredient, choice: HTMLSelectElement) {
    const notes = ingredient.unit.match(/\([^()]*\)/g) ?? [];
    this.changeUnit(ingredient, [choice.value, ...notes].join(' '));
    this.allowEmptyAmount(choice.closest<HTMLElement>('.ingredient-row')!, ingredient);
    // Back to blank, so that the same unit can be picked again after typing another.
    choice.selectedIndex = 0;
  }

  private allowEmptyAmount(row: HTMLElement, ingredient: Ingredient) {
    if (!hasEmptyAmount(row) || !needsNoAmount(ingredient.unit)) return;
    ingredient.amount = 0;
    this.leftEmpty.add(ingredient);
  }

  hasInvalidAmount(ingredient: Ingredient): boolean {
    return Number.isNaN(ingredient.amount);
  }

  removeIngredient(index: number) {
    this.ingredients.splice(index, 1);
    this.ingredientsChange.emit(this.ingredients);
  }

  protected readonly isSectionName = isSectionName;
}

function hasEmptyAmount(row: HTMLElement): boolean {
  return row.querySelector<HTMLInputElement>('input[appAmount]')?.value.trim() === '';
}
