import { Injectable, signal } from '@angular/core';
import { Params } from '@angular/router';

const KEY = 'recipe-list-filters';

/**
 * Remembers the chapter, page and filters last used on the recipes page, so that "Back" on a recipe can return to them.
 * They are kept for as long as the browser tab is open, so refreshing a recipe doesn't lose them.
 */
@Injectable({ providedIn: 'root' })
export class RecipeListAddress {
  /**
   * How the recipes page was left: how far down, and with the filter buttons open or not, as they push the list down.
   * Also which recipe was picked for the large photo.
   */
  left?: { address: string; top: number; menuTop: number; showFilters: boolean; picked?: number };

  get queryParams(): Params {
    return this.saved();
  }

  set queryParams(params: Params) {
    this.saved.set(params);
    sessionStorage.setItem(KEY, JSON.stringify(params));
  }

  /** The address of a chapter with the filters and sorting in use. The contents, for null, list everything. */
  chapter(type: string | null): Params {
    const { sort, with: madeWith, rating, effort } = this.saved();
    const params = type === null ? { sort } : { with: madeWith, rating, effort, sort, type };
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined));
  }

  private saved = signal<Params>(JSON.parse(sessionStorage.getItem(KEY) ?? '{}'));
}
