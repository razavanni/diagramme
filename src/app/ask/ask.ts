import { Injectable, signal } from '@angular/core';

// Rückfragen im Stil der App statt alert/confirm/prompt des Browsers.
// Ein Dialog (AskDialog in app.html) zeigt die jeweils offene Frage.
export interface AskButton {
  label: string;
  value: string;
  kind?: 'primary' | 'danger';
}

export interface AskRequest {
  title: string;
  text?: string;
  input?: string; // Eingabefeld mit diesem Startwert
  multiline?: boolean;
  readonly?: boolean; // nur zum Markieren/Kopieren
  buttons: AskButton[];
}

export type AskOpen = AskRequest & { done: (value: string | null, input?: string) => void };

@Injectable({ providedIn: 'root' })
export class Ask {
  readonly req = signal<AskOpen | null>(null);

  // value = Wert des geklickten Knopfs, null = Esc/Schließen
  open(r: AskRequest): Promise<{ value: string | null; input: string }> {
    this.req()?.done(null); // eine noch offene Frage gilt als abgebrochen
    return new Promise((resolve) =>
      this.req.set({
        ...r,
        done: (value, input = '') => {
          this.req.set(null);
          resolve({ value, input });
        },
      }),
    );
  }

  async confirm(title: string, text: string, ok = 'OK', danger = false) {
    const { value } = await this.open({
      title,
      text,
      buttons: [
        { label: 'Abbrechen', value: 'no' },
        { label: ok, value: 'yes', kind: danger ? 'danger' : 'primary' },
      ],
    });
    return value === 'yes';
  }

  // null = abgebrochen; sonst der getrimmte Text (kann leer sein)
  async prompt(title: string, input = '', ok = 'OK', multiline = false) {
    const r = await this.open({
      title,
      input,
      multiline,
      buttons: [
        { label: 'Abbrechen', value: 'no' },
        { label: ok, value: 'yes', kind: 'primary' },
      ],
    });
    return r.value === 'yes' ? r.input.trim() : null;
  }

  async info(title: string, text: string, input?: string) {
    await this.open({
      title,
      text,
      input,
      readonly: input != null,
      multiline: (input?.length ?? 0) > 80,
      buttons: [{ label: 'OK', value: 'ok', kind: 'primary' }],
    });
  }
}
