import {
  ModuleExamOverview,
  formatGrade,
  getBlockedReason,
  getMaxAttempts,
  isPassingGrade,
} from './exam-attempt';

const overview: ModuleExamOverview = {
  moduleNumber: 'B11',
  moduleName: 'Programmierung 1',
  gradable: true,
  usedAttempts: 1,
  remainingAttempts: 3,
  moduleExamStatus: 'NOCH_NICHT_BESTANDEN',
  critical: false,
  examAttempts: [],
};

describe('formatGrade', () => {
  it('schreibt Noten mit Komma und immer einer Nachkommastelle', () => {
    expect(formatGrade(1.3)).toBe('1,3');
    expect(formatGrade(5)).toBe('5,0');
  });
});

describe('getMaxAttempts', () => {
  it('zaehlt genutzte und uebrige Versuche zusammen', () => {
    expect(getMaxAttempts(overview)).toBe(4);
  });

  it('liefert null, wenn es keine Begrenzung gibt', () => {
    expect(getMaxAttempts({ ...overview, gradable: false, remainingAttempts: null })).toBeNull();
  });
});

describe('isPassingGrade', () => {
  it('zaehlt bis 4,0 als bestanden', () => {
    expect(isPassingGrade(4)).toBe(true);
    expect(isPassingGrade(5)).toBe(false);
  });
});

describe('getBlockedReason', () => {
  it('erlaubt weitere Versuche nur, solange das Modul offen ist', () => {
    expect(getBlockedReason(overview)).toBeNull();
    expect(getBlockedReason({ ...overview, moduleExamStatus: 'BESTANDEN' })).toBe('bereits bestanden');
    expect(getBlockedReason({ ...overview, moduleExamStatus: 'ENDGUELTIG_NICHT_BESTANDEN' }))
      .toBe('alle Versuche verbraucht');
  });
});
