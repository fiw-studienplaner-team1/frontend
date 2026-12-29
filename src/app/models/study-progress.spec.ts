import { ExamAttempt, ModuleExamOverview } from './exam-attempt';
import { Module } from './module';
import { SemesterPlan } from './semester-plan';
import {
  buildSemesterProgress,
  calculateEarnedEcts,
  calculateGradeAverage,
  countCompletedModules,
} from './study-progress';

// ---------- Testdaten ----------

// Ein Pruefungsversuch; nur Note und bestanden sind fuer die Berechnungen wichtig
function attempt(grade: number | null, passed: boolean): ExamAttempt {
  return {
    id: 1,
    enrollmentId: 1,
    attemptNumber: 1,
    grade,
    passed,
    status: passed ? 'BESTANDEN' : 'NICHT_BESTANDEN',
  };
}

// Pruefungsstand eines Moduls (wie aus GET /exam-attempts/by-module)
function overview(
  moduleNumber: string,
  moduleExamStatus: ModuleExamOverview['moduleExamStatus'],
  examAttempts: ExamAttempt[] = [],
): ModuleExamOverview {
  return {
    moduleNumber,
    moduleName: `Modul ${moduleNumber}`,
    gradable: true,
    usedAttempts: examAttempts.length,
    remainingAttempts: 4 - examAttempts.length,
    moduleExamStatus,
    critical: false,
    examAttempts,
  };
}

// Modul aus dem Katalog (wie aus GET /modules); nur Nummer und ECTS sind wichtig
function module(moduleNumber: string, ects: number): Module {
  return {
    id: 1,
    name: `Modul ${moduleNumber}`,
    moduleNumber,
    shortName: null,
    ects,
    weeklyHours: 4,
    moduleType: 'PFLICHT',
    cycle: 'WISE',
    moduleForm: 'SL',
    gradable: true,
  };
}

// Semesterplan mit Belegungen der angegebenen ECTS (wie aus GET /semesterplans)
function plan(id: number, semesterLabel: string, ectsList: number[] = []): SemesterPlan {
  return {
    id,
    semesterId: id,
    semesterLabel,
    locked: false,
    semesterPlanType: 'REGULAER',
    modules: ectsList.map((ects, index) => ({
      id: index + 1,
      semesterPlanId: id,
      moduleId: index + 1,
      moduleName: `Modul ${index + 1}`,
      ects,
      weeklyHours: 4,
      hasExamAttempt: false,
    })),
  };
}

// ---------- Kacheln ----------

describe('countCompletedModules', () => {
  it('sollte nur Module mit Status BESTANDEN zaehlen', () => {
    const overviews = [
      overview('B11', 'BESTANDEN'),
      overview('B12', 'NOCH_NICHT_BESTANDEN'),
      overview('B13', 'ENDGUELTIG_NICHT_BESTANDEN'),
      overview('B14', 'BESTANDEN'),
    ];

    expect(countCompletedModules(overviews)).toBe(2);
  });

  it('sollte 0 liefern, wenn es noch keine Pruefungen gibt', () => {
    expect(countCompletedModules([])).toBe(0);
  });
});

describe('calculateEarnedEcts', () => {
  const modules = [module('B11', 6), module('B12', 5), module('B13', 8)];

  it('sollte die ECTS aller bestandenen Module ueber die Modulnummer zusammenzaehlen', () => {
    const overviews = [overview('B11', 'BESTANDEN'), overview('B13', 'BESTANDEN')];

    expect(calculateEarnedEcts(overviews, modules)).toBe(14);
  });

  it('sollte nicht bestandene Module nicht mitzaehlen', () => {
    const overviews = [overview('B11', 'BESTANDEN'), overview('B12', 'NOCH_NICHT_BESTANDEN')];

    expect(calculateEarnedEcts(overviews, modules)).toBe(6);
  });

  it('sollte ein bestandenes Modul, das nicht im Katalog steht, mit 0 ECTS zaehlen', () => {
    const overviews = [overview('B11', 'BESTANDEN'), overview('X99', 'BESTANDEN')];

    expect(calculateEarnedEcts(overviews, modules)).toBe(6);
  });

  it('sollte 0 liefern, wenn nichts bestanden ist', () => {
    expect(calculateEarnedEcts([], modules)).toBe(0);
  });
});

