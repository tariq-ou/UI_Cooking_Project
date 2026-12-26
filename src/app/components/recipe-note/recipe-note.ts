import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Recipe } from '../../models/recipe.models';
import { ON_THE_MENU, typeName } from '../../utils/recipe-categories';
import { effortOf, formatMinutes } from '../../utils/time-and-effort';
import { recipePhotoUrl } from '../../utils/tools';
import { BallRating } from '../ball-rating/ball-rating';

/** A recipe on a yellow note, pinned to the board. */
@Component({
  selector: 'app-recipe-note',
  imports: [BallRating, RouterLink],
  templateUrl: './recipe-note.html',
  styleUrl: './recipe-note.css',
})
export class RecipeNote {
  recipe = input.required<Recipe>();

  protected onTheMenu = computed(() => !!this.recipe().types?.includes(ON_THE_MENU));
  /** Still to be cooked for the first time. */
  protected isNew = computed(() => this.onTheMenu() && !this.recipe().rating);
  protected effort = computed(() => effortOf(this.recipe()));
  protected details = computed(() => {
    const kinds = this.recipe().types?.filter(type => type !== ON_THE_MENU).map(typeName) ?? [];
    if (!kinds.length) kinds.push(this.onTheMenu() ? ON_THE_MENU : 'Not sorted yet');
    return [...kinds, formatMinutes(this.recipe().totalMinutes)].filter(Boolean).join(' · ');
  });

  protected readonly recipePhotoUrl = recipePhotoUrl;
}
