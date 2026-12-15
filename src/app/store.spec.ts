import { TestBed } from '@angular/core/testing';
import { PlanStore } from './store';
import { Ask } from './ask/ask';

describe('PlanStore: Rückgängig/Wiederholen', () => {
  let store: PlanStore;
  const set = (t: string) => {
    store.text.set(t);
    TestBed.tick(); // Effekte laufen lassen
  };

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    store = TestBed.inject(PlanStore);
    set('A');
  });
  afterEach(() => vi.useRealTimers());

  it('fasst schnelles Tippen zu einem Schritt zusammen und trennt nach einer Pause', () => {
    vi.advanceTimersByTime(1000);
    set('AB');
    set('ABC'); // schnell hintereinander
    vi.advanceTimersByTime(1000);
    set('ABCD');
    store.undo();
    TestBed.tick();
    expect(store.text()).toBe('ABC');
    store.undo();
    TestBed.tick();
    expect(store.text()).toBe('A');
    store.redo();
    TestBed.tick();
    expect(store.text()).toBe('ABC');
    expect(store.canRedo()).toBe(true);
  });

  it('macht Änderungen im Plan einzeln rückgängig und verwirft Wiederholen nach neuer Änderung', () => {
    set('P\n\tX');
    vi.advanceTimersByTime(1000);
    store.edit({ kind: 'update', code: '1.1', fields: { name: 'Y' } });
    TestBed.tick();
    store.edit({ kind: 'update', code: '1.1', fields: { name: 'Z' } }); // sofort danach, trotzdem eigener Schritt
    TestBed.tick();
    store.undo();
    TestBed.tick();
    expect(store.text()).toBe('P\n\tY');
    set('P\n\tQ');
    expect(store.canRedo()).toBe(false);
    store.undo();
    TestBed.tick();
    expect(store.text()).toBe('P\n\tY');
  });
});

describe('PlanStore: Projekte', () => {
  let store: PlanStore;
  const set = (t: string) => {
    store.text.set(t);
    TestBed.tick();
  };
  const saved = () => JSON.parse(localStorage.getItem('psp-projects')!);

  beforeEach(() => localStorage.clear());

  it('übernimmt die bisherige Eingabe als erstes Projekt', () => {
    localStorage.setItem('psp-input', 'Altes Projekt\n\tA');
    store = TestBed.inject(PlanStore);
    TestBed.tick();
    expect(store.projects().map((p) => p.name)).toEqual(['Altes Projekt']);
    expect(saved()[0].text).toBe('Altes Projekt\n\tA');
    expect(localStorage.getItem('psp-input')).toBe('Altes Projekt\n\tA'); // alter Schlüssel bleibt
  });

  it('trennt Text und Rückgängig-Verlauf je Projekt', () => {
    store = TestBed.inject(PlanStore);
    set('Eins');
    const first = store.current();
    store.addProject('Zwei');
    TestBed.tick();
    expect(store.text()).toBe('Zwei');
    expect(store.canUndo()).toBe(false); // neuer Verlauf
    set('Zwei geändert');
    store.open(first);
    TestBed.tick();
    expect(store.text()).toBe('Eins');
    store.undo(); // Verlauf von Projekt 1, nicht von Projekt 2
    TestBed.tick();
    expect(store.text()).not.toContain('Zwei');
    expect(saved().find((p: any) => p.name === 'Zwei').text).toBe('Zwei geändert');
  });

  it('legt beim Öffnen eines Links immer ein neues Projekt an', () => {
    store = TestBed.inject(PlanStore);
    set('Mein Plan');
    store.importProject({ projectStart: '2026-01-05', plan: [{ name: 'Geteilt' }] });
    TestBed.tick();
    expect(store.projects().map((p) => p.name)).toEqual(['Projektleitung', 'Geteilt']); // 1. = Beispielplan
    expect(store.text()).toBe('Geteilt');
    expect(store.start()).toBe('2026-01-05');
    expect(saved()[0].text).toBe('Mein Plan');
  });

  it('speichert ohne Auto-Speichern erst auf Knopfdruck', () => {
    store = TestBed.inject(PlanStore);
    store.autosave.set(false);
    set('Entwurf');
    expect(store.dirty()).toBe(true);
    expect(saved()[0].text).not.toBe('Entwurf');
    store.saveProject();
    TestBed.tick();
    expect(saved()[0].text).toBe('Entwurf');
    expect(store.dirty()).toBe(false);
  });

  it('fragt ohne Auto-Speichern vor neuem Projekt: Abbrechen lässt alles, wie es ist', async () => {
    store = TestBed.inject(PlanStore);
    const ask = TestBed.inject(Ask);
    store.autosave.set(false);
    set('Entwurf');
    store.addProject('Neu');
    expect(ask.req()?.title).toBe('Ungespeicherte Änderungen');
    ask.req()!.done('cancel');
    await new Promise((r) => setTimeout(r));
    expect(store.projects().length).toBe(1);
    expect(store.text()).toBe('Entwurf');

    store.addProject('Neu');
    ask.req()!.done('save');
    await new Promise((r) => setTimeout(r));
    TestBed.tick();
    expect(store.text()).toBe('Neu');
    expect(saved()[0].text).toBe('Entwurf'); // vorher gespeichert
  });
});

describe('PlanStore: Auswahl verknüpfen', () => {
  it('hält höchstens zwei Punkte, verknüpft den zweiten nach dem ersten und leert die Auswahl', () => {
    localStorage.clear();
    const store = TestBed.inject(PlanStore);
    store.text.set('P\n\tA | 1d\n\tB | 1d');
    TestBed.tick();
    store.toggleSel('1');
    store.toggleSel('1.1');
    store.toggleSel('1.2');
    expect(store.sel()).toEqual(['1.1', '1.2']);
    store.link('AA');
    TestBed.tick();
    expect(store.text()).toBe('P\n\tA | 1d\n\tB | 1d | nach 1.1 AA');
    expect(store.sel()).toEqual([]);
  });
});
