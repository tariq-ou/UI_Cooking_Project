/** For recipes that have not been cooked yet, whatever kind of dish they are. */
export const ON_THE_MENU = 'On the menu';

/** The choices a recipe can be sorted by. The API keeps the same lists in RecipeCategories.cs, so change both together. */
export const RECIPE_TYPES = [
  ON_THE_MENU, 'Main', 'Breakfast & lunch', 'Side', 'Starter & snack', 'Salad', 'Soup', 'Pasta', 'Noodles', 'Bread', 'Dessert & baking'
];

export const MADE_WITH = ['Chicken', 'Beef', 'Lamb', 'Pork', 'Fish & seafood', 'Vegetarian'];

const NAMES: Record<string, string> = {
  'Main': 'Mains',
  'Breakfast & lunch': 'Breakfast',
  'Side': 'Sides',
  'Starter & snack': 'Snacks',
  'Salad': 'Salads',
  'Soup': 'Soups',
  'Dessert & baking': 'Desserts',
};

/** A short name for a type, to fit on a sign or a note. */
export function typeName(type: string): string {
  return NAMES[type] ?? type;
}

/** Adds the choice, or removes it if it was already chosen. Keeps the order of the list. */
export function toggleChoice(all: string[], chosen: string[], choice: string): string[] {
  return all.filter(each => chosen.includes(each) !== (each === choice));
}
