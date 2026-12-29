import { AllPrerequisitesOfModule, PrerequisiteEdge, PrerequisiteMode } from '../../models/prerequisite';
import { Enrollment, SemesterPlan } from '../../models/semester-plan';
import { findBrokenPrerequisites } from './broken-prerequisites';

// Kleine Helfer, damit die Testfaelle nur zeigen, worauf es ankommt (welches Modul in welchem Semester)
const PROG1 = 1;
const SEMESTERPROJEKT = 2;
const MATHE1 = 3;

function belegung(id: number, moduleId: number, moduleName: string, hasExamAttempt = false): Enrollment {
  return { id, semesterPlanId: 0, moduleId, moduleName, ects: 5, weeklyHours: 4, hasExamAttempt };
}

function plan(id: number, semesterLabel: string, modules: Enrollment[] = []): SemesterPlan {
  return { id, semesterId: id, semesterLabel, modules, locked: false, semesterPlanType: 'REGULAER' };
}

function kante(predecessorModuleId: number, successorModuleId: number, prerequisiteMode: PrerequisiteMode = 'NOTWENDIG'): PrerequisiteEdge {
  return { id: 0, predecessorModuleId, successorModuleId, prerequisiteMode, predecessorModuleNumber: '', successorModuleNumber: '' };
}

const prog1 = belegung(10, PROG1, 'Programmierung 1');
const semesterprojekt = belegung(30, SEMESTERPROJEKT, 'Semesterprojekt');

// Prog1 im 1. Semester, Semesterprojekt im 3. Semester
const plaene = [plan(1, 'Semester 1', [prog1]), plan(2, 'Semester 2'), plan(3, 'Semester 3', [semesterprojekt])];
const kanten = [kante(PROG1, SEMESTERPROJEKT)];
const keineBestanden = new Set<number>();

const semesterprojektFehltProg1 = [{ text: 'Semesterprojekt (Semester 3)', info: 'Es fehlt dann: Programmierung 1' }];

