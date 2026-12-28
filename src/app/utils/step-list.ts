import { capitalise } from './tools';

export interface RecipeStep {
  text: string;
  details: string[];
}

export interface StepSection {
  /** Empty for steps listed before any heading. */
  title: string;
  steps: RecipeStep[];
}

export type StepLineType = 'heading' | 'step' | 'bullet';

/** One line of a recipe's steps, without the symbols that mark its type when saved. */
export interface StepLine {
  type: StepLineType;
  text: string;
}

const HEADING_DASHES = /\s*-{3,}$/;
/** "Step 1", "Step 2:" or "Step 3: Rest", but not "Step 1 is the hardest part". */
const STEP_HEADING = /^steps?\s*\d+\s*(:.*)?$/i;
const TYPED_BULLET = /^(•|→|\*(?=\s))\s*/;
const TYPED_NUMBER = /^\d+\.\s+/;

/** Reads saved steps, using the headings, bullets and numbers people type themselves. */
export function readSteps(saved: string[]): StepLine[] {
  return withoutLooseBullets(saved.map(line => line.trim()).map((line): StepLine => {
    if (HEADING_DASHES.test(line) || STEP_HEADING.test(line)) {
      return { type: 'heading', text: line.replace(HEADING_DASHES, '').replace(/:$/, '') };
    }
    return TYPED_BULLET.test(line)
      ? { type: 'bullet', text: line.replace(TYPED_BULLET, '') }
      : { type: 'step', text: line.replace(TYPED_NUMBER, '') };
  }));
}

/** Turns lines into the saved format, so that readSteps gives the same types back. Empty lines are left out. */
export function writeSteps(lines: StepLine[]): string[] {
  return lines.flatMap(({ type, text }) => {
    const plain = text.replace(/\s*\n\s*/g, ' ').trim().replace(HEADING_DASHES, '');
    if (type === 'heading') return [`${plain}---`];

    const body = plain.replace(TYPED_BULLET, '');
    if (body === '') return [];
    if (type === 'bullet') return [`• ${body}`];
    // "Step 3: Rest" would be read back as a heading.
    return [STEP_HEADING.test(body) ? body.replace(/^[^:]*:\s*(?=\S)/, '').replace(/^(steps?\s*\d+)\s*:?$/i, '$1.') : body];
  });
}

/** A bullet belongs to the step above it. Without one, directly under a heading, it is a step itself. */
export function withoutLooseBullets(lines: StepLine[]): StepLine[] {
  let hasStepAbove = false;
  return lines.map(line => {
    if (line.type !== 'bullet') hasStepAbove = line.type === 'step';
    return line.type === 'bullet' && !hasStepAbove ? { ...line, type: 'step' } : line;
  });
}

/**
 * Moves a line to another place in the list. A step takes its bullets along, and neither a step nor a heading
 * lands between another step and its bullets, but below them.
 */
export function moveLine(lines: StepLine[], from: number, to: number): StepLine[] {
  const { type } = lines[from];
  let end = from + 1;
  while (type === 'step' && lines[end]?.type === 'bullet') end++;

  // The line to land in front of
  let before = to > from ? to + 1 : to;
  if (before >= from && before <= end) return lines;
  while (type !== 'bullet' && lines[before]?.type === 'bullet') before++;

  const moved = lines.slice(from, end);
  const isMoved = (line: StepLine) => moved.includes(line);
  return [
    ...lines.slice(0, before).filter(line => !isMoved(line)),
    ...moved,
    ...lines.slice(before).filter(line => !isMoved(line)),
  ];
}

/** Moves a line to the next place up (-1) or down (1) that changes the order and lets a bullet stay a bullet. */
export function moveLineBy(lines: StepLine[], from: number, by: 1 | -1): StepLine[] {
  for (let to = from + by; to >= 0 && to < lines.length; to += by) {
    const moved = moveLine(lines, from, to);
    const changed = moved.some((line, i) => line !== lines[i]);
    if (changed && withoutLooseBullets(moved).every((line, i) => line.type === moved[i].type)) return moved;
  }
  return lines;
}

/** Arranges saved steps for reading. */
export function toStepSections(saved: string[]): StepSection[] {
  const sections: StepSection[] = [];

  for (const line of readSteps(saved)) {
    const text = capitalise(line.text);
    if (line.type === 'heading') {
      sections.push({ title: text, steps: [] });
      continue;
    }

    if (sections.length === 0) sections.push({ title: '', steps: [] });
    const steps = sections[sections.length - 1].steps;
    if (line.type === 'bullet') steps[steps.length - 1].details.push(text);
    else steps.push({ text, details: [] });
  }

  return sections;
}
