import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { IngredientForm } from '../form/ingredient-form/ingredient-form';
import { StepsForm } from '../form/step-form/step-form';
import { BallRating } from '../ball-rating/ball-rating';
import { ChoiceChips } from '../choice-chips/choice-chips';
import { MADE_WITH, RECIPE_TYPES, toggleChoice } from '../../utils/recipe-categories';
import {CreateRecipe, ReadRecipe, Recipe} from '../../models/recipe.models';
import { CookingApi } from '../../services/CookingApi/cookingapi'; // your implementation
import { IRecipeService } from '../../services/interface/recipe.service.interface';
import { ChangeDetectorRef } from '@angular/core';
import {recipePhotoUrl} from '../../utils/tools';
import { EFFORTS, readPrintedTime, toMinutes } from '../../utils/time-and-effort';
import { toWebsite } from '../../utils/website';
import {saveErrorMessage} from '../../utils/save-error';
import { PhotoViewer } from '../photo-viewer/photo-viewer';
import { PageRead, RecipeLink } from '../recipe-link/recipe-link';
import { RecipePhoto } from '../recipe-photo/recipe-photo';
import { SavedRecipes } from '../../services/saved-recipes';

@Component({
  standalone: true,
  selector: 'app-recipe-new',
  imports: [FormsModule, IngredientForm, StepsForm, BallRating, ChoiceChips, CommonModule, RecipeLink, RecipePhoto, PhotoViewer],
  templateUrl: './recipe-new.html',
  styleUrl: './recipe-new.css',
})
export class RecipeNew implements OnInit {


  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected saved = inject(SavedRecipes);

  constructor(private recipeService: CookingApi,
              private cdr: ChangeDetectorRef
  ) {}

  recipeAdd: CreateRecipe = {
    name: '',
    servings: 1,
    ingredients: [],
    steps: [],
    imagePath: '',
    rating: null,
    totalMinutes: null,
    effort: null,
    sourceUrl: null,
    types: [],
    madeWith: []
  };

  protected readonly typeChoices = RECIPE_TYPES.map(value => ({ value, icon: value }));
  protected readonly madeWithChoices = MADE_WITH.map(value => ({ value }));

  protected readonly efforts = EFFORTS;

  /** The total time, as typed. */
  protected hours: number | null = null;
  protected minutes: number | null = null;

  protected toggleEffort(effort: number) {
    this.recipeAdd.effort = this.recipeAdd.effort === effort ? null : effort;
  }

  private showTime(total: number | null | undefined) {
    this.hours = total && total >= 60 ? Math.floor(total / 60) : null;
    this.minutes = total && total % 60 ? total % 60 : null;
  }

  protected toggleType(type: string) {
    this.recipeAdd.types = toggleChoice(RECIPE_TYPES, this.recipeAdd.types ?? [], type);
  }

  protected toggleMadeWith(food: string) {
    this.recipeAdd.madeWith = toggleChoice(MADE_WITH, this.recipeAdd.madeWith ?? [], food);
  }

  editingId: number | null = null;

  saveError = signal<string | null>(null);
  saving = signal(false);
  /** Off until the recipe being edited has loaded, or saving would replace it with an empty one. */
  ready = signal(true);
  loadFailed = signal(false);
  /** Set when Save found text still in a paste box, and moved it into the list to be checked first. */
  checkFirst = signal(false);

  /** The servings as printed, when they aren't a single number: "Serves 8–10". */
  servingsToCheck = signal<string | null>(null);
  /** Typed by the user, or already read from a photo. */
  private servingsChanged = false;

  /** The time as printed, to compare with what was filled in from it. */
  timeToCheck = signal<string | null>(null);
  /** Typed by the user, or already read from a photo. */
  private timeChanged = false;

  /** What the form was filled in from, to check against. These are never saved. */
  photos = signal<string[]>([]);

  /** When Save last paused, so that a double-click doesn't also press the second Save. */
  private pausedAt = -Infinity;

