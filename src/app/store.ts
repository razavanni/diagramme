import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { editPlan, parse, PlanOp, Rel, SAMPLE, toData, toText } from './plan';
import { decodeShare, encodeShare } from './share';
import { Ask } from './ask/ask';

export type Show = {
  sum: boolean;
  ap: boolean;
  ms: boolean;
  person: boolean;
  crit: boolean;
  dep: boolean; // Abhängigkeitspfeile im Gantt
  load: boolean; // Auslastung je Person unter dem Gantt
};

const load = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    return false; // z. B. Speicher voll
  }
};
const loadShow = (): Partial<Show> => {
  try {
    return JSON.parse(load('psp-show') ?? '{}') || {};
  } catch {
    return {};
  }
};

// Gespeichertes Projekt; Ansicht/Anzeige-Einstellungen gelten für alle Projekte
export interface Project {
  id: string;
  name: string;
  updated: number; // Änderungsdatum (ms)
  text: string;
  start: string;
  workdays: boolean;
}

const loadProjects = (): Project[] => {
  try {
    const p = JSON.parse(load('psp-projects') ?? '[]');
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
};

// Vorschlag für den Projektnamen: Name des obersten Punkts
const rootName = (text: string) => parse(text)[0]?.name || '';

// Projektstart und Werktage aus JSON (alte Exporte: deutsche Schlüssel)
const settings = (data: any) => {
  const start = data.projectStart ?? data.projektstart,
    workdays = data.workdaysOnly ?? data.nurWerktage;
  return {
    start: /^\d{4}-\d{2}-\d{2}$/.test(start) ? (start as string) : undefined,
    workdays: typeof workdays === 'boolean' ? workdays : undefined,
  };
};

export const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 10);

export function download(href: string, name: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
}

// Tasten in direkt bearbeitbarem Text (PSP-Kasten, Gantt): Enter = übernehmen, Esc = verwerfen
export function editKey(e: KeyboardEvent, old: string) {
  const el = e.target as HTMLElement;
  if (e.key === 'Escape') el.textContent = old;
  if (e.key === 'Enter' || e.key === 'Escape') {
    e.preventDefault();
    el.blur();
  }
}

// Gemeinsamer Zustand aller Komponenten; wird im Browser gespeichert (localStorage)
@Injectable({ providedIn: 'root' })
export class PlanStore {
  readonly text = signal(load('psp-input') ?? SAMPLE);
  readonly start = signal(load('psp-start') || today);
  readonly view = signal<'psp' | 'gantt'>(load('psp-view') === 'gantt' ? 'gantt' : 'psp');
  // Ausrichtung des Strukturplans: oben→unten oder links→rechts (passt besser auf Hochformat-Seiten)
  readonly orient = signal<'tb' | 'lr'>(load('psp-orient') === 'lr' ? 'lr' : 'tb');
  readonly show = signal<Show>({
    sum: true,
    ap: true,
    ms: true,
    person: true,
    crit: true,
    dep: true,
    load: true,
    ...loadShow(),
  });
  // Dauern in Werktagen, Wochenenden verschwinden aus der Zeitachse
  readonly workdays = signal(load('psp-workdays') === 'true');
  // Gantt: Datumszeile und linke Spalten beim Scrollen stehen lassen
  readonly pin = signal(load('psp-pin') === 'true');
  readonly width = signal(+(load('psp-editor-width') ?? 340) || 340);
  // Auswahl zum Verknüpfen (PSP-Codes, höchstens zwei, ältere zuerst); Codes verschieben sich bei jeder
  // Textänderung, deshalb wird die Auswahl dann geleert
  readonly sel = signal<string[]>([]);
  private readonly clearSel = effect(() => {
    this.text();
    untracked(() => this.sel.set([]));
  });

  toggleSel(code: string) {
    this.sel.update((s) =>
      s.includes(code) ? s.filter((c) => c !== code) : [...s, code].slice(-2),
    );
  }

  // zweiter ausgewählter Punkt kommt nach dem ersten
  link(rel: Rel) {
    const [from, code] = this.sel();
    if (from && code) this.edit({ kind: 'link', code, from, rel });
  }

  // ---------- Projekte ----------
  // text/start/workdays sind die Arbeitskopie (psp-input usw., überlebt Neuladen auch ungespeichert);
  // psp-projects hält die gespeicherten Stände.
  // shortcut: zwei offene Tabs überschreiben sich die Projektliste, bei Bedarf "storage"-Event auswerten
  private readonly dialogs = inject(Ask);
  readonly projects = signal<Project[]>(loadProjects());
  readonly current = signal(load('psp-current') ?? '');
  readonly autosave = signal(load('psp-autosave') !== 'false');
  readonly project = computed(() => this.projects().find((p) => p.id === this.current()));
  readonly dirty = computed(() => {
    const p = this.project();
    return (
      !p || p.text !== this.text() || p.start !== this.start() || p.workdays !== this.workdays()
    );
  });

