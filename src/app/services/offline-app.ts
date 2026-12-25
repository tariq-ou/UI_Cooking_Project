import { effect, inject, Injectable } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { filter, take } from 'rxjs';

import { buildImageUrl, hasPhoto } from '../utils/tools';
import { SavedRecipes } from './saved-recipes';

/** Runs when the app opens on a phone. Starts src/offline/sw.js, which keeps the pages and photos there. */
@Injectable({ providedIn: 'root' })
export class OfflineApp {
  private saved = inject(SavedRecipes);
  private router = inject(Router);

  constructor() {
    if (!this.saved.enabled) return;
    // Here and not only on the recipe pages, as every page needs to know whether the Mac answers.
    this.saved.refresh();

    if (!('serviceWorker' in navigator)) return;
    const started = this.start().catch(error => console.error('The app could not be saved on this phone:', error));
    effect(() => {
      const recipes = this.saved.copy()?.recipes;
      if (recipes) started.then(() => this.savePhotos(recipes.filter(hasPhoto).map(recipe => recipe.imagePath!)));
    });
  }

  private async start() {
    const worker = navigator.serviceWorker;
    if (worker.controller) worker.addEventListener('controllerchange', () => this.loadNewVersion(), { once: true });

    const registration = await worker.register('/sw.js', { updateViaCache: 'none' });
    if (registration.waiting) {
      // A new version was saved earlier, so switch to it.
      registration.waiting.postMessage({ useNow: true });
    } else {
      // Saved in the background, for the next time the app is opened. Without the Mac, nothing changes.
      registration.update().catch(() => {});
    }
    // Asks the phone not to clear the recipes when it runs low on space.
    await navigator.storage?.persist?.();
  }

  /** This can happen at any moment, so a form stays open until the user leaves it. */
  private loadNewVersion() {
    if (!/^\/(add|edit)-recipe/.test(location.pathname)) {
      location.reload();
      return;
    }
    this.router.events.pipe(filter(event => event instanceof NavigationStart), take(1))
      .subscribe(event => location.assign(event.url));
  }

  private async savePhotos(paths: string[]) {
    const balls = [1, 2, 3, 4, 5].map(ball => `/rating/${ball}.webp`);
    const photos = [...new Set([...balls, ...paths].map(buildImageUrl))];
    const registration = await navigator.serviceWorker.ready;
    registration.active?.postMessage({ photos });
  }
}
