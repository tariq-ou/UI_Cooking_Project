import {Component, EventEmitter, Input, OnChanges, Output} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {readSteps, StepLine, StepLineType, withoutLooseBullets, writeSteps} from '../../../utils/step-list';
import {parseSteps} from '../../../utils/step-parser';
import {hasFraction} from '../../../utils/amounts';
import {ReadLine} from '../../../models/recipe.models';

@Component({
  standalone: true,
  selector: 'app-steps-form',
  imports: [
    FormsModule,
    CommonModule
  ],
  templateUrl: './step-form.html',
  styleUrl: './step-form.css',
})
export class StepsForm implements OnChanges {
  /** Steps in their saved format. */
  @Input() steps: string[] = [];
  @Output() stepsChange = new EventEmitter<string[]>();

  lines: StepLine[] = [];

  /** Text in the paste box that isn't in the list yet. */
  pasted = '';

  private lastSent?: string[];

  /** Lines from a photo that may have been misread, until someone edits or ticks them. */
  private unclear = new Set<StepLine>();

  ngOnChanges() {
    // Our own changes come back through the input. Reading them again would disturb what is being typed.
    if (this.steps !== this.lastSent) this.lines = readSteps(this.steps);
  }

  /** Moves the pasted lines into the list. Returns whether there were any. */
  addPasted(): boolean {
    const parsed = parseSteps(this.pasted);
    this.pasted = '';
    if (parsed.length === 0) return false;

    this.lines.push(...parsed);
    this.sendChanges();
    return true;
  }

  /** Adds lines read from a photo. */
  addRead(lines: ReadLine[], checkFractions = true) {
    for (const { text, heading, unclear } of lines) {
      const line: StepLine = { type: heading ? 'heading' : 'step', text };
      this.lines.push(line);
      if (unclear || (checkFractions && hasFraction(text))) this.unclear.add(line);
    }
    this.sendChanges();
  }

  isUnclear(line: StepLine): boolean {
    return this.unclear.has(line);
  }

  markChecked(line: StepLine) {
    this.unclear.delete(line);
  }

  addStep() {
    this.lines.push({ type: 'step', text: '' });
  }

  removeLine(index: number) {
    this.lines.splice(index, 1);
    this.tidyBullets();
    this.sendChanges();
  }

  changeType(line: StepLine, type: StepLineType) {
    line.type = type;
    this.tidyBullets();
    this.sendChanges();
  }

  /** Changes the lines themselves, as a copy would lose its mark. */
  private tidyBullets() {
    withoutLooseBullets(this.lines).forEach(({ type }, i) => this.lines[i].type = type);
  }

  sendChanges() {
    this.lastSent = this.steps = writeSteps(this.lines);
    this.stepsChange.emit(this.steps);
  }

  /** The number the recipe page gives a step. Numbering restarts under each heading. */
  stepNumber(index: number): number {
    const heading = this.lines.slice(0, index).map(line => line.type).lastIndexOf('heading');
    return this.lines.slice(heading + 1, index + 1).filter(line => line.type === 'step').length;
  }

  /** Bullets need a step above them. */
  canBeBullet(index: number): boolean {
    return this.stepNumber(index - 1) > 0 && this.lines[index - 1].type !== 'heading';
  }

  /** Enough rows to show the text, in browsers that can't fit the box to it. */
  rowsFor(text: string): number {
    return Math.max(1, Math.ceil(text.length / 48));
  }
}
