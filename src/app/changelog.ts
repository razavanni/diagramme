// Änderungen je Version, neueste zuerst. Version = 1.<Nummer des GitHub-Laufs> (siehe version.ts);
// bei jedem Push auf main oben einen Eintrag mit der nächsten Laufnummer ergänzen.
export interface Release {
  version: string;
  date: string; // JJJJ-MM-TT
  changes: string[];
  by?: { name: string; url: string }; // Beitrag von außen (GitHub-Profil)
  pr?: string; // Link zum Pull Request
}

export const CHANGELOG: Release[] = [
  {
    version: '1.25',
    date: '2026-12-15',
    changes: [
      'Zwei Punkte per Strg+Klick auswählen und verknüpfen – Beziehung (nach Ende, gleich anfangen, gleich enden …) wählbar',
      'Eigene Farbe je Kasten bzw. Balken: im Dialog (Stift) oder mit „| #e11d48“ im Text',
    ],
  },
  {
    version: '1.24',
    date: '2026-12-14',
    changes: ['Intern: Code einheitlich formatiert'],
  },
  {
    version: '1.23',
    date: '2026-12-14',
    changes: [
      'Gantt: gestrichelte Heute-Linie, das heutige Datum ist hervorgehoben',
      'Gantt: Pfeile zeigen die Abhängigkeiten (nach, EE, AA, AE) – unter „Anzeigen“ abschaltbar',
      'Rückfragen (Umbenennen, Löschen, Speichern, Import) als eigene Dialoge im Stil der App statt grauer Browser-Fenster',
      'Neues Projekt mit Vorlage: Leer, Beispiel oder Schulprojekt (Planung, Durchführung, Präsentation)',
      'Fortschritt je Paket mit „| 50%“ – im Gantt als gefüllter Balken, im Strukturplan als Zahl, auch im Bearbeiten-Dialog',
      'Auslastung je Person unter dem Gantt: wer an welchem Tag wie viele Pakete hat, Überbuchung in Rot',
    ],
  },
  {
    version: '1.22',
    date: '2026-12-14',
    changes: ['Neu: Changelog – Klick auf „Neuerungen“ unten in der Seitenleiste'],
  },
  {
    version: '1.21',
    date: '2026-12-14',
    changes: ['Neuer Name: Planwerk – mit eigenem Logo in der Seitenleiste und als Tab-Symbol'],
  },
  {
    version: '1.20',
    date: '2026-12-14',
    changes: [
      'Mehrere Projekte mit Namen und Änderungsdatum, gespeichert im Browser',
      'Automatisch speichern (abschaltbar, dann per „Speichern“-Knopf)',
      'Rückgängig/Wiederholen getrennt je Projekt',
      'Ein geöffneter Teilen-Link legt immer ein neues Projekt an',
    ],
  },
  {
    version: '1.19',
    date: '2026-12-14',
    changes: [
      'Scrollbars im Farbthema der App',
      'Gantt: Balken auch am linken Rand ziehen – Start und Dauer ändern sich, das Ende bleibt',
    ],
  },
  {
    version: '1.18',
    date: '2026-12-01',
    changes: ['JSON-Export und -Import wahlweise über Zwischenablage oder Datei'],
  },
  {
    version: '1.17',
    date: '2026-12-01',
    changes: ['Eingabe: Tab rückt wieder genau eine Ebene ein'],
  },
  {
    version: '1.16',
    date: '2026-12-01',
    changes: ['Gantt: Kopf und Vorgänge lassen sich beim Scrollen fixieren'],
  },
  {
    version: '1.15',
    date: '2026-12-01',
    changes: [
      'Eingabe: Tastaturkürzel (Zeile duplizieren, verschieben, ausschneiden) und automatische Einrückung',
    ],
    by: { name: 'Thavron', url: 'https://github.com/Thavron' },
    pr: 'https://github.com/razavanni/diagramme/pull/1',
  },
  {
    version: '1.14',
    date: '2026-12-01',
    changes: ['Gantt: Verantwortliche per Klick neben dem Balken ändern'],
  },
  {
    version: '1.13',
    date: '2026-12-01',
    changes: ['Intern: Anleitung für KI-Assistenten'],
  },
  {
    version: '1.12',
    date: '2026-12-01',
    changes: [
      'Rückgängig und Wiederholen (Strg+Z / Strg+Y) für alle Änderungen',
      'Versionsnummer in der Seitenleiste, neue Versionen laden sich selbst',
      'Gantt: + in Zeilen ohne Dauer legt per Klick einen Balken an',
    ],
  },
  {
    version: '1.11',
    date: '2026-12-01',
    changes: [
      'Plan per Link teilen',
      'Neuer Verantwortlicher gilt auch für Unterpunkte ohne eigenen',
    ],
  },
  {
    version: '1.10',
    date: '2026-12-01',
    changes: ['Strukturplan direkt bearbeiten: Text anklicken, + für Unterpunkte, Kästen ziehen'],
  },
  {
    version: '1.9',
    date: '2026-12-01',
    changes: ['README überarbeitet'],
  },
  {
    version: '1.8',
    date: '2026-12-01',
    changes: [
      'Strukturplan wahlweise von links nach rechts',
      'JSON-Format mit englischen Schlüsseln (alte Dateien bleiben lesbar)',
    ],
  },
  {
    version: '1.7',
    date: '2026-12-01',
    changes: ['Erste Fassung der Ansicht „Links → Rechts“'],
  },
  {
    version: '1.6',
    date: '2026-11-24',
    changes: ['Intern: Code einheitlich formatiert'],
  },
  {
    version: '1.5',
    date: '2026-11-24',
    changes: ['Gantt: Balken frei verschiebbar, auch vor den Vorgänger (orange umrandet)'],
  },
  {
    version: '1.4',
    date: '2026-11-24',
    changes: ['Gantt: Balken per Ziehen verschieben und verlängern'],
  },
  {
    version: '1.3',
    date: '2026-11-24',
    changes: ['Modus „Nur Werktage“', 'Überarbeitetes Design mit Hell- und Dunkelmodus'],
  },
  {
    version: '1.2',
    date: '2026-11-24',
    changes: [
      'Erste Version online: Projektstrukturplan und Gantt-Diagramm aus Text, kritischer Pfad, PNG- und JSON-Export',
    ],
  },
];
