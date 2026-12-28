export interface Ingredient {
  name: string;
  amount: number;
  unit: string;
}

export interface Recipe extends CreateRecipe {
  id?: number;
  /** The cook's own. They are saved apart from the rest of the recipe. */
  notes?: string | null;
}
export interface CreateRecipe {
  name: string;
  ingredients: Ingredient[];
  steps: string[];
  imagePath?: string;
  servings: number;
  /** 1 to 5. Null or missing means not rated. */
  rating?: number | null;
  /** From start to finish, including any waiting. */
  totalMinutes?: number | null;
  /** 1 to 3, for how much work it is. Null or missing means not chosen. */
  effort?: number | null;
  /** The web page it came from. */
  sourceUrl?: string | null;
  types?: string[];
  madeWith?: string[];
}

/** A recipe read from photos, to be checked before it is saved. */
export interface ReadRecipe {
  name: string;
  /** As printed, such as "Serves 8–10". */
  servings: string;
  /** As printed, such as "Prep 15 mins, cook 1 hour". Missing from an older server. */
  time?: string;
  ingredients: ReadLine[];
  steps: ReadLine[];
  /** The photos as addresses every browser can show. */
  photos: string[];
}

export interface ReadLine {
  text: string;
  heading: boolean;
  unclear: boolean;
}

export interface ExportResult {
  recipes: number;
  /** Whether they reached GitHub. Off when the app was not started with Start Cooking. */
  backup: 'sent' | 'unchanged' | 'failed' | 'off';
  problem: string | null;
}