describe('findBrokenPrerequisites', () => {
  it('meldet den Nachfolger, wenn die Voraussetzung entfernt wird', () => {
    expect(findBrokenPrerequisites(plaene, kanten, [], new Map([[prog1.id, null]]), keineBestanden)).toEqual(semesterprojektFehltProg1);
  });

  it('meldet nichts, wenn die Voraussetzung nur in ein Semester vor dem Nachfolger verschoben wird', () => {
    expect(findBrokenPrerequisites(plaene, kanten, [], new Map([[prog1.id, 2]]), keineBestanden)).toEqual([]);
  });

  it('meldet den Nachfolger, wenn die Voraussetzung ins selbe Semester verschoben wird', () => {
    expect(findBrokenPrerequisites(plaene, kanten, [], new Map([[prog1.id, 3]]), keineBestanden)).toEqual(semesterprojektFehltProg1);
  });

  it('meldet nichts bei "im selben Semester erlaubt", wenn die Voraussetzung ins selbe Semester verschoben wird', () => {
    const erlaubt = [kante(PROG1, SEMESTERPROJEKT, 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT')];
    expect(findBrokenPrerequisites(plaene, erlaubt, [], new Map([[prog1.id, 3]]), keineBestanden)).toEqual([]);
  });

  it('meldet den Nachfolger selbst, wenn er vor seine Voraussetzung verschoben wird (Semester nach dem Verschieben)', () => {
    expect(findBrokenPrerequisites(plaene, kanten, [], new Map([[semesterprojekt.id, 1]]), keineBestanden))
      .toEqual([{ text: 'Semesterprojekt (Semester 1)', info: 'Es fehlt dann: Programmierung 1' }]);
  });

  it('meldet nichts bei empfohlenen Voraussetzungen', () => {
    const empfohlen = [kante(PROG1, SEMESTERPROJEKT, 'EMPFOHLEN')];
    expect(findBrokenPrerequisites(plaene, empfohlen, [], new Map([[prog1.id, null]]), keineBestanden)).toEqual([]);
  });

  it('meldet nichts, wenn die Voraussetzung vorher schon nicht erfuellt war', () => {
    const vorher = [plan(1, 'Semester 1', [semesterprojekt]), plan(2, 'Semester 2', [prog1])];
    expect(findBrokenPrerequisites(vorher, kanten, [], new Map([[prog1.id, null]]), keineBestanden)).toEqual([]);
  });

  it('meldet nichts, wenn die Voraussetzung noch ein zweites Mal frueh genug eingeplant ist', () => {
    const zweimal = [plan(1, 'Semester 1', [prog1]), plan(2, 'Semester 2', [belegung(11, PROG1, 'Programmierung 1')]), plaene[2]];
    expect(findBrokenPrerequisites(zweimal, kanten, [], new Map([[prog1.id, null]]), keineBestanden)).toEqual([]);
  });

  it('zaehlt eine Belegung mit Versuch nur, wenn das Modul bestanden ist', () => {
    // Prog1 im 1. Semester mit Versuch, Wiederholung im 2. Semester wird entfernt
    const mitVersuch = [plan(1, 'Semester 1', [belegung(9, PROG1, 'Programmierung 1', true)]), plan(2, 'Semester 2', [prog1]), plaene[2]];
    const aenderung = new Map([[prog1.id, null]]);

    expect(findBrokenPrerequisites(mitVersuch, kanten, [], aenderung, keineBestanden)).toEqual(semesterprojektFehltProg1);
    expect(findBrokenPrerequisites(mitVersuch, kanten, [], aenderung, new Set([PROG1]))).toEqual([]);
  });

  it('meldet keinen Nachfolger, der schon einen Pruefungsversuch hat', () => {
    const gelaufen = [plaene[0], plaene[1], plan(3, 'Semester 3', [belegung(30, SEMESTERPROJEKT, 'Semesterprojekt', true)])];
    expect(findBrokenPrerequisites(gelaufen, kanten, [], new Map([[prog1.id, null]]), keineBestanden)).toEqual([]);
  });

  it('meldet beim Leeren keine Nachfolger, die im selben Semester mit entfernt werden', () => {
    const zusammen = [plan(1, 'Semester 1', [prog1, belegung(31, SEMESTERPROJEKT, 'Semesterprojekt')])];
    const erlaubt = [kante(PROG1, SEMESTERPROJEKT, 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT')];
    expect(findBrokenPrerequisites(zusammen, erlaubt, [], new Map([[10, null], [31, null]]), keineBestanden)).toEqual([]);
  });

  it('fasst mehrere fehlende Voraussetzungen eines Moduls in einer Zeile zusammen', () => {
    const mathe1 = belegung(12, MATHE1, 'Mathematik 1');
    const beide = [plan(1, 'Semester 1', [prog1, mathe1]), plaene[1], plaene[2]];
    const zweiKanten = [kante(PROG1, SEMESTERPROJEKT), kante(MATHE1, SEMESTERPROJEKT)];

    expect(findBrokenPrerequisites(beide, zweiKanten, [], new Map([[prog1.id, null], [mathe1.id, null]]), keineBestanden))
      .toEqual([{ text: 'Semesterprojekt (Semester 3)', info: 'Es fehlt dann: Programmierung 1, Mathematik 1' }]);
  });

  describe('ECTS', () => {
    // Bachelorarbeit im 3. Semester braucht 141 ECTS, laut Backend hat sie 145 (Prog1 zaehlt mit 5 ECTS mit)
    const bachelorarbeit = belegung(50, 9, 'Bachelorarbeit');
    const mitBa = [plan(1, 'Semester 1', [prog1]), plan(2, 'Semester 2'), plan(3, 'Semester 3', [bachelorarbeit])];
    function pruefung(achievedEcts: number, minimumEcts = 141, prerequisiteMode: PrerequisiteMode = 'NOTWENDIG') {
      const result: AllPrerequisitesOfModule = {
        id: 9, moduleNumber: 'B66', modulePrerequisites: [],
        ectsPrerequisites: [{ minimumEcts, achievedEcts, prerequisiteMode, fulfilled: achievedEcts >= minimumEcts }],
      };
      return [{ enrollment: bachelorarbeit, result }];
    }

    it('meldet das Modul, wenn durch das Entfernen die ECTS-Grenze unterschritten wird', () => {
      expect(findBrokenPrerequisites(mitBa, [], pruefung(145), new Map([[prog1.id, null]]), keineBestanden))
        .toEqual([{ text: 'Bachelorarbeit (Semester 3)', info: 'Es fehlt dann: mindestens 141 ECTS (dann 140)' }]);
    });

    it('meldet nichts, wenn die ECTS-Grenze danach noch erreicht ist', () => {
      expect(findBrokenPrerequisites(mitBa, [], pruefung(146), new Map([[prog1.id, null]]), keineBestanden)).toEqual([]);
    });

    it('meldet nichts, wenn die Belegung nur in ein Semester vor dem Modul verschoben wird', () => {
      expect(findBrokenPrerequisites(mitBa, [], pruefung(145), new Map([[prog1.id, 2]]), keineBestanden)).toEqual([]);
    });

    it('meldet nichts bei empfohlenen ECTS oder ohne Pruefergebnis', () => {
      expect(findBrokenPrerequisites(mitBa, [], pruefung(145, 141, 'EMPFOHLEN'), new Map([[prog1.id, null]]), keineBestanden)).toEqual([]);
      expect(findBrokenPrerequisites(mitBa, [], [], new Map([[prog1.id, null]]), keineBestanden)).toEqual([]);
    });

    it('rechnet beim Verschieben des Moduls selbst alle Belegungen mit, die dann nicht mehr davor liegen', () => {
      // Bachelorarbeit ins 1. Semester: Prog1 (5 ECTS) liegt dann nicht mehr davor
      expect(findBrokenPrerequisites(mitBa, [], pruefung(145), new Map([[bachelorarbeit.id, 1]]), keineBestanden))
        .toEqual([{ text: 'Bachelorarbeit (Semester 1)', info: 'Es fehlt dann: mindestens 141 ECTS (dann 140)' }]);
    });
  });
});
