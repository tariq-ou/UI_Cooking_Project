import { booleanAttribute, Component, computed, inject, input } from '@angular/core';

import { OfflineApp } from '../../services/offline-app';
import { SavedRecipes } from '../../services/saved-recipes';

/** On a phone, says whether it has the latest recipes and app. SavedCopyNotice covers a Mac that doesn't answer. */
@Component({
  standalone: true,
  selector: 'app-sync-status',
  templateUrl: './sync-status.html',
  styleUrl: './sync-status.css',
})
export class SyncStatus {
  protected saved = inject(SavedRecipes);
  protected app = inject(OfflineApp);

  /** Shows only what the user can do something about, and nothing while all is well. */
  quiet = input(false, { transform: booleanAttribute });

  protected checking = computed(() => this.saved.busy() || this.app.version() === 'checking');
  protected shown = computed(() => {
    if (!this.saved.enabled || this.saved.readOnly()) return false;
    const version = this.app.version();
    if (!this.quiet() || version === 'ready' || version === 'updating') return true;
    return !this.checking() && (!this.saved.latest() || version === 'unknown');
  });
  protected checkedAt = computed(() => {
    const copy = this.saved.copy();
    return copy && new Date(copy.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  protected check() {
    this.saved.refresh();
    this.app.check();
  }
}
