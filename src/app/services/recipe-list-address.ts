import { Injectable } from '@angular/core';
import { Params } from '@angular/router';

const KEY = 'recipe-list-filters';

/**
 * Remembers the filters and board last used on the recipes page, so that "Back to the board" can return to them.
 * They are kept for as long as the browser tab is open, so refreshing a recipe doesn't lose them.
 */
@Injectable({ providedIn: 'root' })
export class RecipeListAddress {
  /** How the recipes page was left: how far down, and with the filter buttons open or not, as they push the notes down. */
  left?: { address: string; top: number; showFilters: boolean };

  get queryParams(): Params {
    return this.saved;
  }

  set queryParams(params: Params) {
    this.saved = params;
    sessionStorage.setItem(KEY, JSON.stringify(params));
  }

  private saved: Params = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
}
