import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { computed, DestroyRef, DOCUMENT, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { filter, finalize, Subscription, tap, timeout } from 'rxjs';

import { Recipe } from '../models/recipe.models';
import { CookingApi } from './CookingApi/cookingapi';

const KEY = 'saved-recipes';
/** A sleeping Mac never answers, so stop waiting at some point. */
const LONGEST_WAIT = 15_000;

/** On for a phone. Off on the Mac itself, which always reads straight from the recipe server. */
export const SAVES_RECIPES = new InjectionToken<boolean>('SAVES_RECIPES', {
  providedIn: 'root',
  factory: () => !['localhost', '127.0.0.1', '[::1]'].includes(inject(DOCUMENT).location.hostname),
});

export interface SavedCopy {
  savedAt: string;
  recipes: Recipe[];
}

/**
 * Keeps a copy of every recipe on the phone, so they can be read when the Mac can't be reached.
 * The copy is only for reading: changing an old copy could overwrite newer changes on the Mac.
 */
@Injectable({ providedIn: 'root' })
export class SavedRecipes {
  readonly enabled = inject(SAVES_RECIPES);
  private api = inject(CookingApi);

  readonly copy = signal<SavedCopy | null>(this.enabled ? read() : null);
  /** Whether the Mac answered the last request. Null until the first answer. */
  readonly connected = signal<boolean | null>(null);
  readonly refreshing = signal(false);
  /** While a change or a refresh is under way, it is too early to say whether the copy is the latest. */
  readonly busy = computed(() => this.refreshing() || this.changesUnderWay() > 0);
  /** Only true when the last refresh worked and nothing has changed since. */
  readonly latest = signal(false);
  readonly readOnly = computed(() => this.enabled && !this.connected());
  /** True once there is no point in waiting for a recipe that isn't in the copy. */
  readonly checked = computed(() => this.connected() !== null && !this.refreshing());

  private request?: Subscription;
  /** To ignore a list that may have been read before a change was made. */
  private changesUnderWay = signal(0);
  private changesMade = 0;

  constructor() {
    if (!this.enabled) return;
    const document = inject(DOCUMENT);
    const refreshWhenOpened = () => {
      if (document.visibilityState !== 'visible') return;
      // The Mac may have gone to sleep in the meantime.
      this.connected.set(null);
      this.refresh();
    };
    document.addEventListener('visibilitychange', refreshWhenOpened);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', refreshWhenOpened));
  }

  /** Replaces the copy with the Mac's recipes. Without an answer, the copy stays as it is. */
  refresh() {
    if (!this.enabled) return;
    this.request?.unsubscribe();
    this.refreshing.set(true);
    this.latest.set(false);
    const changesMade = this.changesMade;
    this.request = this.api.getAllRecipes().pipe(finalize(() => this.refreshing.set(false))).subscribe({
      next: recipes => {
        if (!Array.isArray(recipes)) {
          this.connected.set(false);
          return;
        }
        if (this.changesUnderWay() === 0 && changesMade === this.changesMade) this.save(recipes);
      },
      error: error => {
        console.error('Error refreshing the saved recipes:', error);
        // Whatever answered, it wasn't the recipe server working as it should.
        this.connected.set(false);
      },
    });
  }

  changeStarted() {
    this.changesUnderWay.update(count => count + 1);
    this.latest.set(false);
  }

  /** Refreshes even after a failure, as the change may have been made before the connection was lost. */
  changeEnded() {
    this.changesUnderWay.update(count => count - 1);
    this.changesMade++;
    this.refresh();
  }

  private save(recipes: Recipe[]) {
    const copy = { savedAt: new Date().toISOString(), recipes };
    this.copy.set(copy);
    this.latest.set(true);
    try {
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch (error) {
      console.error('Error saving the recipes on this phone:', error);
    }
  }
}

function read(): SavedCopy | null {
  try {
    const copy = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(copy?.recipes) ? copy : null;
  } catch {
    return null;
  }
}

/** Notices whether the Mac answers, and refreshes the saved copy after every change. */
export const watchConnection: HttpInterceptorFn = (request, next) => {
  const saved = inject(SavedRecipes);
  if (!saved.enabled) return next(request);

  const watch = tap<HttpEvent<unknown>>({
    next: event => {
      if (event instanceof HttpResponse) saved.connected.set(true);
    },
    error: error => {
      if (isUnreachable(error)) saved.connected.set(false);
    },
  });

  if (request.method === 'GET') {
    return next(request).pipe(filter(event => event instanceof HttpResponse), timeout(LONGEST_WAIT), watch);
  }
  saved.changeStarted();
  return next(request).pipe(watch, finalize(() => saved.changeEnded()));
};

/** No answer at all, or one from the connection in between saying that the app isn't running. */
function isUnreachable(error: unknown): boolean {
  return !(error instanceof HttpErrorResponse) || [0, 200, 502, 503, 504].includes(error.status);
}
