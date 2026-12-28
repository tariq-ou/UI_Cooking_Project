import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { finalize, timeout } from 'rxjs';

import { CookingApi } from '../../services/CookingApi/cookingapi';
import { saveErrorMessage } from '../../utils/save-error';

/** A sleeping Mac never answers, and the pop-up can't be closed while it waits. */
const LONGEST_WAIT = 15_000;

/** Typed but not saved, with the notes it was based on. */
interface Draft {
  text: string;
  previous: string;
}

/** The cook's own notes on a paper of their own. Tapping it opens a pop-up to change them. */
@Component({
  selector: 'app-recipe-notes',
  templateUrl: './recipe-notes.html',
  styleUrl: './recipe-notes.css',
})
export class RecipeNotes {
  private api = inject(CookingApi);

  recipeId = input.required<number>();
  recipeName = input.required<string>();
  notes = input<string | null>();
  editable = input(true);
  /** The notes as the server now has them. */
  notesChange = output<string | null>();

  /** Kept on the device, because a phone can close the app when you switch to another. */
  protected draft = linkedSignal(() => readDraft(this.recipeId()));
  protected hasUnsaved = computed(() => {
    const draft = this.draft();
    return draft !== null && draft.text.trim() !== (this.notes() ?? '');
  });
  protected saving = signal(false);
  protected error = signal('');
  /** What the notes say now, when they were changed somewhere else while the pop-up was open. */
  protected changedTo = signal<string | null>(null);

  private previous = '';
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private box = viewChild.required<ElementRef<HTMLTextAreaElement>>('box');

  constructor() {
    // The notes already say this. Kept any longer, it would look unsaved again after the next change somewhere else.
    effect(() => {
      if (this.draft() && !this.hasUnsaved()) this.setDraft(null);
    });
  }

  protected openFromPaper() {
    // Selecting the text, to copy it, also ends in a click.
    if (!getSelection()?.toString()) this.open();
  }

  protected open() {
    if (!this.editable()) return;

    const draft = this.hasUnsaved() ? this.draft() : null;
    this.previous = draft?.previous ?? this.notes() ?? '';
    this.error.set('');
    this.changedTo.set(null);
    this.dialog().nativeElement.showModal();

    const box = this.box().nativeElement;
    box.value = draft?.text ?? this.previous;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }

  protected keepDraft() {
    const text = this.box().nativeElement.value;
    this.setDraft(text.trim() === this.previous ? null : { text, previous: this.previous });
  }

  protected save() {
    const text = this.box().nativeElement.value.trim();
    if (text === this.previous) {
      this.finish();
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.api.changeNotes(this.recipeId(), text, this.previous)
      .pipe(timeout(LONGEST_WAIT), finalize(() => this.saving.set(false)))
      .subscribe({
        next: ({ notes }) => {
          this.notesChange.emit(notes);
          this.finish();
        },
        error: error => this.explain(error),
      });
  }

  /** Also when Escape is pressed. */
  protected cancel(event?: Event) {
    event?.preventDefault();
    if (this.saving()) return;

    const changed = this.box().nativeElement.value.trim() !== this.previous;
    if (!changed || confirm('Leave without saving your changes?')) this.finish();
  }

  /** The pop-up stays open, so that nothing typed is lost. */
  private explain(error: unknown) {
    console.error('Error saving notes:', error);
    if (error instanceof HttpErrorResponse && error.status === 409) {
      const now: string | null = error.error?.notes ?? null;
      this.previous = now ?? '';
      this.changedTo.set(now ?? '');
      this.keepDraft();
      this.notesChange.emit(now);
      this.error.set('Not saved yet, because these notes were changed somewhere else after you opened them. Save again to replace them with yours.');
      return;
    }
    const answer = error instanceof HttpErrorResponse ? error : new HttpErrorResponse({ status: 0 });
    this.error.set(saveErrorMessage(answer, 'note'));
  }

  private finish() {
    this.setDraft(null);
    this.dialog().nativeElement.close();
  }

  private setDraft(draft: Draft | null) {
    this.draft.set(draft);
    try {
      if (draft) localStorage.setItem(draftKey(this.recipeId()), JSON.stringify(draft));
      else localStorage.removeItem(draftKey(this.recipeId()));
    } catch (error) {
      console.error('Error keeping the unsaved notes on this device:', error);
    }
  }
}

function draftKey(recipeId: number): string {
  return `unsaved-notes-${recipeId}`;
}

function readDraft(recipeId: number): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(recipeId)) ?? 'null');
    return typeof draft?.text === 'string' && typeof draft.previous === 'string' ? draft : null;
  } catch {
    return null;
  }
}
