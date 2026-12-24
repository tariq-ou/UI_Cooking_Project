import { Component, computed, inject } from '@angular/core';

import { SavedRecipes } from '../../services/saved-recipes';

/** Says when the recipes come from the phone's saved copy, and so can't be changed. */
@Component({
  standalone: true,
  selector: 'app-saved-copy-notice',
  templateUrl: './saved-copy-notice.html',
  styleUrl: './saved-copy-notice.css',
})
export class SavedCopyNotice {
  protected saved = inject(SavedRecipes);

  protected savedAt = computed(() => {
    const copy = this.saved.copy();
    if (!copy) return null;
    const date = new Date(copy.savedAt);
    const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const day = date.toLocaleDateString([], { day: 'numeric', month: 'long' });
    return date.toDateString() === new Date().toDateString() ? `today at ${time}` : `on ${day} at ${time}`;
  });
}
