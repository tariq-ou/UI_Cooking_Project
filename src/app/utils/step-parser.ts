import { StepLine, withoutLooseBullets } from './step-list';
import { capitalise } from './tools';

/** Longer lines are taken as instructions, not headings. */
const LONGEST_HEADING = 60;

const BULLET = /^(?:[•▪◦‣·●→▢□☐]\s*|[*–-]\s+)/;
/** "1.", "2)", "3.)" or "(4)", but not the start of "1.5 cups". */
const NUMBER = /^\(?\d{1,2}[.)]+\s*(?!\d)/;
const FIRST_NUMBER = /^\(?1[.)]+\s*(?!\d)/;
/** "Step 1", "Step 2:", "Step 3 - Rest" or "Step 4. Rest". */
const STEP_LABEL = /^step\s*\d+\s*(?:$|[:.)–-]+\s*)/i;
const HEADING_DASHES = /\s*-{3,}$/;

/** Works out which lines of pasted text are headings, steps and bullets. A guess, for a person to check. */
export function parseSteps(text: string): StepLine[] {
  const lines = text
    // Some websites copy each number onto its own line, above its step.
    .replace(/^[^\S\n]*(\d{1,2})[.)]*[^\S\n]*\r?\n\s*(?=\S)/gm, '$1. ')
    .split(/\r?\n/)
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => /[\p{L}\p{N}]/u.test(line));

  return withoutLooseBullets(lines.map((line, i) => {
    const { type, text } = parseLine(line, lines[i + 1]);
    return { type, text: capitalise(text) };
  }));
}

function parseLine(line: string, next: string | undefined): StepLine {
  if (HEADING_DASHES.test(line)) return { type: 'heading', text: line.replace(HEADING_DASHES, '') };
  if (BULLET.test(line)) return { type: 'bullet', text: line.replace(BULLET, '') };
  if (NUMBER.test(line)) return { type: 'step', text: line.replace(NUMBER, '') };

  const introducesBullets = next !== undefined && line.endsWith(':') && BULLET.test(next);
  const canBeHeading = !introducesBullets && next !== undefined && line.length <= LONGEST_HEADING && !/[.!?,;]$/.test(line);
  if (STEP_LABEL.test(line)) {
    const instruction = line.replace(STEP_LABEL, '');
    // "Step 1: Mix" straight before "Step 2: Bake" is the step itself.
    const isHeading = instruction === '' || (canBeHeading && !STEP_LABEL.test(next));
    return isHeading ? { type: 'heading', text: line.replace(/\s*:$/, '') } : { type: 'step', text: instruction };
  }

  const isHeading = canBeHeading && (FIRST_NUMBER.test(next) || line.endsWith(':'));
  return isHeading ? { type: 'heading', text: line.replace(/\s*:$/, '') } : { type: 'step', text: line };
}
