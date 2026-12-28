import { readSteps, StepLine, toStepSections, writeSteps, moveLine, moveLineBy } from './step-list';

/** Each section as its title, then its steps, with any details in a list after their step. */
const shown = (...steps: string[]) =>
  toStepSections(steps).map(section => [
    section.title,
    ...section.steps.flatMap(step => step.details.length ? [step.text, step.details] : [step.text]),
  ]);

describe('toStepSections', () => {
  it('should keep plain steps in one section without a title', () => {
    expect(shown('Heat oil', ' add the eggs ')).toEqual([['', 'Heat oil', 'Add the eggs']]);
  });

  it('should turn lines ending in dashes into headings', () => {
    expect(shown('Heat oven', 'soak the bulgur------', 'Add water', 'Make filling (optional) ---', 'Mix')).toEqual([
      ['', 'Heat oven'],
      ['Soak the bulgur', 'Add water'],
      ['Make filling (optional)', 'Mix'],
    ]);
  });

  it.each([
    ['Step 1', 'Step 1'],
    ['Step 2:', 'Step 2'],
    ['Steps1:', 'Steps1'],
    ['step 3: Rest (15 minutes)', 'Step 3: Rest (15 minutes)'],
  ])('should turn "%s" into a heading', (line, title) => {
    expect(shown(line, 'Mix')).toEqual([[title, 'Mix']]);
  });

  it.each([
    'Step 1 is the hardest part',
    'Steps can be done ahead',
    'Rest 10--15 minutes',
    '1.5 cups of water go in',
    '*Optional* cheese',
  ])('should leave "%s" as a step', line => {
    expect(shown(line)).toEqual([['', line]]);
  });

  it('should put typed bullets under the step above', () => {
    expect(shown('In a bowl mix:', '•\tchicken', '* salt', '→ garlic', 'Fry')).toEqual([
      ['', 'In a bowl mix:', ['Chicken', 'Salt', 'Garlic'], 'Fry'],
    ]);
  });

  it('should treat bullets straight after a heading as steps', () => {
    expect(shown('Mix', 'Cook quinoa---', '•\tRinse', '•\tSimmer', 'Season:', '•\tsalt')).toEqual([
      ['', 'Mix'],
      ['Cook quinoa', 'Rinse', 'Simmer', 'Season:', ['Salt']],
    ]);
  });

  it('should drop typed numbers, because steps are numbered on the page', () => {
    expect(shown('1.\tSeparate the eggs', '2. Whisk', '•\tBy hand')).toEqual([
      ['', 'Separate the eggs', 'Whisk', ['By hand']],
    ]);
  });

  it('should start a new section at a line of only dashes', () => {
    expect(shown('Serve', '-----', 'Notes')).toEqual([['', 'Serve'], ['', 'Notes']]);
  });

  it('should show nothing for a recipe without steps', () => {
    expect(shown()).toEqual([]);
  });
});

describe('writeSteps', () => {
  it('should save headings and bullets so that they are read back the same', () => {
    const lines: StepLine[] = [
      { type: 'heading', text: 'For the sauce' },
      { type: 'step', text: 'Mix:' },
      { type: 'bullet', text: 'salt' },
    ];
    expect(writeSteps(lines)).toEqual(['For the sauce---', 'Mix:', '• salt']);
    expect(readSteps(writeSteps(lines))).toEqual(lines);
  });

  it.each([
    ['Step 3: Rest', 'Rest'],
    ['Step 3', 'Step 3.'],
    ['Step 3:', 'Step 3.'],
    ['* salt', 'salt'],
    ['Mix ---', 'Mix'],
    ['Mix\nwell', 'Mix well'],
  ])('should keep a step a step when its text is "%s"', (text, saved) => {
    expect(writeSteps([{ type: 'step', text }])).toEqual([saved]);
    expect(readSteps([saved])).toEqual([{ type: 'step', text: saved }]);
  });

  it('should leave out empty steps and bullets', () => {
    expect(writeSteps([{ type: 'step', text: ' ' }, { type: 'bullet', text: '' }])).toEqual([]);
  });
});

describe('moving lines', () => {
  // A: with bullets a and b, B, a heading, C: with a bullet c
  const saved = ['A', '• a', '• b', 'B', 'H---', 'C', '• c'];
  const order = (lines: StepLine[]) => lines.map(line => line.text).join(' ');
  const move = (from: number, to: number) => order(moveLine(readSteps(saved), from, to));
  const press = (from: number, by: 1 | -1) => order(moveLineBy(readSteps(saved), from, by));

  it('should take the bullets of a step along', () => {
    expect(move(0, 3)).toBe('B A a b H C c');
    expect(move(5, 0)).toBe('C c A a b B H');
    expect(move(0, 6)).toBe('B H C c A a b');
  });

  it('should leave a step where it is when dropped on its own bullets', () => {
    expect(move(0, 1)).toBe('A a b B H C c');
    expect(move(0, 2)).toBe('A a b B H C c');
  });

  it('should put steps and headings below the bullets they are dropped on', () => {
    expect(move(5, 1)).toBe('A a b C c B H');
    expect(move(4, 2)).toBe('A a b H B C c');
    expect(move(3, 1)).toBe('A a b B H C c');
  });

  it('should move a bullet or a heading on its own', () => {
    expect(move(1, 3)).toBe('A b B a H C c');
    expect(move(6, 1)).toBe('A c a b B H C');
    expect(move(4, 0)).toBe('H A a b B C c');
  });

  it('should pass over whole steps with the arrow keys', () => {
    expect(press(3, -1)).toBe('B A a b H C c');
    expect(press(0, 1)).toBe('B A a b H C c');
    expect(press(4, 1)).toBe('A a b B C c H');
    expect(press(5, -1)).toBe('A a b B C c H');
  });

  it('should pass over places where a bullet has no step above it', () => {
    expect(press(6, -1)).toBe('A a b B c H C');
    expect(order(moveLineBy(readSteps(['A', '• a', 'H---', 'C']), 1, 1))).toBe('A H C a');
    expect(press(1, -1)).toBe('A a b B H C c');
  });

  it('should stay at either end of the list', () => {
    expect(press(0, -1)).toBe('A a b B H C c');
    expect(press(5, 1)).toBe('A a b B H C c');
  });
});
