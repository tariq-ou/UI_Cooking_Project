import { HttpErrorResponse } from '@angular/common/http';

/** Why a photo or page was not read, in words for the user. */
export function readErrorMessage(error: HttpErrorResponse, what: 'photo' | 'page'): string {
  if (error.status === 422 && error.error?.detail) return error.error.detail;
  if ([0, 502, 503, 504].includes(error.status)) return `The recipe server did not answer, so the ${what} was not read. Please try again.`;
  return `Something went wrong while reading the ${what}. Please try again.`;
}
