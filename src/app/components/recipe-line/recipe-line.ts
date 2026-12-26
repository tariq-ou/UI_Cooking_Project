import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Recipe } from '../../models/recipe.models';
import { effortOf, formatMinutes } from '../../utils/time-and-effort';
import { recipePhotoUrl } from '../../utils/tools';
import { BallRating } from '../ball-rating/ball-rating';

/**
 * One recipe in a list on a page of the book. All of it leads to the recipe, unless it is pickable: then only its name does,
 * and the rest picks it.
 */
@Component({
  selector: 'app-recipe-line',
  imports: [RouterLink, BallRating],
  templateUrl: './recipe-line.html',
  styleUrl: './recipe-line.css',
})
export class RecipeLine {
  recipe = input.required<Recipe>();
  /** The type of the chapter it is in, which doesn't need repeating. */
  chapter = input<string | null>(null);

  pickable = input(false);
  /** Whether it is the one that was picked. */
  current = input(false);
  picked = output<void>();

  protected effort = computed(() => effortOf(this.recipe()));
  protected details = computed(() => {
    const { types = [], madeWith = [], totalMinutes } = this.recipe();
    return [...types.filter(type => type !== this.chapter()), ...madeWith, formatMinutes(totalMinutes)].filter(Boolean).join(' · ');
  });

  protected readonly recipePhotoUrl = recipePhotoUrl;
}
