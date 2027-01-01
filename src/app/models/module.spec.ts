import { CYCLE_SHORT_LABEL, fitsCycle, getModuleColorNumbers, getModuleLink, getModuleShortLabel, getModuleSlug, matchesSearch, Module } from './module';

const testModul: Module = {
  id: 1,
  name: 'Programmierung 1',
  moduleNumber: 'B11',
  shortName: 'Prog1',
  recommendedSemester: 1,
  ects: 6,
  weeklyHours: 6,
  moduleType: 'PFLICHT',
  cycle: 'WISE',
  moduleForm: 'SL',
  gradable: true,
};

describe('getModuleShortLabel', () => {
  it('liefert das Kuerzel, wenn es vorhanden ist', () => {
    expect(getModuleShortLabel(testModul)).toBe('Prog1');
  });

  it('faellt auf die Modulnummer zurueck, wenn kein Kuerzel vorhanden ist', () => {
    expect(getModuleShortLabel({ ...testModul, shortName: null })).toBe('B11');
  });
});

describe('getModuleSlug', () => {
  it('setzt Modulnummer und Name klein geschrieben mit Bindestrichen zusammen', () => {
    expect(getModuleSlug(testModul)).toBe('b11-programmierung-1');
  });

  it('ersetzt Umlaute und fasst Sonderzeichen zu einem Bindestrich zusammen', () => {
    expect(getModuleSlug({ ...testModul, moduleNumber: 'B42', name: 'Präsentation & Kommunikation' }))
      .toBe('b42-praesentation-kommunikation');
  });

  it('wandelt den Punkt in der Modulnummer in einen Bindestrich um', () => {
    expect(getModuleSlug({ ...testModul, moduleNumber: 'B34.1', name: 'Softwareentwicklungsprojekt' }))
      .toBe('b34-1-softwareentwicklungsprojekt');
  });
});

describe('getModuleLink', () => {
  it('baut den Link zur Detailseite mit id und Slug', () => {
    expect(getModuleLink(testModul)).toEqual(['/module', 1, 'b11-programmierung-1']);
  });
});

describe('matchesSearch', () => {
  it('findet nach Modulnummer, Name und Kuerzel, egal wie geschrieben', () => {
    expect(matchesSearch(testModul, 'b11')).toBe(true);
    expect(matchesSearch(testModul, '  PROGRAMMIERUNG ')).toBe(true);
    expect(matchesSearch(testModul, 'prog1')).toBe(true);
  });

  it('passt bei leerer Suche immer und sonst nur bei Treffer', () => {
    expect(matchesSearch(testModul, '')).toBe(true);
    expect(matchesSearch(testModul, 'Datenbanken')).toBe(false);
  });

  it('kommt ohne Kuerzel aus', () => {
    expect(matchesSearch({ ...testModul, shortName: null }, 'prog1')).toBe(false);
  });
});

// Ersetzt den frueheren Test zu ModulePlanner.cycleLabel()
describe('CYCLE_SHORT_LABEL', () => {
  it('liefert die Kurzform des Turnus', () => {
    expect(CYCLE_SHORT_LABEL.WISE).toBe('WiSe');
    expect(CYCLE_SHORT_LABEL.SOSE).toBe('SoSe');
    expect(CYCLE_SHORT_LABEL.SONST).toBe('kein fester Turnus');
  });
});

describe('fitsCycle', () => {
  it('laesst WiSe-Module nur in Wintersemester', () => {
    expect(fitsCycle('WISE', 'WiSe 2026/27')).toBe(true);
    expect(fitsCycle('WISE', 'SoSe 2027')).toBe(false);
  });

  it('laesst SoSe-Module nur in Sommersemester', () => {
    expect(fitsCycle('SOSE', 'SoSe 2027')).toBe(true);
    expect(fitsCycle('SOSE', 'WiSe 2026/27')).toBe(false);
  });

  it('laesst Module ohne festen Turnus (SONST oder null) in jedes Semester', () => {
    expect(fitsCycle('SONST', 'WiSe 2026/27')).toBe(true);
    expect(fitsCycle('SONST', 'SoSe 2027')).toBe(true);
    expect(fitsCycle(null, 'WiSe 2026/27')).toBe(true);
    expect(fitsCycle(null, 'SoSe 2027')).toBe(true);
  });
});

describe('getModuleColorNumbers', () => {
  const withNumber = (id: number, moduleNumber: string): Module => ({ ...testModul, id, moduleNumber });

  it('vergibt die Farben nach Modulnummer sortiert, B3 vor B11', () => {
    const colors = getModuleColorNumbers([withNumber(1, 'B11'), withNumber(2, 'B3'), withNumber(3, 'B20')]);
    expect(colors.get(2)).toBe(1); // B3
    expect(colors.get(1)).toBe(2); // B11
    expect(colors.get(3)).toBe(3); // B20
  });

  it('faengt nach 14 Modulen wieder bei Farbe 1 an', () => {
    const modules = Array.from({ length: 15 }, (_, i) => withNumber(i + 1, `B${i + 1}`));
    const colors = getModuleColorNumbers(modules);
    expect(colors.get(14)).toBe(14);
    expect(colors.get(15)).toBe(1);
  });
});
