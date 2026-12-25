import { afterRenderEffect, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Recipe } from '../../models/recipe.models';
import { RecipeListAddress } from '../../services/recipe-list-address';
import { formatMinutes } from '../../utils/time-and-effort';
import { recipePhotoUrl } from '../../utils/tools';
import { BallRating } from '../ball-rating/ball-rating';
import { CategoryIcon } from '../category-icon/category-icon';
import { EffortSticker } from '../effort-sticker/effort-sticker';

/** A titled row of recipe cards that scrolls sideways. */
@Component({
  standalone: true,
  selector: 'app-recipe-row',
  imports: [RouterLink, BallRating, CategoryIcon, EffortSticker],
  templateUrl: './recipe-row.html',
  styleUrl: './recipe-row.css',
  host: { '(window:resize)': 'updateArrows()' },
})
export class RecipeRow {
  private address = inject(RecipeListAddress);

  heading = input.required<string>();
  /** The recipe type, to show its drawing. */
  type = input<string>();
  recipes = input.required<Recipe[]>();

  protected strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  protected canGoBack = signal(false);
  protected canGoOn = signal(false);
  /** Compared as text, because filtering makes a new list even when a row's recipes stay the same. */
  private ids = computed(() => this.recipes().map(recipe => recipe.id).join());
  private shownIds?: string;

  constructor() {
    afterRenderEffect(() => {
      const ids = this.ids();
      const strip = this.strip().nativeElement;
      const saved = this.address.rowPositions[this.heading()];
      if (this.shownIds === undefined && saved?.ids === ids) {
        // Coming back from a recipe: carry on from where the row was.
        strip.scrollTo({ left: saved.left, behavior: 'instant' });
      } else {
        strip.scrollLeft = 0;
      }
      this.shownIds = ids;
      this.updateArrows();
    });
  }

  protected scrolled() {
    this.address.rowPositions[this.heading()] = { ids: this.ids(), left: this.strip().nativeElement.scrollLeft };
    this.updateArrows();
  }

  protected updateArrows() {
    const { scrollLeft, scrollWidth, clientWidth } = this.strip().nativeElement;
    // Browsers can stop a pixel or two short of either end.
    this.canGoBack.set(scrollLeft > 2);
    this.canGoOn.set(scrollLeft < scrollWidth - clientWidth - 2);
  }

  /** Moves most of a screen, so the last card seen stays in view. */
  protected move(direction: -1 | 1) {
    const strip = this.strip().nativeElement;
    strip.scrollBy({ left: direction * strip.clientWidth * 0.85 });
  }

  /** Browsers leave a half-hidden card where it is when the Tab key reaches it. */
  protected showWhole(card: HTMLElement) {
    // Not for a mouse press, as the card would move from under the pointer.
    if (card.matches(':focus-visible')) {
      card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  protected categories(recipe: Recipe): string {
    return [...recipe.types ?? [], ...recipe.madeWith ?? []].join(' · ');
  }

  protected readonly recipePhotoUrl = recipePhotoUrl;
  protected readonly formatMinutes = formatMinutes;
}
