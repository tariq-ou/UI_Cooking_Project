// recipe.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {CreateRecipe, ExportResult, ReadRecipe, Recipe} from '../../models/recipe.models';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { IRecipeService } from '../interface/recipe.service.interface';


@Injectable({
  providedIn: 'root'
})
export class CookingApi implements IRecipeService {
  private apiUrl = `${environment.apiUrl}/api/v1/recipe`;

  constructor(private http: HttpClient) {}

  getAllRecipes(): Observable<Recipe[]> {
    return this.http.get<Recipe[]>(`${this.apiUrl}/GetRecipes`);
  }

  getRecipeById(id: number): Observable<Recipe> {
    return this.http.get<Recipe>(`${this.apiUrl}/${id}/recipeid`);
  }

  /** Answers with the new recipe's id, or null from an older server. */
  createRecipe(recipe: CreateRecipe, imageFile?: File): Observable<{ id: number } | null> {

    const formData = new FormData();

    formData.append('Name', recipe.name);
    formData.append('Servings', recipe.servings.toString());
    if (recipe.rating != null) {
      formData.append('Rating', recipe.rating.toString());
    }
    if (recipe.totalMinutes != null) {
      formData.append('TotalMinutes', recipe.totalMinutes.toString());
    }
    if (recipe.effort != null) {
      formData.append('Effort', recipe.effort.toString());
    }
    if (recipe.sourceUrl) {
      formData.append('SourceUrl', recipe.sourceUrl);
    }
    recipe.types?.forEach(type => formData.append('Types', type));
    recipe.madeWith?.forEach(food => formData.append('MadeWith', food));

    recipe.ingredients.forEach((ingredient, index) => {
      formData.append(`Ingredients[${index}].Name`, ingredient.name);
      formData.append(`Ingredients[${index}].Amount`, ingredient.amount.toString());
      formData.append(`Ingredients[${index}].Unit`, ingredient.unit);
    });

    recipe.steps.forEach((step, index) => {
      formData.append(`Steps[${index}]`, step);
    });

    if (imageFile) {
      formData.append('imageFile', imageFile);
    }

    return this.http.post<{ id: number } | null>(
      `${this.apiUrl}/addrecipe`,
      formData
    );
  }

  updateRecipe(id: number, recipe: CreateRecipe, imageFile?: File): Observable<Recipe> {

    const formData = new FormData();

    formData.append('Name', recipe.name);
    formData.append('Servings', recipe.servings.toString());
    if (recipe.rating != null) {
      formData.append('Rating', recipe.rating.toString());
    }
    if (recipe.totalMinutes != null) {
      formData.append('TotalMinutes', recipe.totalMinutes.toString());
    }
    if (recipe.effort != null) {
      formData.append('Effort', recipe.effort.toString());
    }
    if (recipe.sourceUrl) {
      formData.append('SourceUrl', recipe.sourceUrl);
    }
    recipe.types?.forEach(type => formData.append('Types', type));
    recipe.madeWith?.forEach(food => formData.append('MadeWith', food));
    if (recipe.imagePath !== undefined) {
      formData.append('imagePath', recipe.imagePath?.toString());
    }

    recipe.ingredients.forEach((ingredient, index) => {
      formData.append(`Ingredients[${index}].Name`, ingredient.name);
      formData.append(`Ingredients[${index}].Amount`, ingredient.amount.toString());
      formData.append(`Ingredients[${index}].Unit`, ingredient.unit);
    });

    recipe.steps.forEach((step, index) => {
      formData.append(`Steps[${index}]`, step);
    });

    if (imageFile) {
      formData.append('imageFile', imageFile);
    }

    return this.http.put<Recipe>(
      `${this.apiUrl}/${id}/updaterecipe`,
      formData
    );
  }

  /** Reads a written recipe from photos of its pages. Nothing is saved. */
  readRecipePhotos(photos: File[]): Observable<ReadRecipe> {
    const formData = new FormData();
    photos.forEach(photo => formData.append('photos', photo));
    return this.http.post<ReadRecipe>(`${environment.apiUrl}/api/v1/recipephoto`, formData);
  }

  /** Reads a recipe from a web page, or from its text when that is given. Nothing is saved. */
  readRecipePage(url: string | null, text: string): Observable<ReadRecipe> {
    return this.http.post<ReadRecipe>(`${environment.apiUrl}/api/v1/recipepage`, { url, text });
  }

  /** Saves only the rating. Null clears it. */
  rateRecipe(id: number, rating: number | null): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${id}/rating`, { rating });
  }

  /** Saves only the notes, if they are still what they were before the change. Answers with them as saved. */
  changeNotes(id: number, notes: string, previous: string): Observable<{ notes: string | null }> {
    return this.http.put<{ notes: string | null }>(`${this.apiUrl}/${id}/notes`, { notes, previous });
  }

  deleteRecipe(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/deleteid`);
  }

  GetAllIngredientsRecipe(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
  /** Saves the recipes on the Mac, then sends them to GitHub. Answers with null from an older server. */
  exportRecipes(): Observable<ExportResult | null> {
    return this.http.post<ExportResult | null>(`${this.apiUrl}/export`, {});
  }

  importRecipes(): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/import`, {});
  }
}
