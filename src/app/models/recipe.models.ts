export interface Ingredient {
  name: string;
  amount: number;
  unit: string;
}

export interface Recipe extends CreateRecipe {
  id?: number;
}
export interface CreateRecipe {
  name: string;
  ingredients: Ingredient[];
  steps: string[];
  imagePath?: string;
  servings: number;
  /** 1 to 5. Null or missing means not rated. */
  rating?: number | null;
  types?: string[];
  madeWith?: string[];
}
