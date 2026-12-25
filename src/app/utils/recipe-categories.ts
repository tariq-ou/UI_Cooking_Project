/** The choices a recipe can be sorted by. The API keeps the same lists in RecipeCategories.cs, so change both together. */
export const RECIPE_TYPES = [
  'Main', 'Lunch', 'Side', 'Starter & snack', 'Breakfast', 'Soup', 'Salad', 'Bread', 'Dessert & baking'
];

export const MADE_WITH = ['Chicken', 'Beef', 'Lamb', 'Pork', 'Fish & seafood', 'Vegetarian'];

/** Adds the choice, or removes it if it was already chosen. Keeps the order of the list. */
export function toggleChoice(all: string[], chosen: string[], choice: string): string[] {
  return all.filter(each => chosen.includes(each) !== (each === choice));
}
