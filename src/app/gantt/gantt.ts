import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  addBar,
  calendar,
  editLine,
  flatten,
  parse,
  PlanNode,
  progress,
  schedule,
  workload,
} from '../plan';
import { editKey, PlanStore, today } from '../store';

const fmt = (d: Date) =>
  d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

// Pfeile Vorgänger -> Nachfolger ("nach"), nur zwischen sichtbaren Zeilen mit Balken.
// 1. Buchstabe der Beziehung = Ende/Anfang des Vorgängers, 2. = wo der Pfeil beim Nachfolger ankommt.
type Item = { r: PlanNode; m: number; x1: number; x2: number; kind: string | null; crit: boolean };
export function depArrows(items: Item[], RH: number) {
  const byCode = new Map(items.map((it) => [it.r.code, it]));
  // an der sichtbaren Kante andocken: Balken sind 2 px eingerückt, Meilenstein-Rauten 8 px breit
  const pad = (it: Item) => (it.kind === 'bar' ? 2 : it.kind === 'ms' ? -8 : 0);
  const L = (it: Item) => it.x1 + pad(it),
    R = (it: Item) => it.x2 - pad(it);
  return items.flatMap((t) =>
    !t.kind
      ? []
      : t.r.after.flatMap((tok) => {
          const [c, rel = 'EA'] = tok.split(' ');
          const p = byCode.get(c);
          if (!p?.kind) return [];
          const xa = rel[0] === 'E' ? R(p) : L(p),
            ya = p.m,
            yb = t.m;
          const toEnd = rel[1] === 'E',
            xb = toEnd ? R(t) : L(t);
          const dir = toEnd ? -1 : 1; // Pfeil zeigt nach rechts (Anfang) bzw. links (Ende)
          const gx = toEnd ? Math.max(xa, xb) + 8 : xa + (rel[0] === 'E' ? 6 : -6);
          // passt der Knick nicht vor das Ziel, zwischen den Zeilen herumführen
          const d =
            toEnd || gx <= xb - 6
              ? `M${xa} ${ya}H${gx}V${yb}H${xb}`
              : `M${xa} ${ya}H${gx}V${yb - (Math.sign(yb - ya) || 1) * (RH / 2)}H${xb - 8}V${yb}H${xb}`;
          const head = `${xb - 5 * dir},${yb - 4} ${xb},${yb} ${xb - 5 * dir},${yb + 4}`;
          return [{ d, head, crit: p.crit && t.crit }];
        }),
  );
}

// Gantt-Diagramm mit kritischem Pfad; Balken ziehen = verschieben, Ränder = Dauer
@Component({
  selector: 'app-gantt',
  imports: [NgTemplateOutlet],
  templateUrl: './gantt.html',
  host: { class: 'block' },
})
export class Gantt {
  readonly store = inject(PlanStore);
  readonly editKey = editKey;

