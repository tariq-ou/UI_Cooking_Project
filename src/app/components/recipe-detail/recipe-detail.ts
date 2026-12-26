import {Component, effect, inject, OnInit, signal, untracked} from '@angular/core';
import {HttpErrorResponse} from '@angular/common/http';
import {catchError, concatMap, EMPTY, finalize, Subject, tap} from 'rxjs';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {Recipe} from '../../models/recipe.models';
import {CommonModule} from '@angular/common';
import {CookingApi} from '../../services/CookingApi/cookingapi';
import { chapterHeading, chapterTypes } from '../../utils/chapters';
import { chaptersOf } from '../../utils/recipe-categories';
import { formatMinutes } from '../../utils/time-and-effort';
import {recipePhotoUrl} from '../../utils/tools';
import { websiteName } from '../../utils/website';
import {saveErrorMessage} from '../../utils/save-error';
import {BallRating} from '../ball-rating/ball-rating';
import {Book} from '../book/book';
import {EffortBadge} from '../effort-badge/effort-badge';
import {SavedRecipes} from '../../services/saved-recipes';
import {RecipeListAddress} from '../../services/recipe-list-address';
import {IngredientSection, toIngredientSections, toShoppingList} from '../../utils/ingredient-list';
import {StepSection, toStepSections} from '../../utils/step-list';
import { ChangeDetectorRef } from '@angular/core';

@Component({
  selector: 'app-recipe-detail',
  templateUrl: './recipe-detail.html',
  styleUrls: ['./recipe-detail.css'],
  standalone: true,
  imports: [CommonModule, RouterLink, BallRating, Book, EffortBadge]
})

export class RecipeDetail implements OnInit {
  route = inject(ActivatedRoute);
  protected listAddress = inject(RecipeListAddress);
  protected saved = inject(SavedRecipes);
  recipe: Recipe | null = null;
  ingredientSections: IngredientSection[] = [];
  stepSections: StepSection[] = [];
  /** What kind of dish it is, then what it's made with. */
  categories: string[] = [];
  /** Its tab: the chapter it was opened from, or else its own first one. */
  chapter?: string;
  chapters: string[] = [];
  /** Where the link back leads. */
  backTo = 'Contents';
  loading = true;
  idNotNull: number = -1;

  /** The rating on screen. It changes as soon as a ball is clicked. */
  rating = signal<number | null>(null);
  ratingError = signal<string | null>(null);
  /** The rating the server has, to go back to if a save fails. */
  private savedRating: number | null = null;
  private ratingsToSave = new Subject<number | null>();
  unsavedRatings = signal(0);

  copied = signal(false);
  copyFailed = signal(false);
  private copiedTimer?: ReturnType<typeof setTimeout>;

  constructor(private recipeService: CookingApi,
              private cdr: ChangeDetectorRef) {
    //console.log('RecipeList instance ID:', Math.random());

    // One at a time, so that the last ball clicked is also the last one saved.
    this.ratingsToSave.pipe(concatMap(rating => this.saveRating(rating))).subscribe();

    if (this.saved.enabled) {
      effect(() => {
        const recipe = this.saved.copy()?.recipes.find(saved => saved.id === this.idNotNull);
        const checked = this.saved.checked();
        untracked(() => {
          // The same copy again would bring back the rating from before a change.
          if (recipe && recipe !== this.recipe) this.show(recipe);
          if (!recipe && checked) {
            this.recipe = null;
            this.loading = false;
          }
          this.cdr.markForCheck();
        });
      });
    }
  }

  rate(rating: number | null) {
    this.rating.set(rating);
    this.ratingError.set(null);
    this.unsavedRatings.update(count => count + 1);
    this.ratingsToSave.next(rating);
  }