  private ingredientForm = viewChild.required(IngredientForm);
  private stepsForm = viewChild.required(StepsForm);
  private photoReader = viewChild(RecipePhoto);
  private linkReader = viewChild(RecipeLink);


  ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam) return;

    this.editingId = parseInt(idParam, 10);
    this.ready.set(false);

    this.recipeService.getRecipeById(this.editingId)
      .subscribe({ next: recipe => {
        console.log("Recipe returned:", recipe.name);

        this.recipeAdd.name = recipe.name;
        this.recipeAdd.servings = recipe.servings;
        this.recipeAdd.ingredients = recipe.ingredients ?? [];
        this.recipeAdd.steps = recipe.steps ?? [];
        this.recipeAdd.imagePath = recipe.imagePath ?? '';
        this.recipeAdd.rating = recipe.rating ?? null;
        this.showTime(recipe.totalMinutes);
        this.recipeAdd.effort = recipe.effort ?? null;
        this.recipeAdd.sourceUrl = recipe.sourceUrl ?? null;
        this.recipeAdd.types = recipe.types ?? [];
        this.recipeAdd.madeWith = recipe.madeWith ?? [];

        // if (recipe.imagePath) {
        //   this.previewUrl = buildImageUrl(recipe.imagePath);
        // }

        if (this.recipeAdd.imagePath) {
          this.previewUrl = recipePhotoUrl(recipe);
        }


        this.ready.set(true);
        this.cdr.detectChanges(); // force UI refresh
      }, error: err => {
        console.error('Error loading recipe:', err);
        this.loadFailed.set(true);
      } });
}
  protected changeServings() {
    this.servingsChanged = true;
    this.servingsToCheck.set(null);
  }

  protected changeTime() {
    this.timeChanged = true;
    this.timeToCheck.set(null);
  }

  /** Saving now would leave out what is still being read. */
  protected reading(): boolean {
    return [this.photoReader(), this.linkReader()].some(reader => reader?.reading());
  }

  protected fillInFromPage({ recipe, url }: PageRead) {
    if (!this.recipeAdd.sourceUrl?.trim()) this.recipeAdd.sourceUrl = url;
    // The words on a page can't be misread like a small fraction in a photo.
    this.fillIn(recipe, false);
  }

  /** Adds what was read, keeping anything already typed. */
  protected fillIn(read: ReadRecipe, checkFractions = true) {
    if (!this.recipeAdd.name.trim()) this.recipeAdd.name = read.name;

    if (!this.servingsChanged && read.servings) {
      // "Serves 4" or "Serves 8–10", but not "Makes a 900g loaf".
      const [, count, rest] = /^(?:serves|servings|feeds|for)?\s*:?\s*(\d+)\b(.*)$/i.exec(read.servings) ?? [];
      if (count) {
        this.recipeAdd.servings = Number(count);
        this.servingsChanged = true;
      }
      const isPlain = count && /^\s*(people|persons|servings|portions)?\.?$/i.test(rest);
      this.servingsToCheck.set(isPlain ? null : read.servings);
    }

    if (!this.timeChanged && read.time) {
      const minutes = readPrintedTime(read.time);
      this.showTime(minutes);
      this.timeChanged = minutes !== null;
      this.timeToCheck.set(read.time);
    }

    this.ingredientForm().addRead(read.ingredients, checkFractions);
    this.stepsForm().addRead(read.steps, checkFractions);
    this.photos.update(photos => [...photos, ...read.photos]);
    this.cdr.markForCheck();
  }

  // ⭐ Runs when page loads
  // ngOnInit() {
  //   const idParam = this.route.snapshot.paramMap.get('id');
  //
  //   if (!idParam) return; // add mode → keep blank form
  //
  //   const id = parseInt(idParam, 10);
  //
  //   // // TEMP: mock data (later this comes from RecipeService)
  //   // if (id === 1) {
  //   //   this.recipe = {
  //   //     id: 1,
  //   //     name: 'Spaghetti',
  //   //     servings: 2,
  //   //     ingredients: [
  //   //       { name: 'pasta', amount: 90, unit: 'grams' },
  //   //       { name: 'tomato', amount: 400, unit: 'ml' }
  //   //     ],
  //   //     steps: ['Boil water', 'Cook pasta'],
  //   //     imagePath: 'assets/recipeImage/SpagBol.jpg'
  //   //   };
  //   // }
  //   //
  //   // if (id === 2) {
  //   //   this.recipe = {
  //   //     id: 2,
  //   //     name: 'Tacos',
  //   //     servings: 2,
  //   //     ingredients: [],
  //   //     steps: ['Cook meat', 'Assemble'],
  //   //     imagePath: 'assets/recipeImage/Tacos.jpg'
  //   //   };
  //   //}
  // }

  // onImageSelected(event: Event) {
  //   const fileInput = event.target as HTMLInputElement;
  //   const file = fileInput.files?.[0];
  //
  //   if (file) {
  //     const reader = new FileReader();
  //     reader.onload = () => {
  //       this.recipe.imagePath = reader.result as string;
  //     };
  //     reader.readAsDataURL(file);
  //   }
  // }

  selectedFile: File | null = null;

  previewUrl: string | null = null;

  onImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    this.selectedFile = input.files[0];

    const reader = new FileReader();
    reader.onload = () => {
      //this.previewUrlFile = reader.result
      this.previewUrl = reader.result as string;
    };
    reader.readAsDataURL(this.selectedFile)
    //reader.readAsDataURL(this.previewUrl);
    // if (reader == null){
    //   this.recipe.imagePath = this.previewUrl;
    // }
    // else{
    //   this.recipe.imagePath = undefined;
    // }
  }
  hasInvalidAmount(): boolean {
    return this.recipeAdd.ingredients.some(ingredient => Number.isNaN(ingredient.amount));
  }

  onSubmit() {
    if (this.saving() || this.reading() || !this.ready() || this.saved.readOnly() || this.hasInvalidAmount() || Date.now() - this.pausedAt < 1000) return;
    // Pressing Enter saves without leaving the box a heading was typed in.
    this.ingredientForm().makeHeadings();
    const addedIngredients = this.ingredientForm().addPasted();
    const addedSteps = this.stepsForm().addPasted();
    this.checkFirst.set(addedIngredients || addedSteps);
    if (this.checkFirst()) {
      this.pausedAt = Date.now();
      return;
    }

    this.recipeAdd.totalMinutes = toMinutes(this.hours, this.minutes);
    this.recipeAdd.sourceUrl = toWebsite(this.recipeAdd.sourceUrl);
    this.saving.set(true);
    this.saveError.set(null);

    // //mabye change logic to differenate better
    // if (this.recipe.id === undefined) {
    //
    //   this.recipeService.createRecipe(this.recipe).subscribe({
    //     next: () => {
    //       // navigate away or show confirmation
    //       // add logic to show message confirming
    //       alert('Recipe Created! (simulated)');
    //
    //     },
    //     error: err => console.error('Error saving recipe:', err)
    //   })
    //
    // } else {
    //
    //   console.log('UPDATE recipe', this.recipe);
    //
    //   this.recipeService.createRecipe(this.recipe).subscribe({
    //     next: () => {
    //       // navigate away or show confirmation
    //       // add logic to show message confirming
    //       alert('Recipe Updated! (simulated)');
    //
    //     },
    //     error: err => console.error('Error saving recipe:', err)
    //   })

    // if (this.editingId === null) {
    //
    //   this.recipeService.createRecipe(this.recipe)
    //     .subscribe(() => alert('Created'));
    //
    // } else {
    //
    //   this.recipeService.updateRecipe(this.editingId, this.recipe)
    //     .subscribe(() => alert('Updated'));
    // }

    if (this.editingId === null) {

      this.recipeService
        .createRecipe(this.recipeAdd, this.selectedFile ?? undefined)
        .subscribe({
          // Save stays off while the page changes, so the recipe can't be added twice.
          next: created => this.router.navigate(created?.id ? ['/recipes', created.id] : ['/recipes']),
          error: err => {
            this.saving.set(false);
            this.showSaveError(err);
          }
        });

    } else {

      const id = this.editingId;
      this.recipeService
        .updateRecipe(id, this.recipeAdd, this.selectedFile ?? undefined)
        .subscribe({
          next: () => this.router.navigate(['/recipes', id]),
          error: err => {
            this.saving.set(false);
            this.showSaveError(err);
          }
        });

    }
    }

  private showSaveError(error: HttpErrorResponse) {
    console.error('Error saving recipe:', error);
    this.saveError.set(saveErrorMessage(error));
  }





}