  constructor() {
    // erster Start mit Projekten: bisherige Eingabe wird das erste Projekt
    if (!this.project()) {
      const t = this.text();
      const p = this.record(rootName(t) || 'Mein Projekt', t, this.start(), this.workdays());
      this.projects.update((ps) => [...ps, p]);
      this.current.set(p.id);
    }
    let warned = false;
    effect(() => {
      if (!save('psp-projects', JSON.stringify(this.projects())) && !warned) {
        warned = true;
        this.dialogs.info(
          'Speichern fehlgeschlagen',
          'Der Browser-Speicher ist voll. Bitte alte Projekte löschen oder als JSON exportieren.',
        );
      }
      save('psp-current', this.current());
      save('psp-autosave', String(this.autosave()));
    });
    effect(() => {
      if (this.autosave() && this.dirty()) untracked(() => this.saveProject());
    });
    effect(() => {
      save('psp-input', this.text());
      save('psp-start', this.start());
      save('psp-view', this.view());
      save('psp-orient', this.orient());
      save('psp-show', JSON.stringify(this.show()));
      save('psp-workdays', String(this.workdays()));
      save('psp-pin', String(this.pin()));
      save('psp-editor-width', String(this.width()));
    });
    effect(() => {
      const t = this.text();
      untracked(() => this.track(t));
    });
  }

  private record(name: string, text: string, start: string, workdays: boolean): Project {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return { id, name, updated: Date.now(), text, start, workdays };
  }

  saveProject() {
    const [id, text, start, workdays] = [
      this.current(),
      this.text(),
      this.start(),
      this.workdays(),
    ];
    this.projects.update((ps) =>
      ps.map((p) => (p.id === id ? { ...p, text, start, workdays, updated: Date.now() } : p)),
    );
  }

  // Vor dem Wechsel: Änderungen sichern. Ohne Auto-Speichern fragen – true = weiter, false = Wechsel abbrechen.
  // Ohne Rückfrage synchron, damit der Wechsel sofort passiert (und in Tests ohne await prüfbar ist).
  private leave(): boolean | Promise<boolean> {
    if (!this.dirty()) return true;
    if (this.autosave()) {
      this.saveProject();
      return true;
    }
    return this.dialogs
      .open({
        title: 'Ungespeicherte Änderungen',
        text: `Änderungen an „${this.project()?.name}“ speichern?`,
        buttons: [
          { label: 'Abbrechen', value: 'cancel' },
          { label: 'Verwerfen', value: 'discard' },
          { label: 'Speichern', value: 'save', kind: 'primary' },
        ],
      })
      .then(({ value }) => {
        if (value === 'save') this.saveProject();
        return value === 'save' || value === 'discard';
      });
  }

  // Projekt öffnen; jedes Projekt behält seinen eigenen Rückgängig-Verlauf.
  // shortcut: Verlauf nur im Speicher (nach Neuladen leer), gespeichert sprengt er schnell die ~5 MB von localStorage
  open(id: string, ask = true) {
    const p = this.projects().find((x) => x.id === id);
    if (!p || id === this.current()) return;
    const ok = ask ? this.leave() : true;
    if (ok instanceof Promise) ok.then((go) => go && this.open(id, false));
    else if (ok) this.switchTo(p);
  }

  private switchTo(p: Project) {
    const id = p.id;
    this.histories.set(this.current(), { past: this.past, future: this.future });
    ({ past: this.past, future: this.future } = this.histories.get(id) ?? { past: [], future: [] });
    this.last = p.text; // der Wechsel selbst ist kein Rückgängig-Schritt
    this.lastAt = 0;
    this.stepBefore = this.stepAfter = this.restoring = false;
    this.current.set(id);
    this.text.set(p.text);
    this.start.set(p.start);
    this.workdays.set(p.workdays);
    this.canUndo.set(this.past.length > 0);
    this.canRedo.set(this.future.length > 0);
  }

  private histories = new Map<string, { past: string[]; future: string[] }>();

  addProject(name: string, text = name, start = today, workdays = this.workdays()) {
    const p = this.record(name, text, start, workdays);
    const ok = this.leave(); // erst fragen, dann anlegen – bei Abbrechen bleibt nichts zurück
    if (ok instanceof Promise) ok.then((go) => go && this.insert(p));
    else if (ok) this.insert(p);
  }

  private insert(p: Project) {
    this.projects.update((ps) => [...ps, p]);
    this.switchTo(p);
  }

  rename(id: string, name: string) {
    this.projects.update((ps) => ps.map((p) => (p.id === id ? { ...p, name } : p)));
  }

