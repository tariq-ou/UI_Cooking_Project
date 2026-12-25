import {ChangeDetectorRef, Component, inject, signal} from '@angular/core';
import {RouterLink, RouterLinkActive} from '@angular/router';
import {finalize} from 'rxjs';
import {CookingApi} from '../../services/CookingApi/cookingapi';
import {ExportResult} from '../../models/recipe.models';
import {SavedRecipes} from '../../services/saved-recipes';


@Component({
  standalone: true,
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  protected saved = inject(SavedRecipes);
  protected exporting = signal(false);

  constructor(private recipeService: CookingApi,
              private cdr: ChangeDetectorRef) {

  }
  imageLogoLoc = 'assets/icon/spirit.webp';

  exportRecipes() {
    const confirmExport = window.confirm(
      'Save your recipes and back them up to GitHub?'
    );

    if (!confirmExport) return;

    this.exporting.set(true);
    this.recipeService.exportRecipes().pipe(finalize(() => this.exporting.set(false))).subscribe({
      next: result => {
        alert(describe(result));
      },
      error: err => {
        console.error(err);
        alert('Export failed');
      }
    });
  }

  importRecipes() {
    const confirmImport = window.confirm(
      'This will overwrite your current recipes. Continue?'
    );

    if (!confirmImport) return;

    this.recipeService.importRecipes().subscribe({
      next: () => {
        alert('Recipes imported successfully');

        // 🔥 THIS LINE
        window.location.reload();
      },
      error: err => {
        console.error(err);
        alert('Import failed');
      }
    });
  }
}

function describe(result: ExportResult | null): string {
  const recipes = result?.recipes === 1 ? '1 recipe' : `${result?.recipes} recipes`;
  switch (result?.backup) {
    case 'sent': return `${recipes} backed up to GitHub.`;
    case 'unchanged': return 'Already backed up. Nothing has changed since the last time.';
    case 'failed': return `${recipes} saved on your Mac, but not sent to GitHub.\n\n${result.problem}\n\nThe next Export will send everything.`;
    case 'off': return `${recipes} saved on your Mac only. To send them to GitHub too, open the app with Start Cooking.`;
    default: return 'Recipes exported successfully';
  }
}
