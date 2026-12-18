import {
  ExamAttempt,
  ModuleExamOverview,
  formatGrade,
  getMaxAttempts,
  getResultLabel,
  getStatusByGrade,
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

describe('getStatusByGrade', () => {
  it('zaehlt bis 4,0 als bestanden', () => {
    expect(getStatusByGrade(4)).toBe('BESTANDEN');
    expect(getStatusByGrade(5)).toBe('NICHT_BESTANDEN');
  });
});

describe('getResultLabel', () => {
  it('liefert die Note oder bei unbenoteten Modulen das Ergebnis in Worten', () => {
    const attempt: ExamAttempt = {
      id: 1, enrollmentId: 1, attemptNumber: 1, grade: 5, passed: false, status: 'NICHT_BESTANDEN',
    };
    expect(getResultLabel(attempt)).toBe('5,0');
    expect(getResultLabel({ ...attempt, grade: null })).toBe('nicht bestanden');
  });
});
