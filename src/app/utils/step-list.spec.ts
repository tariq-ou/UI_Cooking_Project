import { readSteps, StepLine, toStepSections, writeSteps } from './step-list';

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
