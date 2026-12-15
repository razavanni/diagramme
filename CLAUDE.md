# Planwerk – Anweisungen für KI-Assistenten

> Gleicher Inhalt wie `.github/copilot-instructions.md`. Wer eine der beiden Dateien ändert, ändert die andere mit.

Web-App **Planwerk** (das GitHub-Repo heißt weiter `diagramme` – nicht umbenennen, sonst ändert sich die Pages-Adresse), die aus einfachem Text einen **Projektstrukturplan (PSP)** und ein **Gantt-Diagramm** erzeugt.
Schulprojekt, läuft komplett im Browser (kein Backend), veröffentlicht auf https://razavanni.github.io/diagramme/.

## Kommunikation

- Mit dem Nutzer **auf Deutsch** sprechen. Oberfläche, Fehlermeldungen, Code-Kommentare und Commit-Nachrichten sind deutsch.
- Ausnahme: **JSON-Schlüssel sind englisch** (`projectStart`, `workdaysOnly`, `plan`, `name`, `person`, `package`, `duration`, `startDay`, `progress`, `color`, `after`, `children`).
- **Nicht ungefragt committen oder pushen.** Nach einer Änderung fragen; der Nutzer antwortet meist mit „Commit + Push“.
  Vor jedem Commit die Tests laufen lassen. Ein Push auf `main` veröffentlicht automatisch.
- Der Nutzer committet manchmal selbst zwischendurch – vor dem Commit `git status`/`git log` ansehen.

## Befehle

```bash
npm start                        # Dev-Server http://localhost:4200
npx ng test --watch=false        # Unit-Tests (Vitest) – nach jeder Änderung
npx ng build                     # Produktions-Build (prüft auch Budgets) – nach jeder Änderung
```

Git Bash unter Windows: Pfade in Argumenten werden umgeschrieben (`--base-href /x/` wird zu `C:/Program Files/Git/x/`).
Dann `MSYS_NO_PATHCONV=1` voranstellen.

## Aufbau

Angular 21 (standalone Components, Signals, kein NgModule, **kein Router**), Tailwind CSS 4, Vitest, `html-to-image` für PNG.

| Datei | Aufgabe |
|---|---|
| `src/app/plan.ts` | **Reine Logik ohne Angular**: `parse` (Text → Baum), `flatten` (PSP-Codes), `schedule` (Termine, Beziehungen, kritischer Pfad), `calendar` (Kalender-/Werktage), `editLine` (ein Feld in einer Zeile ändern), `addBar`, `editPlan` (Ändern/Anlegen/Löschen/Verschieben/Verknüpfen mit Umschreiben der Verweise), `TEMPLATES` (Vorlagen für neue Projekte), `progress` (Fortschritt), `workload` (Auslastung je Person), `ink` (Schrift auf eigener Farbe), `toData`/`toText` (JSON) |
| `src/app/share.ts` | Plan ↔ Teilen-Link (JSON → deflate-raw → base64url im `#plan=`-Teil) |
| `src/app/store.ts` | `PlanStore` (root-Service): alle Signals (`text`, `start`, `view`, `orient`, `show`, `workdays`, `width`), Speichern in localStorage, Projekte (`projects`, `open`, `addProject`, Auto-Speichern), Undo/Redo-Verlauf je Projekt, `edit()`, `applyData()` (JSON-Import), `importProject()` (Link → neues Projekt), Teilen |
| `src/app/changelog.ts` | `CHANGELOG`: Änderungen je Version, im Dialog „Neuerungen“ der Seitenleiste |
| `src/app/version.ts` | `VERSION` (per `--define APP_VERSION` beim Build, lokal `dev`) und `watchForUpdates()` |
| `src/app/app.ts` | Nur Layout: Seitenleiste, Trennleiste, Zeichenfläche, Leiste zum Verknüpfen (`store.sel`), PNG-Export, Strg+Z/Strg+Y |
| `src/app/editor/` | Seitenleiste: Ansicht, Einstellungen, Textfeld, Hilfe, Export/Import/Teilen, Versionsanzeige |
| `src/app/psp/` | Strukturplan: Klick-Bearbeitung, Drag & Drop, Hover-Knöpfe (+ / Stift) |
| `src/app/ask/` | `Ask`-Dienst (`confirm`, `prompt`, `info`, `open` mit eigenen Knöpfen) + `AskDialog` in `app.html` – **statt `alert`/`confirm`/`prompt` des Browsers** |
| `src/app/node-dialog/` | Dialog zum Anlegen, Bearbeiten, Löschen eines Punkts |
| `src/app/gantt/` | Gantt-Diagramm (SVG im Template), Balken ziehen, + in leeren Zeilen, Verantwortliche per Klick ändern; vier SVGs (Ecke, Datumszeile, Vorgänge, Fläche) mit gleichen Koordinaten und eigener `viewBox`, damit Kopf und linke Spalten per `sticky` fixierbar sind (`store.pin`) |
| `public/favicon.svg` | Logo (Projektkasten + Gantt-Balken), hell/dunkel per `prefers-color-scheme`; in der Seitenleiste als Inline-SVG mit Theme-Farben – beide gleich halten |
| `src/styles.css` | Nur Tailwind-Import, Farbthema (`@theme`, hell/dunkel) und Scrollbars |

