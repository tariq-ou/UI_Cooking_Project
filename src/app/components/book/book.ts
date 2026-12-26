import { afterRenderEffect, Component, ElementRef, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecipeListAddress } from '../../services/recipe-list-address';
import { chapterHeading } from '../../utils/chapters';
import { RECIPE_TYPES } from '../../utils/recipe-categories';
import { CategoryIcon } from '../category-icon/category-icon';

/**
 * An open book with a tab for each chapter. What goes inside is placed with the classes .left-page and .right-page,
 * which are in styles.css. On a narrow screen the pages follow each other.
 */
@Component({
  selector: 'app-book',
  imports: [RouterLink, CategoryIcon],
  templateUrl: './book.html',
  styleUrl: './book.css',
})
export class Book {
  protected address = inject(RecipeListAddress);

  /** The type whose chapter is open, null for the contents, or nothing when it's neither. */
  open = input<string | null>();
  types = input(RECIPE_TYPES);
  /** What a screen reader hears about the open tab: that it is this page, or that this page is somewhere in it. */
  current = input<'page' | 'true'>('page');

  private tabs = viewChild.required<ElementRef<HTMLElement>>('tabs');

  constructor() {
    // On a phone the tabs scroll sideways, so bring the open one into view.
    afterRenderEffect(() => {
      this.open();
      this.types();
      const tabs = this.tabs().nativeElement;
      const current = tabs.querySelector<HTMLElement>('[aria-current]');
      if (current) tabs.scrollLeft = current.offsetLeft - (tabs.clientWidth - current.offsetWidth) / 2;
    });
  }

  protected readonly chapterHeading = chapterHeading;
}
