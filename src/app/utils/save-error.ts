import { HttpErrorResponse } from '@angular/common/http';

/** Explains why a recipe, or part of one, could not be saved, using the server's own reasons when it gives any. */
export function saveErrorMessage(error: HttpErrorResponse, what = 'recipe'): string {
  // No answer. The recipe can still have been saved, and adding it again would make a second one.
  if (what === 'recipe' && [0, 502, 503, 504].includes(error.status)) {
    return 'The recipe server did not answer, so your recipe may not have been saved. Look for it in your recipes before you try again.';
  }
  return `Your ${what} was not saved. ${reason(error)}`;
}

function reason(error: HttpErrorResponse): string {
  // The browser also reports 0 when the server crashes, so the message covers both.
  if (error.status === 0) return 'The recipe server is not running or hit a problem. Please try again.';
  if (error.status === 404) return 'This recipe no longer exists.';

  const refusals = Object.entries<string[]>(error.error?.errors ?? {})
    .flatMap(([field, reasons]) => reasons.map(reason => ingredientLabel(field) + reason));
  if (refusals.length > 0) return refusals.join(' ');

  return 'Something went wrong. Please try again.';
}

/** The server names an ingredient's field "Ingredients[0].Unit"; people count from 1. */
function ingredientLabel(field: string): string {
  const match = /^Ingredients\[(\d+)\]/.exec(field);
  return match ? `Ingredient ${Number(match[1]) + 1}: ` : '';
}
