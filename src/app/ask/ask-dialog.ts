import { Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { Ask, AskOpen } from './ask';

// Zeigt die offene Frage aus dem Ask-Dienst als modalen Dialog
@Component({
  selector: 'app-ask-dialog',
  templateUrl: './ask-dialog.html',
})
export class AskDialog {
  readonly ask = inject(Ask);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const d = this.dialog().nativeElement;
      if (this.ask.req()) {
        if (!d.open) d.showModal();
        // Eingabefeld markieren, sonst den Hauptknopf fokussieren
        setTimeout(() => {
          const f = d.querySelector<HTMLInputElement>('[data-ask-input]');
          if (f) f.select();
          else d.querySelector<HTMLButtonElement>('[data-ask-main]')?.focus();
        }); // nach dem Zeichnen des Inhalts
      } else if (d.open) d.close();
    });
  }

  pick(r: AskOpen, value: string) {
    const f = this.dialog().nativeElement.querySelector<HTMLInputElement>('[data-ask-input]');
    r.done(value, f?.value ?? '');
  }

  // Enter im einzeiligen Feld = Hauptknopf
  enter(e: Event, r: AskOpen) {
    e.preventDefault();
    this.pick(r, (r.buttons.find((b) => b.kind) ?? r.buttons.at(-1)!).value);
  }
}
