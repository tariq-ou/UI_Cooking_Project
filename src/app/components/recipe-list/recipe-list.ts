import { NgTemplateOutlet } from '@angular/common';
import { afterRenderEffect, Component, computed, DestroyRef, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationStart, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { Recipe } from '../../models/recipe.models';
import { CookingApi } from '../../services/CookingApi/cookingapi';
import { RecipeListAddress } from '../../services/recipe-list-address';
import { SavedRecipes } from '../../services/saved-recipes';
import { Swipe } from '../../directives/swipe';
import { buildImageUrl, recipePhotoUrl } from '../../utils/tools';
import { chapterHeading, chapterTypes, LEFT_PAGE, toLines, toSpreads } from '../../utils/chapters';
import { MADE_WITH, ON_THE_MENU, toggleChoice } from '../../utils/recipe-categories';
import {
  countChosen, filterRecipes, fromQueryParams, NO_FILTER, RATINGS, RecipeFilter, toQueryParams
} from '../../utils/recipe-filter';
import { EFFORTS } from '../../utils/time-and-effort';
import { DEFAULT_SORT, fromSortParams, RecipeSort, sortRecipes, SORTS, toSortParams } from '../../utils/recipe-sort';
import { BallRating } from '../ball-rating/ball-rating';
import { Book } from '../book/book';
import { CategoryIcon } from '../category-icon/category-icon';
import { Choice, ChoiceChips } from '../choice-chips/choice-chips';
import { EffortBadge } from '../effort-badge/effort-badge';
import { RecipeLine } from '../recipe-line/recipe-line';
import { SyncStatus } from '../sync-status/sync-status';

/** The recipes as a book: its contents, a chapter for each type, or what was found with a search or filter. */
@Component({
  standalone: true,
  selector: 'app-recipe-list',
  imports: [BallRating, Book, CategoryIcon, ChoiceChips, EffortBadge, NgTemplateOutlet, RecipeLine, RouterLink, Swipe, SyncStatus],
  templateUrl: './recipe-list.html',
  styleUrl: './recipe-list.css',
})
export class RecipeListComponent implements OnInit {
  private recipeService = inject(CookingApi);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  protected address = inject(RecipeListAddress);
  private saved = inject(SavedRecipes);

  /** Null until they have loaded. */
  recipes = signal<Recipe[] | null>(null);
  loadFailed = signal(false);
  filter = signal<RecipeFilter>(NO_FILTER);
  sort = signal<RecipeSort>(DEFAULT_SORT);
  readonly sorts = SORTS;
  /** The pages the book is open at, from 0. A phone shows them all below each other. */
  page = signal(0);
  /** The filter buttons stay folded away until asked for. */
  showFilters = signal(false);

  isSearching = computed(() => this.filter().name.trim() !== '');
  /** The type whose chapter is open. A search looks in the whole book. */
  chapter = computed(() => this.isSearching() ? null : this.filter().types[0] ?? null);
  private activeFilter = computed(() => ({ ...this.filter(), types: this.chapter() ? [this.chapter()!] : [] }));
  /** Every recipe in the open chapter, or in the book, before filtering. */
  total = computed(() => filterRecipes(this.recipes() ?? [], { ...NO_FILTER, types: this.activeFilter().types }).length);
  shown = computed(() => sortRecipes(filterRecipes(this.recipes() ?? [], this.activeFilter()), this.sort()));
  chosenCount = computed(() => countChosen(this.filter()));
  isFiltered = computed(() => this.chosenCount() > 0 || this.isSearching());
  isContents = computed(() => !this.chapter() && !this.isFiltered());

  types = computed(() => {
    const types = chapterTypes(this.recipes() ?? []);
    const open = this.chapter();
    // An address can open the chapter for recipes without a type when there are none, or before they have loaded.
    return !open || types.includes(open) ? types : [...types, open];
  });
  contents = computed(() => this.types().map(type => ({ type, count: this.inChapter(type).length })));
  menu = computed(() => sortRecipes(this.inChapter(ON_THE_MENU), this.sort()));
  /** Whether the left page has a large photo. What is on the menu usually has no photo yet, so it only has the list. */
  private hasPhoto = computed(() => !!this.chapter() && this.chapter() !== ON_THE_MENU && this.shown().length > 0);
  spreads = computed(() => toSpreads(toLines(this.shown(), this.chapter()), this.hasPhoto() ? 0 : LEFT_PAGE));
  /** Filtering can leave fewer pages than the address asks for. */
  openPage = computed(() => Math.min(this.page(), this.spreads().length - 1));
  /** The recipe someone wants to see large, by its id. */
  private pickedId = signal<number | undefined>(undefined);
  /** The recipe in the large photo: the one that was picked, or else the first on the page. */
  first = computed(() => !this.hasPhoto() ? undefined
    : this.shown().find(recipe => recipe.id === this.pickedId()) ?? this.spreads()[this.openPage()].right[0].recipe);

  chosenRating = computed(() => this.filter().rating === null ? [] : [String(this.filter().rating)]);

  madeWithChoices = computed(() => MADE_WITH.map(value => this.withCount({ value }, { madeWith: [value] })));
  chosenEfforts = computed(() => this.filter().efforts.map(String));
  effortChoices = computed(() => EFFORTS.map(({ value, image, name }) =>
    this.withCount({ value: String(value), image, imageName: name }, { efforts: [value] })));
  ratingChoices = computed(() => RATINGS.map(rating => this.withCount({
    value: String(rating),
    text: rating === 5 ? '5 only' : `${rating} or more`,
    image: buildImageUrl(`/rating/${rating}.webp`),
  }, { rating })));

  /** What is on the menu, in the contents. On a computer it scrolls inside its page. */
  private menuList = viewChild<ElementRef<HTMLElement>>('menuList');
  private big = viewChild<ElementRef<HTMLElement>>('big');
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
    this.router.events.pipe(filter(event => event instanceof NavigationStart), takeUntilDestroyed()).subscribe(() => {
      this.address.left = {
        address: this.addressText(), top: document.documentElement.scrollTop, menuTop: this.menuList()?.nativeElement.scrollTop ?? 0,
        showFilters: this.showFilters(), picked: this.pickedId()
      };
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const filter = fromQueryParams(params);
      // Another chapter starts at its top, which matters on a phone.
      if (filter.types[0] !== this.filter().types[0]) {
        document.documentElement.scrollTop = 0;
        this.pickedId.set(undefined);
      }
      // The address leaves out a space at the end, which someone still typing needs for the next word.
      const typed = this.filter().name;
      const name = typed.trim() === filter.name ? typed : filter.name;
      // Only one chapter can be open. An older address can have several types.
      this.filter.set({ ...filter, name, types: filter.types.slice(0, 1) });
      this.page.set(Math.max(Math.floor(Number(params.get('page'))) - 1, 0) || 0);
      this.sort.set(fromSortParams(params));
      this.address.queryParams = this.toAddress();
    });

    const left = this.address.left?.address === this.addressText() ? this.address.left : undefined;
    this.address.left = undefined;
    this.showFilters.set(left?.showFilters ?? false);
    this.pickedId.set(left?.picked);
    let placed = false;
    afterRenderEffect(() => {
      if (placed || !this.recipes()) return;
      placed = true;
      document.documentElement.scrollTop = left?.top ?? 0;
      const menu = this.menuList()?.nativeElement;
      if (menu) menu.scrollTop = left?.menuTop ?? 0;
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
    this.page.set(0);
    clearTimeout(this.typing);
    this.typing = setTimeout(() => this.apply({}), 300);
  }

  sortBy(sort: string) {
    this.sort.set(sort as RecipeSort);
    this.apply({});
  }

  /** Clears the search and filters, but keeps the chapter open and the sorting. */
  clear() {
    this.apply({ ...NO_FILTER, types: this.filter().types });
  }

  turn(pages: -1 | 1) {
    this.apply({}, this.openPage() + pages);
  }

  /** Shows the recipe in the large photo, and brings that into view if it isn't, as on a phone. */
  pick(recipe: Recipe) {
    this.pickedId.set(recipe.id);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.big()?.nativeElement.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }

  /** The recipe after the one in the large photo, or before it, in the order of the list. */
  beside(step: 1 | -1): Recipe | undefined {
    const recipes = this.shown();
    return recipes[recipes.indexOf(this.first()!) + step];
  }

  /** Shows the next or previous recipe in the large photo. */
  flick(step: 1 | -1) {
    const recipe = this.beside(step);
    if (!recipe) return;
    const page = this.spreads().findIndex(({ right }) => right.some(line => line.recipe === recipe));
    // One page at a time is only shown on a wide screen.
    if (page !== this.openPage() && matchMedia('(min-width: 1100px)').matches) this.apply({}, page);
    this.pickedId.set(recipe.id);
  }

  /** So that a swipe doesn't have to wait for the photo it brings in. */
  preload() {
    for (const recipe of [this.beside(1), this.beside(-1)]) {
      if (recipe) new Image().src = recipePhotoUrl(recipe);
    }
  }

  /** Changes the filter and puts it in the page address, so it survives going back or refreshing. */
  apply(change: Partial<RecipeFilter>, page = 0) {
    clearTimeout(this.typing);
    this.page.set(page);
    this.pickedId.set(undefined);
    this.filter.update(filter => ({ ...filter, ...change }));
    this.address.queryParams = this.toAddress();
    this.router.navigate([], { relativeTo: this.route, queryParams: this.address.queryParams, replaceUrl: true });
  }

  private toAddress() {
    return { ...toQueryParams(this.filter()), ...toSortParams(this.sort()), ...(this.page() && { page: this.page() + 1 }) };
  }

  private addressText() {
    return JSON.stringify(this.address.queryParams);
  }

  private inChapter(type: string) {
    return filterRecipes(this.recipes() ?? [], { ...NO_FILTER, types: [type] });
  }

  /** Counts what the choice would show together with the filters in the other groups. */
  private withCount(choice: Choice, only: Partial<RecipeFilter>): Choice {
    return { ...choice, count: filterRecipes(this.recipes() ?? [], { ...this.activeFilter(), ...only }).length };
  }

  protected readonly ON_THE_MENU = ON_THE_MENU;
  protected readonly chapterHeading = chapterHeading;
  protected readonly recipePhotoUrl = recipePhotoUrl;
}
