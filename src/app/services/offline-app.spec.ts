import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { OfflineApp } from './offline-app';
import { SAVES_RECIPES } from './saved-recipes';

/** A version of the app that is being saved, which the test can finish. */
class FakeWorker extends EventTarget {
  state = 'installing';
  postMessage = vi.fn();

  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

describe('OfflineApp version', () => {
  let registration: { active: object | null; installing: FakeWorker | null; waiting: FakeWorker | null; update: ReturnType<typeof vi.fn> };
  const settle = () => new Promise(resolve => setTimeout(resolve));

  async function open() {
    const app = TestBed.inject(OfflineApp);
    TestBed.inject(HttpTestingController).expectOne(() => true).flush([]);
    await settle();
    return app;
  }

  beforeEach(() => {
    vi.stubGlobal('localStorage', sessionStorage);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    registration = { active: {}, installing: null, waiting: null, update: vi.fn().mockResolvedValue(undefined) };
    const worker = Object.assign(new EventTarget(), {
      register: vi.fn().mockResolvedValue(registration), ready: new Promise(() => {}), controller: {},
    });
    Object.defineProperty(navigator, 'serviceWorker', { value: worker, configurable: true });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: SAVES_RECIPES, useValue: true }],
    });
  });

  afterEach(() => {
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('should be the latest when the Mac has nothing newer', async () => {
    expect((await open()).version()).toBe('latest');
  });

  it('should only offer a new version once all of it is saved, and use it when asked', async () => {
    const newer = registration.installing = new FakeWorker();
    const app = await open();
    expect(app.version()).toBe('checking');
    app.update();
    expect(newer.postMessage).not.toHaveBeenCalled();

    registration.installing = null;
    registration.waiting = newer;
    newer.become('installed');
    await settle();
    expect(app.version()).toBe('ready');
    expect(newer.postMessage).not.toHaveBeenCalled();

    app.update();
    expect(app.version()).toBe('updating');
    expect(newer.postMessage).toHaveBeenCalledExactlyOnceWith({ useNow: true });
  });

  it('should still offer a version that was saved during an earlier check', async () => {
    const app = await open();
    registration.waiting = new FakeWorker();
    registration.waiting.state = 'installed';
    await app.check();
    expect(app.version()).toBe('ready');
  });

  it('should be the latest the first time, when the version on screen is being saved', async () => {
    registration.active = null;
    const first = registration.installing = new FakeWorker();
    const app = await open();
    registration.installing = null;
    registration.waiting = first;
    first.become('installed');
    await settle();
    expect(app.version()).toBe('latest');
  });

  it('should not claim to be the latest when a new version could not be saved', async () => {
    const newer = registration.installing = new FakeWorker();
    const app = await open();
    registration.installing = null;
    newer.become('redundant');
    await settle();
    expect(app.version()).toBe('unknown');
  });

  it('should not claim to be the latest when the check fails, and find out when it checks again', async () => {
    registration.update.mockRejectedValueOnce(new TypeError('No connection'));
    const app = await open();
    expect(app.version()).toBe('unknown');

    await app.check();
    expect(app.version()).toBe('latest');
  });

  it('should offer the update again when the phone does not switch to it', async () => {
    const app = await open();
    registration.waiting = new FakeWorker();
    registration.waiting.state = 'installed';
    await app.check();
    vi.useFakeTimers();
    app.update();
    vi.advanceTimersByTime(10_000);
    vi.useRealTimers();
    expect(app.version()).toBe('ready');
  });

  it('should load the page again when the version changes', async () => {
    await open();
    const load = vi.spyOn(OfflineApp.prototype as unknown as { loadNewVersion(): void }, 'loadNewVersion').mockImplementation(() => {});
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(load).toHaveBeenCalledOnce();
  });

  it('should not load the page again while a pop-up is open', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { pathname: '/recipes/7', reload });
    await open();
    const popUp = document.createElement('dialog');
    popUp.setAttribute('open', '');
    document.body.append(popUp);
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();

    popUp.remove();
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('should not load the page again when the first version is saved', async () => {
    Object.assign(navigator.serviceWorker, { controller: null });
    const load = vi.spyOn(OfflineApp.prototype as unknown as { loadNewVersion(): void }, 'loadNewVersion').mockImplementation(() => {});
    await open();
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(load).not.toHaveBeenCalled();
    navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(load).toHaveBeenCalledOnce();
  });

  it('should check again when the app comes back on screen', async () => {
    await open();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(registration.update).toHaveBeenCalledTimes(2);
  });
});
