import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { finalize, Subscription } from 'rxjs';

import { ReadRecipe } from '../../models/recipe.models';
import { CookingApi } from '../../services/CookingApi/cookingapi';

/** Just under what the recipe server accepts. */
const LARGEST_TOTAL = 95_000_000;

/** Reads a written recipe from photos. Someone still has to check and save it. */
@Component({
  selector: 'app-recipe-photo',
  templateUrl: './recipe-photo.html',
  styleUrl: './recipe-photo.css',
})
export class RecipePhoto {
  private api = inject(CookingApi);

  disabled = input(false);
  recipeRead = output<ReadRecipe>();

  protected readonly mostPhotos = 4;
  readonly reading = signal(false);
  protected error = signal<string | null>(null);
  private request?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
  }

  protected choose(input: HTMLInputElement) {
    const photos = [...input.files ?? []];
    // Or choosing the same photo again would do nothing.
    input.value = '';
    if (photos.length === 0) return;
    if (photos.length > this.mostPhotos) {
      this.error.set(`Choose up to ${this.mostPhotos} photos.`);
      return;
    }

    if (photos.reduce((total, photo) => total + photo.size, 0) > LARGEST_TOTAL) {
      this.error.set('These photos are too large to send together. Try fewer at a time.');
      return;
    }

    this.error.set(null);
    this.reading.set(true);
    this.request = this.api.readRecipePhotos(photos).pipe(finalize(() => this.reading.set(false))).subscribe({
      next: recipe => this.recipeRead.emit(recipe),
      error: (error: HttpErrorResponse) => {
        console.error('Error reading the photo:', error);
        this.error.set(explain(error));
      },
    });
  }

  protected cancel() {
    this.request?.unsubscribe();
  }
}

function explain(error: HttpErrorResponse): string {
  if (error.status === 422 && error.error?.detail) return error.error.detail;
  if ([0, 502, 503, 504].includes(error.status)) return 'The recipe server did not answer, so the photo was not read. Please try again.';
  return 'Something went wrong while reading the photo. Please try again.';
}
