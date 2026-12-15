import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { toPng } from 'html-to-image';
import { download, PlanStore } from './store';
import { flatten, parse, Rel } from './plan';
import { Editor } from './editor/editor';
import { Psp } from './psp/psp';
import { Gantt } from './gantt/gantt';
import { Ask } from './ask/ask';
import { AskDialog } from './ask/ask-dialog';
import { watchForUpdates } from './version';

// Layout: Seitenleiste | Trennleiste | Zeichenfläche (Strukturplan oder Gantt)
@Component({
  selector: 'app-root',
  imports: [Editor, Psp, Gantt, AskDialog],
  templateUrl: './app.html',
  host: { '(window:keydown)': 'onKey($event)' },
})
export class App {
  readonly store = inject(PlanStore);
  private readonly ask = inject(Ask);
  readonly dragging = signal(false);
  private readonly out = viewChild.required<ElementRef<HTMLElement>>('out');

  // Leiste zum Verknüpfen: Namen der zwei ausgewählten Punkte, Beziehung wählbar
  readonly rel = signal<Rel>('EA');
  readonly rels: { v: Rel; label: string }[] = [
    { v: 'EA', label: 'startet nach dem Ende von' },
    { v: 'AA', label: 'startet zusammen mit' },
    { v: 'EE', label: 'endet zusammen mit' },
    { v: 'AE', label: 'endet, wenn anfängt:' },
  ];
  readonly selNodes = computed(() => {
    const rows = flatten(parse(this.store.text()));
    return this.store.sel().map((c) => ({ code: c, name: rows.find((r) => r.code === c)?.name ?? '?' }));
  });

  constructor() {
    this.store.openSharedLink();
    // Link in einen Tab eingefügt, in dem die App schon offen ist: dann ändert sich nur der #-Teil
    window.addEventListener('hashchange', () => this.store.openSharedLink());
    watchForUpdates();
  }

  // Strg+Z = rückgängig, Strg+Y / Strg+Shift+Z = wiederholen – überall, auch im Textfeld.
  // Ausnahme: Kasten-Text und Dialogfelder, dort gilt das eigene Rückgängig des Feldes.
  onKey(e: KeyboardEvent) {
    const k = e.key.toLowerCase(),
      t = e.target as HTMLElement;
    if (!(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y')) return;
    if (t.isContentEditable || t.tagName === 'INPUT' || t.closest('dialog')) return;
    e.preventDefault();
    if (k === 'y' || e.shiftKey) this.store.redo();
    else this.store.undo();
  }

  // Trennleiste: Eingabebereich per Ziehen breiter/schmaler machen (min/max-width begrenzt per CSS)
  startDrag(e: MouseEvent) {
    e.preventDefault(); // kein Text markieren beim Ziehen
    this.dragging.set(true);
    const move = (ev: MouseEvent) => this.store.width.set(Math.round(ev.clientX));
    window.addEventListener('mousemove', move);
    window.addEventListener(
      'mouseup',
      () => {
        window.removeEventListener('mousemove', move);
        this.dragging.set(false);
      },
      { once: true },
    );
  }

  // ganze Zeichnung (auch den weggescrollten Teil) als PNG herunterladen
  async saveImage() {
    const out = this.out().nativeElement,
      el = out.querySelector<HTMLElement>('[data-export]')!;
    try {
      const url = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: getComputedStyle(out).backgroundColor,
        width: el.scrollWidth,
        height: el.scrollHeight,
        filter: (node) => !(node as HTMLElement).classList?.contains('no-export'),
      });
      download(url, this.store.view() === 'gantt' ? 'gantt.png' : 'projektstrukturplan.png');
    } catch (err) {
      this.ask.info('Bild konnte nicht erstellt werden', String(err));
    }
  }
}
