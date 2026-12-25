import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OfflineApp } from '../../services/offline-app';
import { SavedRecipes } from '../../services/saved-recipes';
import { SyncStatus } from './sync-status';

describe('SyncStatus', () => {
  let fixture: ComponentFixture<SyncStatus>;
  const saved = () => ({
    enabled: true, readOnly: signal(false), busy: signal(false), latest: signal(true),
    copy: signal({ savedAt: '2026-12-25T14:32:00', recipes: [] }), refresh: vi.fn(),
  });
  const app = () => ({ version: signal('latest'), check: vi.fn(), update: vi.fn() });
  let recipes: ReturnType<typeof saved>;
  let offline: ReturnType<typeof app>;
  const text = () => (fixture.nativeElement as HTMLElement).querySelector('[role=status]')?.textContent?.trim().replace(/\s+/g, ' ');
  const button = () => (fixture.nativeElement as HTMLElement).querySelector('button');

  async function show(change: () => void = () => {}, quiet = false) {
    change();
    TestBed.configureTestingModule({
      providers: [{ provide: SavedRecipes, useValue: recipes }, { provide: OfflineApp, useValue: offline }],
    });
    fixture = TestBed.createComponent(SyncStatus);
    fixture.componentRef.setInput('quiet', quiet);
    await fixture.whenStable();
  }

  beforeEach(() => {
    recipes = saved();
    offline = app();
  });

  it('should say when both are up to date, and check both again when asked', async () => {
    await show();
    expect(text()).toMatch(/^✓ Up to date at 0?2:32|^✓ Up to date at 14:32/);

    button()!.click();
    expect(recipes.refresh).toHaveBeenCalledOnce();
    expect(offline.check).toHaveBeenCalledOnce();
  });

  it.each<[string, () => void]>([
    ['Checking your Mac…', () => recipes.busy.set(true)],
    ['Checking your Mac…', () => offline.version.set('checking')],
    ["Couldn't check your recipes", () => recipes.latest.set(false)],
    ["Recipes up to date, but couldn't check the app", () => offline.version.set('unknown')],
    ['Updating the app…', () => offline.version.set('updating')],
  ])('should say "%s" instead of up to date', async (message, change) => {
    await show(change);
    expect(text()).toBe(message);
  });

  it('should offer a new version', async () => {
    await show(() => offline.version.set('ready'));
    expect(text()).toBe('New version ready');
    expect(button()!.textContent).toBe('Update');
    button()!.click();
    expect(offline.update).toHaveBeenCalledOnce();
  });

  it.each<[string | undefined, () => void]>([
    [undefined, () => {}],
    [undefined, () => { recipes.latest.set(false); recipes.busy.set(true); }],
    [undefined, () => offline.version.set('checking')],
    ['New version ready', () => offline.version.set('ready')],
    ['New version ready', () => { offline.version.set('ready'); recipes.busy.set(true); }],
    ['Updating the app…', () => offline.version.set('updating')],
    ["Couldn't check your recipes", () => recipes.latest.set(false)],
    ["Recipes up to date, but couldn't check the app", () => offline.version.set('unknown')],
  ])('should show %s when quiet', async (message, change) => {
    await show(change, true);
    expect(text()).toBe(message);
  });

  it.each<[string, () => void]>([
    ['on the Mac', () => recipes.enabled = false],
    ['when the other message says the Mac cannot be reached', () => recipes.readOnly.set(true)],
  ])('should show nothing %s', async (_, change) => {
    await show(change);
    expect(text()).toBeUndefined();
  });
});
