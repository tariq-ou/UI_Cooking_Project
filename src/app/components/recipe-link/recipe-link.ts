import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { finalize, Subscription } from 'rxjs';

import { ReadRecipe } from '../../models/recipe.models';
import { CookingApi } from '../../services/CookingApi/cookingapi';
import { readErrorMessage } from '../../utils/read-error';
import { isSamePage, toWebsite, websiteName } from '../../utils/website';

export interface PageRead {
  recipe: ReadRecipe;
  /** Null when only text was pasted. */
  url: string | null;
}

/** Reads a recipe from a web page. Someone still has to check and save it. */
@Component({
  selector: 'app-recipe-link',
  templateUrl: './recipe-link.html',
  styleUrl: './recipe-link.css',
})
export class RecipeLink {
  private api = inject(CookingApi);

  disabled = input(false);
  pageRead = output<PageRead>();

  protected link = signal('');
  protected text = signal('');
  readonly reading = signal(false);
  protected error = signal<string | null>(null);
  /** Where the form was filled in from. Empty for pasted text without a link. */
  protected filledFrom = signal<string | null>(null);
  /** The name of a saved recipe from the same page. */
  protected alreadyAdded = signal<string | null>(null);
  private requests = new Subscription();
  private lastTry: { url: string | null; text: string } | null = null;

  protected readonly websiteName = websiteName;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
  }

  protected read(event?: Event) {
    // Enter would otherwise save the recipe.
    event?.preventDefault();
    const url = toWebsite(this.link());
    if (this.isForAnotherPage(url)) this.text.set('');
    const text = this.text().trim();
    if (this.disabled() || this.reading() || (!url && !text)) return;

    this.error.set(null);
    this.filledFrom.set(null);
    this.alreadyAdded.set(null);
    this.reading.set(true);
    this.requests = new Subscription();
    this.lastTry = { url, text };
    if (url) this.lookFor(url);
    this.requests.add(this.api.readRecipePage(url, text).pipe(finalize(() => this.reading.set(false))).subscribe({
      next: recipe => {
        this.link.set('');
        this.text.set('');
        this.filledFrom.set(url ?? '');
        this.pageRead.emit({ recipe, url });
      },
      error: (error: HttpErrorResponse) => {
        console.error('Error reading the page:', error);
        this.error.set(readErrorMessage(error, 'page'));
      },
    }));
  }

  protected cancel() {
    this.requests.unsubscribe();
  }

  /** Text left from a page that could not be read would otherwise be used instead of the new link. */
  private isForAnotherPage(url: string | null): boolean {
    const last = this.lastTry;
    return !!url && !!last?.url && !!last.text && last.text === this.text().trim() && !isSamePage(url, last.url);
  }

  private lookFor(url: string) {
    this.requests.add(this.api.getAllRecipes().subscribe({
      next: recipes => this.alreadyAdded.set(recipes.find(recipe => isSamePage(recipe.sourceUrl, url))?.name ?? null),
      // Only a helpful extra, so the page is still read without it.
      error: error => console.error('Error looking for the same page:', error),
    }));
  }
}
