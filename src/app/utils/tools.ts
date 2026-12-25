import { environment } from '../environments/environment';

/** What the API saves for a recipe that was added without a photo. */
const NO_PHOTO = '/images/placeHolder.jpg';
/** The drawings in public/assets/no-photo, numbered from 1. */
const DRAWINGS = 16;

export function buildImageUrl(path: string): string {
  return environment.apiUrl + path;
}

export function hasPhoto(recipe: { imagePath?: string }): boolean {
  return !!recipe.imagePath && recipe.imagePath !== NO_PHOTO;
}

/**
 * The recipe's photo, or one of the drawings until it has one. A recipe always gets the same drawing.
 * Steps of 7 mix them up, and 16 recipes added in a row still all get a different one.
 */
export function recipePhotoUrl(recipe: { id?: number; imagePath?: string }): string {
  if (hasPhoto(recipe)) return buildImageUrl(recipe.imagePath!);
  return `/assets/no-photo/${(recipe.id ?? 0) * 7 % DRAWINGS + 1}.svg`;
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