describe('calculateGradeAverage', () => {
  it('sollte den einfachen Durchschnitt der bestandenen Noten berechnen', () => {
    const overviews = [
      overview('B11', 'BESTANDEN', [attempt(1.3, true)]),
      overview('B12', 'BESTANDEN', [attempt(2.3, true)]),
    ];

    expect(calculateGradeAverage(overviews)).toBeCloseTo(1.8);
  });

  it('sollte nicht bestandene Versuche (5,0) nicht mitzaehlen', () => {
    const overviews = [overview('B11', 'BESTANDEN', [attempt(5.0, false), attempt(2.0, true)])];

    expect(calculateGradeAverage(overviews)).toBe(2.0);
  });

  it('sollte unbenotete Module (grade null) nicht mitzaehlen', () => {
    const overviews = [
      overview('B11', 'BESTANDEN', [attempt(1.0, true)]),
      overview('B12', 'BESTANDEN', [attempt(null, true)]),
    ];

    expect(calculateGradeAverage(overviews)).toBe(1.0);
  });

  it('sollte null liefern, solange es keine bestandene Note gibt', () => {
    const overviews = [overview('B11', 'NOCH_NICHT_BESTANDEN', [attempt(5.0, false)])];

    expect(calculateGradeAverage(overviews)).toBeNull();
    expect(calculateGradeAverage([])).toBeNull();
  });
});

// ---------- Semester-Leiste ----------

describe('buildSemesterProgress', () => {
  const plans = [
    plan(1, 'WiSe 2025/26', [6, 6, 5]),
    plan(2, 'SoSe 2026', [8]),
    plan(3, 'WiSe 2026/27', [6, 6]),
    plan(4, 'SoSe 2027'),
  ];

  it('sollte pro Plan ein Semester mit fortlaufender Nummer und Bezeichnung liefern', () => {
    const items = buildSemesterProgress(plans, 'WiSe 2026/27');

    expect(items.map((item) => item.semesterNumber)).toEqual([1, 2, 3, 4]);
    expect(items.map((item) => item.termLabel)).toEqual([
      'WiSe 2025/26',
      'SoSe 2026',
      'WiSe 2026/27',
      'SoSe 2027',
    ]);
  });

  it('sollte vor dem aktuellen Semester completed, beim aktuellen current und danach open setzen', () => {
    const items = buildSemesterProgress(plans, 'WiSe 2026/27');

    expect(items.map((item) => item.status)).toEqual(['completed', 'completed', 'current', 'open']);
  });

  it('sollte den Balken je Status fuellen (100 / 50 / 0)', () => {
    const items = buildSemesterProgress(plans, 'WiSe 2026/27');

    expect(items.map((item) => item.progressPercent)).toEqual([100, 100, 50, 0]);
  });

  it('sollte die ECTS je Semester aus den Belegungen zusammenzaehlen (leerer Plan = 0)', () => {
    const items = buildSemesterProgress(plans, 'WiSe 2026/27');

    expect(items.map((item) => item.ects)).toEqual([17, 8, 12, 0]);
  });

  it('sollte mehr als 6 Semester liefern koennen', () => {
    const manyPlans = Array.from({ length: 9 }, (_, index) =>
      plan(index + 1, `SoSe ${2026 + index}`),
    );

    expect(buildSemesterProgress(manyPlans, 'SoSe 2034')).toHaveLength(9);
  });

  it('sollte alle Semester auf completed setzen, wenn das aktuelle nach allen Plaenen liegt', () => {
    const items = buildSemesterProgress(plans, 'WiSe 2030/31');

    expect(items.every((item) => item.status === 'completed')).toBe(true);
  });

  it('sollte im Urlaubssemester fruehere Semester completed und spaetere open setzen', () => {
    // SoSe 2026 ist ein Urlaubssemester und fehlt deshalb in der Liste
    const withoutHoliday = [plans[0], plans[2], plans[3]];

    const items = buildSemesterProgress(withoutHoliday, 'SoSe 2026');

    expect(items.map((item) => item.status)).toEqual(['completed', 'open', 'open']);
    expect(items.map((item) => item.semesterNumber)).toEqual([1, 2, 3]);
  });

  it('sollte eine leere Liste liefern, wenn es keine Plaene gibt', () => {
    expect(buildSemesterProgress([], 'WiSe 2026/27')).toEqual([]);
  });
});