**Der Plan-Text (`store.text`) ist die einzige Quelle der Wahrheit.** Jede Änderung – auch aus PSP oder Gantt – wird als
neuer Text geschrieben; alles andere wird daraus berechnet (`computed`). Neue Logik gehört nach `plan.ts`, nicht in Komponenten.

## Eingabe-Format (Plan-Text)

Eine Zeile = ein Punkt, Einrückung mit Tab (oder 4 Leerzeichen) = Ebene. Felder mit `|` getrennt, Reihenfolge egal:

```
Projektleitung | Toni Teilzeit
	Analyse
		> Anforderungen | 3d
		> Lastenheft | 2d | nach 1.1.1
	Umsetzung | nach 1.1
		> Paket B | 2d | nach 1.2.1 EE | ab Tag 5
```

- `>` am Anfang = Arbeitspaket (wird im PSP untereinander gezeichnet)
- `5d` = Dauer (Tage bzw. Werktage), `0d` = Meilenstein; ohne Dauer und ohne Kinder = noch kein Balken
- `nach 1.1, 1.2 EE` = Vorgänger per PSP-Code; Beziehung `EA` (Standard), `AA`, `EE`, `AE` – 1. Buchstabe Vorgänger, 2. Nachfolger
- `#e11d48` = eigene Farbe (`color`)
- `50%` = Fortschritt (`done`; Oberpunkte über `progress()` nach Dauer gewichtet)
- `ab Tag 5` = **fester Start** (gilt auch vor einem Vorgänger, dann `early` = orange umrandet)
- jeder andere Text = Verantwortlicher
- PSP-Codes (`1.2.1`) werden aus der Reihenfolge berechnet und **verschieben sich** beim Umsortieren – deshalb schreibt
  `editPlan` alle `nach`-Verweise auf die neuen Codes um. Strukturänderungen immer über `editPlan`, nie von Hand.

## Konventionen

- **Nur Tailwind-Klassen**, kein eigenes CSS in Komponenten. Farben über die Theme-Variablen (`bg-bg`, `text-fg`, `text-muted`,
  `border-border`, `border-line`, `border-box`, `bg-accent`, `text-on-accent`, `fill-bar`, `fill-crit`, `stroke-warn`, …).
  Neue Farben in `src/styles.css` für hell **und** dunkel anlegen.
- Klassen in `[class]`-Bindings als vollständige Strings schreiben (Tailwind findet sonst keine dynamisch zusammengesetzten Namen).
- Signals statt RxJS; `inject()` statt Konstruktor-Parameter; Templates in eigener `.html`-Datei; Control-Flow `@if`/`@for`.
- Prettier: 100 Zeichen, einfache Anführungszeichen (siehe `package.json`). Der Nutzer formatiert Dateien oft nach – das ist gewollt.
- Kommentare kurz und auf Deutsch, nur das *Warum*. Bekannte Grenzen als `// shortcut: <Grenze>, <wann ändern>`.
- Keine neuen Abhängigkeiten für Dinge, die wenige Zeilen Code sind.
- Barrierefreiheit beachten: `aria-label` an Icon-Knöpfen, echte `<button>`, Fokus sichtbar.

