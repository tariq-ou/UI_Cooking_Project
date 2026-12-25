import { Recipe } from '../models/recipe.models';

export interface Effort {
  value: number;
  image: string;
  /** For screen readers only. On the page the slimes speak for themselves. */
  name: string;
  /** What to choose it for, shown when adding or editing a recipe. */
  guide: string;
}

/** How much work a recipe is, not how long it takes. The API accepts the same numbers in Recipe.cs. */
export const EFFORTS: Effort[] = [
  { value: 1, image: '/assets/effort/1.svg', name: 'Little work', guide: 'Not much to do, even if it simmers for hours' },
  { value: 2, image: '/assets/effort/2.svg', name: 'Some work', guide: 'A fair bit of chopping, or a few things on the go' },
  { value: 3, image: '/assets/effort/3.svg', name: 'A lot of work', guide: 'Lots of parts, or something new to you' },
];

export function effortOf(recipe: Pick<Recipe, 'effort'>): Effort | undefined {
  return EFFORTS.find(({ value }) => value === recipe.effort);
}

/** 45 is "45 min", and 105 is "1 h 45 min". Empty without a time. */
export function formatMinutes(total: number | null | undefined): string {
  if (!total) return '';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean).join(' ');
}

/** The two boxes on the form as one number, or null when both are empty. */
export function toMinutes(hours: number | null, minutes: number | null): number | null {
  return Math.round((hours ?? 0) * 60 + (minutes ?? 0)) || null;
}
