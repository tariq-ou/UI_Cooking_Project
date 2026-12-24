import { Component, inject } from '@angular/core';
import {RouterLink, RouterLinkActive} from '@angular/router';
import { SavedRecipes } from '../../services/saved-recipes';

@Component({
  standalone: true,
  selector: 'app-home',
  imports: [
    RouterLink
    // RouterLinkActive
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent {
  protected saved = inject(SavedRecipes);

}
