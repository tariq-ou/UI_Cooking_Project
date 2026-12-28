import { DestroyRef, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { filter, take } from 'rxjs';

import { buildImageUrl, hasPhoto } from '../utils/tools';
import { SavedRecipes } from './saved-recipes';

const LONGEST_SWITCH = 10_000;

/** Runs when the app opens on a phone. Starts src/offline/sw.js, which keeps the pages and photos there. */
@Injectable({ providedIn: 'root' })
export class OfflineApp {
  private saved = inject(SavedRecipes);
  private router = inject(Router);

  /** Whether this phone has the newest version of the app. Unknown when that could not be found out. */
  readonly version = signal<'checking' | 'latest' | 'ready' | 'updating' | 'unknown'>('checking');
  private registration?: ServiceWorkerRegistration;

  constructor() {
    if (!this.saved.enabled) return;
    // Here and not only on the recipe pages, as every page needs to know whether the Mac answers.
    this.saved.refresh();

    if (!('serviceWorker' in navigator)) {
      // Nothing is kept on this phone, so the app always comes straight from the Mac.
      this.version.set('latest');
      return;
    }
    const started = this.start().catch(error => {
      console.error('The app could not be saved on this phone:', error);
      this.version.set('unknown');
    });
    const document = inject(DOCUMENT);
    const checkWhenOpened = () => {
      if (document.visibilityState === 'visible') this.check();
    };
    document.addEventListener('visibilitychange', checkWhenOpened);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', checkWhenOpened));
    effect(() => {
      const recipes = this.saved.copy()?.recipes;
      if (recipes) started.then(() => this.savePhotos(recipes.filter(hasPhoto).map(recipe => recipe.imagePath!)));
    });
  }

  /** Asks the Mac for a newer version. It is saved in the background, and not used yet. */
  async check() {
    const registration = this.registration;
    if (!registration || this.version() === 'updating') return;
    this.version.set('checking');
    try {
      await registration.update();
      // The first time, the version being saved is the one already on screen.
      const isFirst = !registration.active;
      const saved = !registration.installing || await isSaved(registration.installing);
      if (this.version() === 'updating') return;
      this.version.set(registration.waiting && !isFirst ? 'ready' : saved ? 'latest' : 'unknown');
    } catch {
      this.version.set('unknown');
    }
  }

  /** Switches to the new version, which opens the page again. */
  update() {
    const newer = this.registration?.waiting;
    if (!newer) return;
    this.version.set('updating');
    newer.postMessage({ useNow: true });
    // The phone waits while the old version is busy, such as saving photos, so let the user try again.
    setTimeout(() => {
      if (this.version() === 'updating') this.version.set(this.registration?.waiting ? 'ready' : 'unknown');
    }, LONGEST_SWITCH);
  }

  private async start() {
    const worker = navigator.serviceWorker;
    // The first version to be saved is already on screen, so only later ones need loading.
    let hasVersion = !!worker.controller;
    worker.addEventListener('controllerchange', () => {
      if (hasVersion) this.loadNewVersion();
      hasVersion = true;
    });

    const registration = await worker.register('/sw.js', { updateViaCache: 'none' });
    this.registration = registration;
    if (registration.waiting) {
      // A new version was saved earlier, so switch to it.
      this.update();
    } else {
      this.check();
    }
    // Asks the phone not to clear the recipes when it runs low on space.
    await navigator.storage?.persist?.();
  }

  /** This can happen at any moment, so a form or pop-up stays open until the user leaves it. */
  private loadNewVersion() {
    if (!/^\/(add|edit)-recipe/.test(location.pathname) && !document.querySelector('dialog[open]')) {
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

/** Waits until a new version is saved. False when that failed, and the phone then keeps the one it has. */
function isSaved(worker: ServiceWorker): Promise<boolean> {
  return new Promise(resolve => {
    const look = () => {
      if (worker.state !== 'installing') resolve(worker.state !== 'redundant');
    };
    worker.addEventListener('statechange', look);
    look();
  });
}