  readonly chart = computed(() => {
    const all = flatten(parse(this.store.text()));
    try {
      schedule(all);
    } catch (err) {
      return { msg: '⚠ ' + (err as Error).message };
    }
    if (!all.length) return { msg: 'Noch keine Punkte eingetragen – links im Textfeld anfangen.' };
    const show = this.store.show(),
      workdays = this.store.workdays();
    const rows = all.filter((r) => show[r.children.length ? 'sum' : r.dur === 0 ? 'ms' : 'ap']);
    if (!rows.length)
      return { msg: 'Alle Zeilen sind ausgeblendet – mindestens einen Haken links setzen.' };
    // Zeitachse fürs ganze Projekt; gibt es Pakete ohne Dauer, eine Woche Platz dahinter zum Anlegen per Klick
    const end = Math.max(0, ...all.filter((r) => r.sched).map((r) => r.sched!.e));
    const hasEmpty = rows.some((r) => !r.sched && !r.children.length);
    const days = Math.max(end + (hasEmpty ? 7 : 0), end ? 1 : 14);
    // +1: Meilenstein am Projektende braucht ein Datum für Spalte "days"
    const cal = calendar(new Date((this.store.start() || today) + 'T00:00'), days + 1, workdays);
    const unit = workdays ? 'Werktage' : 'Tage';
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = '600 13px system-ui, sans-serif';
    const width = (t?: string) => (t ? ctx.measureText(t).width : 0);
    const IND = 14,
      DW = 26,
      RH = 30,
      LH = 26, // Zeilenhöhe der Auslastung
      HH = 54;
    const codeW = Math.max(...rows.map((r) => width(r.code))) + 20;
    const nameW = Math.max(...rows.map((r) => width(r.name) + r.depth! * IND)) + 24;
    const X0 = codeW + nameW,
      H = HH + rows.length * RH;
    const W =
      X0 + days * DW + (show.person ? Math.max(...rows.map((r) => width(r.person))) : 0) + 24;
    // Heute: Mitte der heutigen Spalte; im Werktage-Modus am Wochenende der Rand vor dem nächsten Werktag
    const now = new Date(today + 'T00:00').getTime();
    const ti = cal.findIndex((d) => d.getTime() >= now);
    const todayX =
      ti < 0 || ti >= days || (ti === 0 && cal[0].getTime() > now)
        ? null
        : X0 + ti * DW + (cal[ti].getTime() === now ? DW / 2 : 0);
    const items = rows.map((r, k) => {
      const y = HH + k * RH,
        sc = r.sched;
      const pr = progress(r);
      const x1 = sc ? X0 + sc.s * DW : 0,
        x2 = sc ? X0 + sc.e * DW : 0,
        n = sc ? sc.e - sc.s : 0,
        m = y + RH / 2;
      return {
        r,
        y,
        m,
        x1,
        x2,
        kind: !sc ? null : !n ? 'ms' : r.children.length ? 'sum' : 'bar',
        crit: show.crit && !!r.crit,
        early: !!r.early,
        // Rand: vor Vorgänger gelegt (orange); mit eigener Farbe zeigt ein roter Rand den kritischen Pfad
        stroke: r.early
          ? ' stroke-warn stroke-2'
          : r.color && show.crit && r.crit
            ? ' stroke-crit stroke-2'
            : '',
        pr,
        prW: pr == null ? 0 : ((x2 - x1 - 4) * pr) / 100, // erledigter Teil des Balkens
        sumPath: `M${x1} ${m - 5}H${x2}V${m + 6}l-5 -5H${x1 + 5}l-5 5Z`,
        msPoints: `${x1},${m - 8} ${x1 + 8},${m} ${x1},${m + 8} ${x1 - 8},${m}`,
        tip: !sc
          ? ''
          : `${r.name}: ${n ? `${fmt(cal[sc.s])} – ${fmt(cal[sc.e - 1])} (${n} ${unit})` : fmt(cal[sc.s])}${pr != null ? ` – ${pr} % erledigt` : ''}${r.crit ? ' – kritisch' : ''}${r.early ? ' – ⚠ früher, als die Vorgänger erlauben' : ''}`,
      };
    });
    return {
      W,
      H,
      HH,
      DW,
      RH,
      X0,
      codeW,
      IND,
      xEnd: X0 + days * DW,
      person: show.person,
      todayX,
      anyEarly: rows.some((r) => r.early),
      days: cal.slice(0, days).map((d, i) => ({
        x: X0 + i * DW,
        we: d.getDay() % 6 === 0,
        date: d.getDate(),
        wd: d.toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2),
        // neuer Monat/Woche: stärkere Linie (im Werktage-Modus fehlt evtl. der 1. des Monats)
        month:
          i === 0 || d.getMonth() !== cal[i - 1].getMonth()
            ? d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
            : '',
        week: i > 0 && d.getDay() === 1,
        today: d.getTime() === now,
      })),
      arrows: show.dep ? depArrows(items, RH) : [],
      // Auslastung: eine Zeile je Person, Zellen nur an Tagen mit Arbeit (ab 2 Paketen rot = überbucht)
      LH,
      load: (show.load ? workload(all, days) : []).map((p, k) => ({
        person: p.person,
        y: k * LH,
        cells: p.load.flatMap((n, i) =>
          n
            ? [
                {
                  x: X0 + i * DW,
                  n,
                  tip: `${p.person}: ${n} ${n > 1 ? 'Pakete gleichzeitig' : 'Paket'}`,
                },
              ]
            : [],
        ),
      })),
      rows: items,
    };
  });

  // Zeile ohne Balken: beim Darüberfahren erscheint ein + in der Spalte unter der Maus
  readonly hover = signal<{ code: string; col: number } | null>(null);

  // Mausposition in SVG-Koordinaten umrechnen (berücksichtigt viewBox-Ausschnitt und Scrollen)
  private colAt(e: MouseEvent, X0: number, DW: number) {
    const svg = (e.target as SVGElement).ownerSVGElement!;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return Math.max(0, Math.floor((p.x - X0) / DW));
  }

  hoverAt(e: MouseEvent, code: string, X0: number, DW: number) {
    const col = this.colAt(e, X0, DW),
      h = this.hover();
    if (h?.code !== code || h.col !== col) this.hover.set({ code, col });
  }

  // Klick bzw. Doppelklick: 1-Tages-Balken an dieser Stelle anlegen (ein Schritt für Strg+Z)
  newBar(e: MouseEvent, r: PlanNode, X0: number, DW: number) {
    this.store.checkpoint();
    this.store.text.set(addBar(this.store.text(), r.line, this.colAt(e, X0, DW)));
    this.hover.set(null);
  }

  // Strg/Umschalt+Klick wählt den Punkt zum Verknüpfen aus (statt zu ziehen)
  pick(e: MouseEvent, r: PlanNode) {
    if (!(e.ctrlKey || e.metaKey || e.shiftKey)) return false;
    e.preventDefault();
    this.store.toggleSel(r.code!);
    return true;
  }

  // Balken ziehen: "move" setzt "ab Tag N" – überallhin, auch vor Vorgänger (entfernt es, wenn der
  // Balken genau auf seinem Platz laut Abhängigkeiten landet), "size"/"left" ändern die Dauer am rechten/linken Rand. Der Text wird bei
  // jedem Spaltenwechsel neu geschrieben, dadurch rücken abhängige Pakete und der kritische Pfad live mit.
  dragBar(e: PointerEvent, r: PlanNode, mode: 'move' | 'size' | 'left', DW: number) {
    if (e.button !== 0 || !r.sched || this.pick(e, r)) return;
    e.preventDefault();
    const text = this.store.text,
      text0 = text(),
      x0 = e.clientX,
      { s } = r.sched,
      d = r.dur ?? 0,
      base = r.base ?? 0;
    this.store.checkpoint(); // ganzer Zieh-Vorgang = ein Schritt für Strg+Z
    document.documentElement.style.cursor = mode !== 'move' ? 'ew-resize' : 'grabbing';
    const move = (ev: PointerEvent) => {
      const du = Math.round((ev.clientX - x0) / DW);
      if (!du) return text.set(text0); // nur Klick: Text nicht umformatieren
      if (mode === 'size') return text.set(editLine(text0, r.line, 'dur', Math.max(1, d + du)));
      // links: Ende bleibt stehen, mindestens 1 Tag Dauer
      const start = Math.max(0, mode === 'left' ? Math.min(s + du, s + d - 1) : s + du);
      const t = editLine(text0, r.line, 'min', start === base ? null : start);
      text.set(mode === 'left' ? editLine(t, r.line, 'dur', d - (start - s)) : t);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener(
      'pointerup',
      () => {
        window.removeEventListener('pointermove', move);
        document.documentElement.style.cursor = '';
      },
      { once: true },
    );
  }
}
