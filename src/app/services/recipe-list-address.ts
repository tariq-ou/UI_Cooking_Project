import { Injectable } from '@angular/core';
import { Params } from '@angular/router';

const KEY = 'recipe-list-filters';

/**
 * Remembers the filters last used on the recipes page, so that "Back to Recipes" can return to them.
 * They are kept for as long as the browser tab is open, so refreshing a recipe doesn't lose them.
 */
@Injectable({ providedIn: 'root' })
export class RecipeListAddress {
  /** How far along each row was, by its heading, and the recipes it had. */
  rowPositions: Record<string, { ids: string; left: number }> = {};

  get queryParams(): Params {
    return this.saved;
  }

  set queryParams(params: Params) {
    this.saved = params;
    sessionStorage.setItem(KEY, JSON.stringify(params));
  }

  private saved: Params = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
}
