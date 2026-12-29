export type ModuleType = 'PFLICHT' | 'WAHLPFLICHT';
export type Cycle = 'WISE' | 'SOSE' | 'SONST';
export type ModuleForm = 'SL' | 'PCÜ' | 'PÜ' | 'PS' | 'SL_PCÜ' | 'SL_PÜ' | 'PRAKTIKUM' | 'BA';

export const MODULE_TYPE_LABEL: Record<ModuleType, string> = {
  PFLICHT: 'Pflichtmodul',
  WAHLPFLICHT: 'Wahlpflichtmodul',
};

export const CYCLE_LABEL: Record<Cycle, string> = {
  WISE: 'Wintersemester',
  SOSE: 'Sommersemester',
  SONST: 'Sonstiges',
};

// Kurzform des Turnus fuer Stellen mit wenig Platz (z. B. Modulkatalog im Planer)
export const CYCLE_SHORT_LABEL: Record<Cycle, string> = {
  WISE: 'WiSe',
  SOSE: 'SoSe',
  SONST: 'kein fester Turnus',
};

// Passt ein Semester zum Turnus eines Moduls? Genutzt beim Einplanen (EnrollButton) und Verschieben (SemesterPlanCard).
// Ohne festen Turnus (SONST oder null) passt jedes Semester.
export function fitsCycle(cycle: Cycle | null, semesterLabel: string): boolean {
  return cycle === null || cycle === 'SONST' || semesterLabel.startsWith(CYCLE_SHORT_LABEL[cycle]);
}

export const MODULE_FORM_LABEL: Record<ModuleForm, string> = {
    SL: 'Seminaristischer Lehrvortrag',
    PS: 'Projekt(-Seminar)',
    PÜ: 'Praktische Übung',
    PCÜ: 'PC-Übung',
    SL_PCÜ: 'Seminaristischer Lehrvortrag und PC-Übung',
    SL_PÜ: 'Seminaristischer Lehrvortrag und Praktische Übung',
    PRAKTIKUM: 'Praktikum',
    BA: 'Bachelorarbeit',
  }

export interface Module {
  id: number; 
  name: string;
  moduleNumber: string;
  shortName: string | null;
  ects: number;
  weeklyHours: number;
  moduleType: ModuleType | null;
  cycle: Cycle | null;
  moduleForm: ModuleForm | null;
  recommendedSemester?: number;
  gradable: boolean; // benotet (Note 1,0 bis 5,0) oder nur bestanden/nicht bestanden
}

export interface ModuleDescription {
  learningContent: string[];
  tools: string[];
  practicalSkills: string[];
  methodologicalCompetence: string[];
}

export interface ModuleWithDetails {
  module: Module;
  moduleDescription: ModuleDescription;
}

// Kurzbezeichnung fuer Stellen mit wenig Platz (z. B. Graph auf dem Handy).
// Versucht Kuerzel, wenn das null ist, dann nimmt es moduleNumber
export function getModuleShortLabel(module: Module): string {
  return module.shortName ?? module.moduleNumber;
}

// Passt ein Modul zur Suche? Gesucht wird nach Modulnummer, Name oder Kuerzel (z. B. "RABS"),
// Gross-/Kleinschreibung und Leerzeichen am Rand egal. Leere Suche passt immer.
// Fuer alle Modulsuchen gedacht, damit sie gleich finden (bisher Pruefungsversuche, Modulkatalog soll folgen).
export function matchesSearch(module: Module, search: string): boolean {
  const query = search.toLowerCase().trim();
  return [module.moduleNumber, module.name, module.shortName].some((text) =>
    text?.toLowerCase().includes(query),
  );
}

// Lesbarer URL-Teil aus Modulnummer und Name, z. B. "b34-softwareentwicklungsprojekt".
// Nur zum Lesen: Geladen wird ueber die id, weil die Modulnummer nur zusammen mit der StuPO eindeutig ist.
export function getModuleSlug(module: Module): string {
  return `${module.moduleNumber} ${module.name}`
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Link zur Moduldetailseite, immer mit Slug, z. B. ['/module', 1, 'b11-programmierung-1'].
// Alle Links auf die Detailseite sollen hierueber gebaut werden: Mit Slug muss die Detailseite die URL nicht
// per zweiter Navigation korrigieren, dadurch fuehrt "Zurueck" (BackButton) wieder zur vorherigen Seite.
export function getModuleLink(module: Module): (string | number)[] {
  return ['/module', module.id, getModuleSlug(module)];
}

// Anzahl der Modulfarben in planit.css (Abschnitt 9: .pi-mod--1 bis .pi-mod--14)
export const MODULE_COLOR_COUNT = 14;

// Ordnet jedem Modul eine Farbnummer 1 bis 14 zu (moduleId -> Nummer): nach Modulnummer sortiert (B3 vor B11,
// deshalb numeric), dann der Reihe nach. So sehen benachbarte Module verschieden aus, und nach 14 Modulen
// geht es wieder bei 1 los. Muss immer mit dem ganzen Katalog aufgerufen werden, sonst verschieben sich die Farben.
export function getModuleColorNumbers(modules: Module[]): Map<number, number> {
  const sorted = [...modules].sort((a, b) => a.moduleNumber.localeCompare(b.moduleNumber, 'de', { numeric: true }));
  return new Map(sorted.map((module, index) => [module.id, (index % MODULE_COLOR_COUNT) + 1]));
}
