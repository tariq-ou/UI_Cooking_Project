import { MADE_WITH, toggleChoice } from './recipe-categories';

describe('toggleChoice', () => {
  it('should add a choice in the order of the list', () => {
    expect(toggleChoice(MADE_WITH, ['Pork'], 'Beef')).toEqual(['Beef', 'Pork']);
  });

  it('should remove a choice that was already chosen', () => {
    expect(toggleChoice(MADE_WITH, ['Beef', 'Pork'], 'Beef')).toEqual(['Pork']);
  });
});
