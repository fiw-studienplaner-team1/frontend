import { getModuleShortLabel, Module } from './module';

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
};

describe('getModuleShortLabel', () => {
  it('liefert das Kuerzel, wenn es vorhanden ist', () => {
    expect(getModuleShortLabel(testModul)).toBe('Prog1');
  });

  it('faellt auf die Modulnummer zurueck, wenn kein Kuerzel vorhanden ist', () => {
    expect(getModuleShortLabel({ ...testModul, shortName: null })).toBe('B11');
  });
});
