import { Injectable } from '@angular/core';
import { Params } from '@angular/router';

const KEY = 'recipe-list-filters';
const PLACE_KEY = 'recipe-list-place';

interface Place {
  address: string;
  top: number;
  /** The same for the board, which scrolls by itself on a computer. */
  boardTop?: number;
  showFilters: boolean;
}

/**
 * Remembers the filters last used on the recipes page, so that "Back to the board" can return to them.
 * They are kept for as long as the browser tab is open, so refreshing a recipe doesn't lose them.
 */
@Injectable({ providedIn: 'root' })
export class RecipeListAddress {
  /** How the recipes page was left: how far down, and with the filter buttons open or not, as they push the notes down. */
  get left(): Place | undefined {
    return JSON.parse(sessionStorage.getItem(PLACE_KEY) ?? 'null') ?? undefined;
  }

  set left(place: Place | undefined) {
    if (place) sessionStorage.setItem(PLACE_KEY, JSON.stringify(place));
    else sessionStorage.removeItem(PLACE_KEY);
  }

  get queryParams(): Params {
    return this.saved;
  }

  set queryParams(params: Params) {
    this.saved = params;
    sessionStorage.setItem(KEY, JSON.stringify(params));
  }

  private saved: Params = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
}