  private saveRating(rating: number | null) {
    return this.recipeService.rateRecipe(this.idNotNull, rating).pipe(
      tap(() => {
        this.savedRating = rating;
        this.ratingError.set(null);
      }),
      catchError((error: HttpErrorResponse) => {
        console.error('Error saving rating:', error);
        this.ratingError.set(saveErrorMessage(error, 'rating'));
        return EMPTY;
      }),
      finalize(() => {
        this.unsavedRatings.update(count => count - 1);
        if (this.unsavedRatings() === 0) this.rating.set(this.savedRating);
      })
    );
  }

  ngOnInit() {
    // if (id === 1) {
    //   this.recipe = {
    //     id: 1,
    //     name: 'Spaghetti',
    //     servings: 2,
    //     ingredients: [
    //       { name: 'pasta', amount: 90, unit: 'grams' },
    //       { name: 'tomato', amount: 400, unit: 'ml' }
    //     ],
    //     steps: ['Boil water', 'Cook pasta'],
    //     imagePath: 'assets/recipeImage/SpagBol.jpg'
    //   };
    // } else if (id === 2) {
    //   this.recipe = {
    //     id: 2,
    //     name: 'Tacos',
    //     servings: 2,
    //     ingredients: [],
    //     steps: ['Cook meat', 'Assemble'],
    //     imagePath: 'assets/recipeImage/Tacos.jpg'
    //   };
    // } else {
    //   this.recipe = null; // Optionally handle "not found" here
    // };


    // A phone would otherwise stay as far down as it was in the list.
    document.documentElement.scrollTop = 0;

    const idParam = this.route.snapshot.paramMap.get('id');
    const id =  idParam ? parseInt(idParam, 10) : null;
    if (id != null) {this.idNotNull = id;}


    if (this.saved.enabled) {
      this.saved.refresh();
    } else if (id !== null) {
      this.recipeService.getRecipeById(id).subscribe({
        next: recipe => {
          console.log("Recipe returned:", recipe);
          this.show(recipe);
          this.cdr.detectChanges();
        },
        error: err => {
          console.error("Error loading recipe:", err);
          this.loading = false;
        }
      });
    } else {
      this.loading = false;
    }

  }

  private show(recipe: Recipe) {
    this.recipe = recipe;
    if (this.unsavedRatings() === 0) {
      this.savedRating = recipe.rating ?? null;
      this.rating.set(this.savedRating);
    }
    this.ingredientSections = toIngredientSections(recipe.ingredients);
    this.stepSections = toStepSections(recipe.steps);
    this.categories = [...recipe.types ?? [], ...recipe.madeWith ?? []];
    const { name, type, with: madeWith, rating, effort } = this.listAddress.queryParams;
    const from: string | undefined = [type].flat()[0];
    this.chapters = chapterTypes([recipe]);
    const own = chaptersOf(recipe);
    this.chapter = !name && from && own.includes(from) ? from : own[0];
    this.backTo = name || (!from && (madeWith || rating || effort)) ? 'what you found' : from ? chapterHeading(from) : 'Contents';
    this.loading = false;
  }

  async copyIngredients() {
    clearTimeout(this.copiedTimer);
    try {
      await navigator.clipboard.writeText(toShoppingList(this.ingredientSections));
      this.copyFailed.set(false);
      this.copied.set(true);
      this.copiedTimer = setTimeout(() => this.copied.set(false), 2000);
    } catch (error) {
      console.error('Error copying ingredients:', error);
      this.copied.set(false);
      this.copyFailed.set(true);
    }
  }

  confirmDelete() {
    const confirmDelete = window.confirm('Are you sure you want to delete this recipe?');

    if (confirmDelete) {
      this.recipeService.deleteRecipe(this.idNotNull).subscribe({
        next: () => {
          alert('Recipe deleted!');
          window.history.back();
        },
        error: err => {
          console.error('Delete failed:', err);
        }
      });
    }
  }

  protected readonly recipePhotoUrl = recipePhotoUrl;
  protected readonly formatMinutes = formatMinutes;
  protected readonly websiteName = websiteName;
}
