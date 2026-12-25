import { Component, computed, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Recipe } from '../../models/recipe.models';
import { CookingApi } from '../../services/CookingApi/cookingapi';
import { RecipeListAddress } from '../../services/recipe-list-address';
import { SavedRecipes } from '../../services/saved-recipes';
import { buildImageUrl } from '../../utils/tools';
import { MADE_WITH, ON_THE_MENU, RECIPE_TYPES, toggleChoice } from '../../utils/recipe-categories';
import {
  countChosen, filterRecipes, fromQueryParams, NO_FILTER, RATINGS, RecipeFilter, toQueryParams
} from '../../utils/recipe-filter';
import { EFFORTS } from '../../utils/time-and-effort';
import { toRows } from '../../utils/recipe-rows';
import { DEFAULT_SORT, fromSortParams, RecipeSort, sortRecipes, SORTS, toSortParams } from '../../utils/recipe-sort';
import { Choice, ChoiceChips } from '../choice-chips/choice-chips';
import { RecipeRow } from '../recipe-row/recipe-row';
import { SyncStatus } from '../sync-status/sync-status';

@Component({
  standalone: true,
  selector: 'app-recipe-list',
  imports: [ChoiceChips, RecipeRow, SyncStatus],
  templateUrl: './recipe-list.html',
  styleUrl: './recipe-list.css',
})
export class RecipeListComponent implements OnInit {
  private recipeService = inject(CookingApi);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private address = inject(RecipeListAddress);
  private saved = inject(SavedRecipes);

  /** Null until they have loaded. */
  recipes = signal<Recipe[] | null>(null);
  loadFailed = signal(false);
  filter = signal<RecipeFilter>(NO_FILTER);
  sort = signal<RecipeSort>(DEFAULT_SORT);
  readonly sorts = SORTS;
  /** On a phone, the filter buttons stay folded away until asked for. */
  showFilters = signal(false);

  shown = computed(() => filterRecipes(this.recipes() ?? [], this.filter()));
  rows = computed(() => toRows(sortRecipes(this.shown(), this.sort()), this.filter().types));
  chosenCount = computed(() => countChosen(this.filter()));
  isFiltered = computed(() => this.chosenCount() > 0 || this.filter().name.trim() !== '');
  chosenRating = computed(() => this.filter().rating === null ? [] : [String(this.filter().rating)]);

  typeChoices = computed(() => RECIPE_TYPES.map(value => this.withCount({ value, icon: value }, {
    types: [value, ...this.filter().types.filter(type => value === ON_THE_MENU || type === ON_THE_MENU)],
  })));
  madeWithChoices = computed(() => MADE_WITH.map(value => this.withCount({ value }, { madeWith: [value] })));
  chosenEfforts = computed(() => this.filter().efforts.map(String));
  effortChoices = computed(() => EFFORTS.map(({ value, image, name }) =>
    this.withCount({ value: String(value), image, imageName: name }, { efforts: [value] })));
  ratingChoices = computed(() => RATINGS.map(rating => this.withCount({
    value: String(rating),
    text: rating === 5 ? '5 only' : `${rating} or more`,
    image: buildImageUrl(`/rating/${rating}.webp`),
  }, { rating })));

  private typing?: ReturnType<typeof setTimeout>;

  constructor() {
    if (this.saved.enabled) {
      effect(() => {
        this.recipes.set(this.saved.copy()?.recipes ?? null);
        this.loadFailed.set(this.saved.checked());
      });
    }
    // Otherwise a search typed just before leaving would bring the user back to this page.
    inject(DestroyRef).onDestroy(() => clearTimeout(this.typing));
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.filter.set(fromQueryParams(params));
      this.sort.set(fromSortParams(params));
      this.address.queryParams = this.toAddress();
    });
  }

  ngOnInit(): void {
    if (this.saved.enabled) {
      this.saved.refresh();
      return;
    }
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

  toggleEffort(effort: string) {
    this.apply({ efforts: toggleChoice(EFFORTS.map(({ value }) => String(value)), this.chosenEfforts(), effort).map(Number) });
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

  sortBy(sort: string) {
    this.sort.set(sort as RecipeSort);
    this.apply({});
  }

  /** Clears the filters but keeps the sorting, which doesn't hide anything. */
  clear() {
    this.apply(NO_FILTER);
  }

  /** Changes the filter and puts it in the page address, so it survives going back or refreshing. */
  apply(change: Partial<RecipeFilter>) {
    clearTimeout(this.typing);
    this.filter.update(filter => ({ ...filter, ...change }));
    this.address.queryParams = this.toAddress();
    this.router.navigate([], { relativeTo: this.route, queryParams: this.address.queryParams, replaceUrl: true });
  }

  private toAddress() {
    return { ...toQueryParams(this.filter()), ...toSortParams(this.sort()) };
  }

  /** Counts what the choice would show together with the filters in the other groups. */
  private withCount(choice: Choice, only: Partial<RecipeFilter>): Choice {
    return { ...choice, count: filterRecipes(this.recipes() ?? [], { ...this.filter(), ...only }).length };
  }
}
