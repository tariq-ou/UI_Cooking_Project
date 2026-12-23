import { parseSteps } from './step-parser';

const MARK = { heading: '# ', step: '', bullet: '• ' };
const read = (...lines: string[]) => parseSteps(lines.join('\n')).map(line => MARK[line.type] + line.text);

describe('parseSteps', () => {
  it('should read plain lines as steps, skipping empty ones', () => {
    expect(read('Heat the oil', '', ' add the eggs\r', '***')).toEqual(['Heat the oil', 'Add the eggs']);
  });

  it('should read headings, numbered steps and bullets', () => {
    expect(read('For the sauce:', '1. Heat the oil.', '2) Add garlic.', 'To serve', '1. Top with:', '• parsley', '- lemon'))
      .toEqual(['# For the sauce', 'Heat the oil.', 'Add garlic.', '# To serve', 'Top with:', '• Parsley', '• Lemon']);
  });

  it('should read "Step 1" above its instruction as a heading', () => {
    expect(read('Step 1', 'Heat the oil.', 'STEP 2:', 'Fry.', 'Step 3: Rest', 'Leave it alone.'))
      .toEqual(['# Step 1', 'Heat the oil.', '# STEP 2', 'Fry.', '# Step 3: Rest', 'Leave it alone.']);
  });

  it('should read "Step 1: Mix" as a step when the next step follows straight away', () => {
    expect(read('Step 1: Mix', 'Step 2 - Bake', 'Step 3. Eat')).toEqual(['Mix', 'Bake', 'Eat']);
  });

  it('should read a full sentence after "Step 1:" as a step', () => {
    expect(read('Step 1: Heat the oil.', 'Keep it hot.')).toEqual(['Heat the oil.', 'Keep it hot.']);
  });

  it('should join numbers copied onto their own line to their step', () => {
    expect(read('Method', '1', 'Heat the oil.', '2.', '', 'Fry.')).toEqual(['# Method', 'Heat the oil.', 'Fry.']);
  });

  it('should read "Step 1: Mix together:" above bullets as a step, but a title above bullets as a heading', () => {
    expect(read('Step 1: Mix together:', '• salt', 'Step 2: Bake.')).toEqual(['Mix together:', '• Salt', 'Bake.']);
    expect(read('Step 1:', '• Mix', 'Step 2: The dough', '• Knead')).toEqual(['# Step 1', 'Mix', '# Step 2: The dough', 'Knead']);
  });

  it('should drop every mark around a typed number', () => {
    expect(read('Method', '1.) Heat', '(2) Fry', '3.)', 'Eat')).toEqual(['# Method', 'Heat', 'Fry', 'Eat']);
  });

  it('should not read a line that introduces bullets, or a numbered one, as a heading', () => {
    expect(read('Mix together:', '• salt', '3. Add in order:', 'Oil')).toEqual(['Mix together:', '• Salt', 'Add in order:', 'Oil']);
  });

  it('should not read long lines, sentences or the last line as a heading', () => {
    const long = 'While that is cooking, take a second pan and get all of these ready:';
    expect(read(long, 'Oil', 'Heat it.', '1. Fry', 'Serve with:')).toEqual([long, 'Oil', 'Heat it.', 'Fry', 'Serve with:']);
  });

  it('should read a list of only bullets as steps', () => {
    expect(read('Method:', '• Heat', '• Fry')).toEqual(['Method:', '• Heat', '• Fry']);
    expect(read('• Heat', '• Fry')).toEqual(['Heat', 'Fry']);
  });

  it('should keep amounts at the start of a step', () => {
    expect(read('1.5 cups of water go in', '2 eggs go in', '3.Heat')).toEqual(['1.5 cups of water go in', '2 eggs go in', 'Heat']);
  });
});