  remove(id: string) {
    if (id === this.current()) {
      const rest = this.projects().filter((p) => p.id !== id);
      const other = rest.sort((a, b) => b.updated - a.updated)[0];
      if (other) this.open(other.id, false);
      else this.insert(this.record('Neues Projekt', 'Neues Projekt', today, this.workdays()));
    }
    this.histories.delete(id);
    this.projects.update((ps) => ps.filter((p) => p.id !== id));
  }

  // Plan aus einem Link als neues Projekt anlegen; wirft bei ungültigem Inhalt
  importProject(data: any) {
    const text = toText(data?.plan),
      s = settings(data);
    this.addProject(rootName(text) || 'Geteiltes Projekt', text, s.start, s.workdays ?? false);
  }

  // ---------- Rückgängig / Wiederholen (nur der Plan-Text) ----------
  // Jede Änderung von `text` landet im Verlauf. Schnelle Folgeänderungen (Tippen, Balken ziehen)
  // werden zu einem Schritt zusammengefasst; Änderungen im Plan sind immer ein eigener Schritt.
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  private past: string[] = [];
  private future: string[] = [];
  private last = this.text();
  private lastAt = 0;
  private stepBefore = false; // nächste Änderung beginnt sicher einen neuen Schritt
  private stepAfter = false; // und die danach auch
  private restoring = false;

  private track(t: string) {
    if (t === this.last) return;
    const now = Date.now();
    if (this.restoring) this.restoring = false;
    else {
      if (this.stepBefore || now - this.lastAt > 800) this.past.push(this.last);
      if (this.past.length > 200) this.past.shift();
      this.future = [];
    }
    this.lastAt = this.stepAfter ? 0 : now;
    this.stepBefore = this.stepAfter = false;
    this.last = t;
    this.canUndo.set(this.past.length > 0);
    this.canRedo.set(this.future.length > 0);
  }

  // Beginn eines Zieh-Vorgangs o. Ä.: alles bis zur nächsten Pause ist ein Schritt
  checkpoint() {
    this.stepBefore = true;
  }

  undo() {
    this.restore(this.past, this.future);
  }

  redo() {
    this.restore(this.future, this.past);
  }

  private restore(from: string[], to: string[]) {
    const t = from.pop();
    if (t === undefined) return;
    to.push(this.text());
    this.restoring = true;
    this.stepAfter = true; // danach Getipptes nicht an die wiederhergestellte Fassung anhängen
    this.text.set(t);
  }

  // Änderung aus dem Plan (Umbenennen, Anlegen, Verschieben …) – immer ein eigener Schritt
  edit(op: PlanOp) {
    try {
      const t = editPlan(this.text(), op);
      this.stepBefore = this.stepAfter = true;
      this.text.set(t);
    } catch (err) {
      this.dialogs.info('Änderung nicht möglich', (err as Error).message);
    }
  }

  // Direkt im Plan geänderter Text (contenteditable). Leerer Name wird verworfen, leerer Verantwortlicher entfernt.
  commitText(el: HTMLElement, code: string, key: 'name' | 'person', old: string) {
    const v = (el.textContent ?? '').trim();
    if (v === old) return;
    if (key === 'name' && !v) {
      el.textContent = old; // Name ist Pflicht
      return;
    }
    this.edit({ kind: 'update', code, fields: { [key]: v || undefined } });
  }

  // Inhalt für JSON-Export und Link
  data() {
    return {
      projectStart: this.start(),
      workdaysOnly: this.workdays(),
      plan: parse(this.text()).map(toData),
    };
  }

  // Übernimmt Daten aus Datei oder Link. Wirft bei ungültigem Inhalt; false = Nutzer hat abgebrochen.
  async applyData(data: any, question: string): Promise<boolean> {
    const text = toText(data?.plan); // prüft die Struktur
    const cur = this.text();
    if (cur.trim() && cur !== SAMPLE && cur !== text)
      if (!(await this.dialogs.confirm('Plan ersetzen?', question, 'Ersetzen'))) return false;
    this.text.set(text);
    const { start, workdays } = settings(data);
    if (start) this.start.set(start);
    if (workdays != null) this.workdays.set(workdays);
    return true;
  }

  async shareUrl() {
    return location.origin + location.pathname + '#plan=' + (await encodeShare(this.data()));
  }

  // Beim Start: geteilten Link immer als neues Projekt öffnen, danach den #-Teil wieder entfernen
  async openSharedLink() {
    const code = location.hash.match(/^#plan=(.+)$/)?.[1];
    if (!code) return;
    history.replaceState(null, '', location.pathname + location.search);
    try {
      this.importProject(await decodeShare(code));
    } catch {
      this.dialogs.info('Link ungültig', 'Der geteilte Link ist ungültig oder unvollständig.');
    }
  }
}
