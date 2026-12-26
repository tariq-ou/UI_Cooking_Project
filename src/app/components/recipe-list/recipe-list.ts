import { afterRenderEffect, Component, computed, DestroyRef, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { Recipe } from '../../models/recipe.models';
import { CookingApi } from '../../services/CookingApi/cookingapi';
import { RecipeListAddress } from '../../services/recipe-list-address';
import { SavedRecipes } from '../../services/saved-recipes';
import { buildImageUrl } from '../../utils/tools';
import { toGroups } from '../../utils/boards';
import { MADE_WITH, ON_THE_MENU, RECIPE_TYPES, toggleChoice, typeName } from '../../utils/recipe-categories';
import {
  countChosen, filterRecipes, fromQueryParams, NO_FILTER, RATINGS, RecipeFilter, toQueryParams
} from '../../utils/recipe-filter';
import { EFFORTS } from '../../utils/time-and-effort';
import { DEFAULT_SORT, fromSortParams, RecipeSort, sortRecipes, SORTS, toSortParams } from '../../utils/recipe-sort';
import { CategoryIcon } from '../category-icon/category-icon';
import { Choice, ChoiceChips } from '../choice-chips/choice-chips';
import { RecipeNote } from '../recipe-note/recipe-note';
import { SyncStatus } from '../sync-status/sync-status';
import { TypeSigns } from '../type-signs/type-signs';

/** The recipes as notes on a board, with a sign for each type. */
@Component({
  standalone: true,
  selector: 'app-recipe-list',
  imports: [CategoryIcon, ChoiceChips, RecipeNote, SyncStatus, TypeSigns],
  templateUrl: './recipe-list.html',
  styleUrl: './recipe-list.css',
  // Before a refresh. The browser can't find the place again itself, as the recipes arrive too late for it.
  host: { '(window:pagehide)': 'rememberPlace()' },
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
  /** The filter buttons stay folded away until asked for. */
  showFilters = signal(false);

  shown = computed(() => filterRecipes(this.recipes() ?? [], this.filter()));
  groups = computed(() => toGroups(sortRecipes(this.shown(), this.sort()), this.filter().types));
  /** Written out on a phone, where the signs are only drawings. */
  chosenTypes = computed(() => this.filter().types.map(typeName).join(' + '));
  chosenCount = computed(() => countChosen(this.filter()));
  /** Without the signs, which are always in view. */
  chosenInPanel = computed(() => this.chosenCount() - this.filter().types.length);
  isFiltered = computed(() => this.chosenCount() > 0 || this.filter().name.trim() !== '');
  chosenRating = computed(() => this.filter().rating === null ? [] : [String(this.filter().rating)]);

  typeChoices = computed(() => RECIPE_TYPES.map(value => this.withCount({ value, text: typeName(value) }, {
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

  /** On a computer the page stays still and this scrolls. On a phone the whole page does. */
  private board = viewChild.required<ElementRef<HTMLElement>>('board');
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

    // Once this page is being taken away it's too late to see how far down it was.
    this.router.events.pipe(filter(event => event instanceof NavigationStart), takeUntilDestroyed()).subscribe(() => this.rememberPlace());
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const filter = fromQueryParams(params);
      // The address leaves out a space at the end, which someone still typing needs for the next word.
      const typed = this.filter().name;
      this.filter.set({ ...filter, name: typed.trim() === filter.name ? typed : filter.name });
      this.sort.set(fromSortParams(params));
      this.address.queryParams = this.toAddress();
    });

    const left = this.address.left?.address === this.addressText() ? this.address.left : undefined;
    this.address.left = undefined;
    this.showFilters.set(left?.showFilters ?? false);
    let placed = false;
    afterRenderEffect(() => {
      if (placed || !this.recipes()) return;
      placed = true;
      document.documentElement.scrollTop = left?.top ?? 0;
      this.board().nativeElement.scrollTop = left?.boardTop ?? 0;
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
    // On a phone the signs are in reach from anywhere, but the new notes start at the top.
    document.documentElement.scrollTop = 0;
    this.toTopOfBoard();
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
    this.toTopOfBoard();
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.apply({}), 300);
  }

  sortBy(sort: string) {
    this.sort.set(sort as RecipeSort);
    this.apply({});
    this.toTopOfBoard();
  }

  /** Clears the filters but keeps the sorting, which doesn't hide anything. */
  clear() {
    this.apply(NO_FILTER);
    this.toTopOfBoard();
  }

  /** The search and sorting stay in view while the board scrolls, but the filter buttons are at its top. */
  toggleFilters() {
    this.showFilters.update(shown => !shown);
    if (this.showFilters()) this.toTopOfBoard();
  }

  /** Changes the filter and puts it in the page address, so it survives going back or refreshing. */
  apply(change: Partial<RecipeFilter>) {
    clearTimeout(this.typing);
    this.filter.update(filter => ({ ...filter, ...change }));
    this.address.queryParams = this.toAddress();
    this.router.navigate([], { relativeTo: this.route, queryParams: this.address.queryParams, replaceUrl: true });
  }

  protected rememberPlace() {
    this.address.left = {
      address: this.addressText(),
      top: document.documentElement.scrollTop,
      boardTop: this.board().nativeElement.scrollTop,
      showFilters: this.showFilters(),
    };
  }

  private toTopOfBoard() {
    this.board().nativeElement.scrollTop = 0;
  }

  private toAddress() {
    return { ...toQueryParams(this.filter()), ...toSortParams(this.sort()) };
  }

  private addressText() {
    return JSON.stringify(this.address.queryParams);
  }

  /** Counts what the choice would show together with the filters in the other groups. */
  private withCount(choice: Choice, only: Partial<RecipeFilter>): Choice {
    return { ...choice, count: filterRecipes(this.recipes() ?? [], { ...this.filter(), ...only }).length };
  }
}
