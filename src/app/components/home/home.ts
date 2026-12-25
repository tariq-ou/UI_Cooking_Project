import { Component, inject } from '@angular/core';
import {RouterLink, RouterLinkActive} from '@angular/router';
import { SavedRecipes } from '../../services/saved-recipes';
import { SyncStatus } from '../sync-status/sync-status';

@Component({
  standalone: true,
  selector: 'app-home',
  imports: [
    RouterLink,
    SyncStatus,
    // RouterLinkActive
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent {
  protected saved = inject(SavedRecipes);

}
