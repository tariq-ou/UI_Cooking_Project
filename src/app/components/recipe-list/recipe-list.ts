import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Recipe } from '../../models/recipe.models';
import { CookingApi } from '../../services/CookingApi/cookingapi';
import { RecipeListAddress } from '../../services/recipe-list-address';
import { buildImageUrl } from '../../utils/tools';
import { MADE_WITH, RECIPE_TYPES, toggleChoice } from '../../utils/recipe-categories';
import {
  countChosen, filterRecipes, fromQueryParams, NO_FILTER, RATINGS, RecipeFilter, toQueryParams
} from '../../utils/recipe-filter';
import { BallRating } from '../ball-rating/ball-rating';
import { Choice, ChoiceChips } from '../choice-chips/choice-chips';

@Component({
  standalone: true,
  selector: 'app-recipe-list',
  imports: [RouterLink, BallRating, ChoiceChips],
  templateUrl: './recipe-list.html',
  styleUrl: './recipe-list.css',
})
export class RecipeListComponent implements OnInit {
  private recipeService = inject(CookingApi);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private address = inject(RecipeListAddress);

  /** Null until they have loaded. */
  recipes = signal<Recipe[] | null>(null);
  loadFailed = signal(false);
  filter = signal<RecipeFilter>(NO_FILTER);
  /** On a phone, the filter buttons stay folded away until asked for. */
  showFilters = signal(false);

  shown = computed(() => filterRecipes(this.recipes() ?? [], this.filter()));
  chosenCount = computed(() => countChosen(this.filter()));
  isFiltered = computed(() => this.chosenCount() > 0 || this.filter().name.trim() !== '');
  chosenRating = computed(() => this.filter().rating === null ? [] : [String(this.filter().rating)]);

  typeChoices = computed(() => RECIPE_TYPES.map(value => this.withCount({ value }, { types: [value] })));
  madeWithChoices = computed(() => MADE_WITH.map(value => this.withCount({ value }, { madeWith: [value] })));
  ratingChoices = computed(() => RATINGS.map(rating => this.withCount({
    value: String(rating),
    text: rating === 5 ? '5 only' : `${rating} or more`,
    image: buildImageUrl(`/rating/${rating}.webp`),
  }, { rating })));

  private typing?: ReturnType<typeof setTimeout>;

  constructor() {
    // Otherwise a search typed just before leaving would bring the user back to this page.
    inject(DestroyRef).onDestroy(() => clearTimeout(this.typing));
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.filter.set(fromQueryParams(params));
      this.address.queryParams = toQueryParams(this.filter());
    });
  }

  ngOnInit(): void {
    this.recipeService.getAllRecipes().subscribe({
      next: recipes => this.recipes.set(recipes),
      error: err => {
        console.error('Error loading recipes:', err);
        this.loadFailed.set(true);
      }
    });
  }

  toggleType(type: string) {
    this.apply({ types: toggleChoice(RECIPE_TYPES, this.filter().types, type) });
  }

  toggleMadeWith(food: string) {
    this.apply({ madeWith: toggleChoice(MADE_WITH, this.filter().madeWith, food) });
  }

  toggleRating(rating: string) {
    this.apply({ rating: this.filter().rating === Number(rating) ? null : Number(rating) });
  }

  /** Filters while typing. The address waits for a pause, as browsers limit how often it can change. */
  searchFor(name: string) {
    this.filter.update(filter => ({ ...filter, name }));
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.apply({}), 300);
  }

  clear() {
    this.apply(NO_FILTER);
  }

  /** Changes the filter and puts it in the page address, so it survives going back or refreshing. */
  apply(change: Partial<RecipeFilter>) {
    clearTimeout(this.typing);
    this.filter.update(filter => ({ ...filter, ...change }));
    this.address.queryParams = toQueryParams(this.filter());
    this.router.navigate([], { relativeTo: this.route, queryParams: this.address.queryParams, replaceUrl: true });
  }

  categories(recipe: Recipe): string {
    return [...recipe.types ?? [], ...recipe.madeWith ?? []].join(' · ');
  }

  /** Counts what the choice would show together with the filters in the other groups. */
  private withCount(choice: Choice, only: Partial<RecipeFilter>): Choice {
    return { ...choice, count: filterRecipes(this.recipes() ?? [], { ...this.filter(), ...only }).length };
  }

  protected readonly buildImageUrl = buildImageUrl;
}
