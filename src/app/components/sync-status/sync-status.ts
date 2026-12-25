import { Component, computed, inject } from '@angular/core';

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

  protected checking = computed(() => this.saved.refreshing() || this.app.version() === 'checking');
  protected checkedAt = computed(() => {
    const copy = this.saved.copy();
    return copy && new Date(copy.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  protected check() {
    this.saved.refresh();
    this.app.check();
  }
}
