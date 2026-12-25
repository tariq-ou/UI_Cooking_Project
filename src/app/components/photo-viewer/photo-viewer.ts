import { Component, ElementRef, input, signal, viewChild } from '@angular/core';

/** Shows the photos a recipe was read from: beside the form if there is room, or else behind a button that stays in view. */
@Component({
  selector: 'app-photo-viewer',
  templateUrl: './photo-viewer.html',
  styleUrl: './photo-viewer.css',
})
export class PhotoViewer {
  photos = input.required<string[]>();
  protected enlarged = signal(false);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected open() {
    this.dialog().nativeElement.showModal();
  }
}