## Was bei Änderungen immer mitzuziehen ist

1. **Tests**: Logik in `plan.ts`/`share.ts`/`store.ts` bekommt Tests in der passenden `*.spec.ts`. Alle Tests grün halten.
2. **Hilfe-Text** in `src/app/editor/editor.html` (aufklappbare „Hilfe zur Eingabe“) bei neuen Funktionen/Schreibweisen ergänzen.
3. **README.md** aktuell halten (Funktionen, Eingabe-Tabelle, JSON-Format, Dateitabelle).
4. **JSON-Format**: neue Felder in `PlanData`, `toData` und `toText` (mit Prüfung) ergänzen. Alte Exporte mit deutschen
   Schlüsseln (`dauer`, `nach`, `kinder`, `paket`, `abTag`, `projektstart`, `nurWerktage`) müssen importierbar bleiben.
5. **localStorage-Schlüssel** (`psp-input`, `psp-start`, `psp-view`, `psp-orient`, `psp-show`, `psp-workdays`,
   `psp-editor-width`, `psp-pin`, `psp-projects`, `psp-current`, `psp-autosave`) nicht umbenennen, sonst verlieren Nutzer ihren Plan.
6. Im Browser prüfen (Dev-Server), nicht nur bauen.
7. **Changelog**: vor jedem Push oben in `src/app/changelog.ts` einen Eintrag für die nächste Version ergänzen
   (= letzte `run_number` + 1, siehe Actions-API unten), kurz und aus Nutzersicht.

## Fallstricke

- **Kein Router einbauen**: der `#`-Teil der URL gehört dem Teilen-Link (`#plan=…`); ein Router setzt ihn zurück.
- Direkt bearbeitbarer Text (PSP-Kasten, Gantt-Verantwortliche): `contenteditable` mit `[textContent]` binden, nicht per `{{ }}`
  (der Browser ersetzt sonst Angulars Textknoten); übernehmen mit `store.commitText()`, Tasten mit `editKey`.
  Im SVG geht das nur über `<foreignObject>` mit HTML darin.
- Plan-Änderungen über `store.edit()` (eigener Undo-Schritt). Fortlaufende Änderungen (Ziehen) vorher `store.checkpoint()`.
- Elemente, die nicht ins PNG sollen, bekommen die Klasse `no-export`; die zu exportierende Fläche hat `data-export`.
- Gantt: Mauspositionen per `getScreenCTM()` in SVG-Koordinaten umrechnen (die Teile haben verschobene `viewBox`-Werte).
  Der gemeinsame Hintergrund liegt im `ng-template #bg`, dort SVG-Elemente mit `svg:`-Präfix schreiben.
- Das Gantt misst Textbreiten per Canvas (`measureText`) – nur im Browser, nicht in Tests.
- Komponenten-Styles haben ein Budget (4 kB Warnung / 8 kB Fehler) – ein weiterer Grund für reines Tailwind.
- Der Angular-Dev-Server liefert neu angelegte Dateien in `public/` erst nach Neustart aus.

## Veröffentlichung

`.github/workflows/pages.yml`: bei jedem Push auf `main` → `npm ci` → Tests → Build mit
`--base-href /diagramme/ --define APP_VERSION='1.<run_number>'` → `version.json` schreiben → GitHub Pages.
Offene Seiten prüfen jede Minute `version.json` und laden bei neuer Version selbst neu.
Nach einem Push kann der Lauf über `https://api.github.com/repos/razavanni/diagramme/actions/runs?head_sha=<sha>` geprüft werden.
Fragen und Feedback von Nutzern laufen über GitHub Issues.
