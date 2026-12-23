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

const HEADING_DASHES = /\s*-{3,}$/;
/** "Step 1", "Step 2:" or "Step 3: Rest", but not "Step 1 is the hardest part". */
const STEP_HEADING = /^steps?\s*\d+\s*(:.*)?$/i;
const TYPED_BULLET = /^(•|→|\*(?=\s))\s*/;
const TYPED_NUMBER = /^\d+\.\s+/;

/** Arranges saved steps for reading, using the headings, bullets and numbers people type themselves. */
export function toStepSections(lines: string[]): StepSection[] {
  const sections: StepSection[] = [];
  /** The step that typed bullets belong to. Without one, bullets are steps themselves. */
  let parent: RecipeStep | null = null;

  for (const line of lines.map(text => text.trim())) {
    if (HEADING_DASHES.test(line) || STEP_HEADING.test(line)) {
      const title = line.replace(HEADING_DASHES, '').replace(/:$/, '');
      sections.push({ title: capitalise(title), steps: [] });
      parent = null;
      continue;
    }

    const isBullet = TYPED_BULLET.test(line);
    const text = capitalise(line.replace(isBullet ? TYPED_BULLET : TYPED_NUMBER, ''));
    if (isBullet && parent) {
      parent.details.push(text);
      continue;
    }

    if (sections.length === 0) sections.push({ title: '', steps: [] });
    const step: RecipeStep = { text, details: [] };
    sections[sections.length - 1].steps.push(step);
    if (!isBullet) parent = step;
  }

  return sections;
}
