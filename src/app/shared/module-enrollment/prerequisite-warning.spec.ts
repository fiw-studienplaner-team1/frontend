import { AllPrerequisitesOfModule, EctsPrerequisite, EnrollmentStatus, PredecessorModule, PrerequisiteMode } from '../../models/prerequisite';
import { buildPrerequisiteWarning } from './prerequisite-warning';

// Kleine Helfer, damit die Testfaelle nur zeigen, worauf es ankommt (Name, Modus, erfuellt)
function modul(moduleName: string, prerequisiteMode: PrerequisiteMode, fulfilled = false, enrollmentStatus: EnrollmentStatus = 'OFFEN'): PredecessorModule {
  return { moduleId: 1, moduleNumber: 'B1', moduleName, prerequisiteMode, enrollmentStatus, fulfilled };
}

// Erwartete Zeilen: Modulzeilen haben den Stand im Tooltip (info), ECTS-Zeilen nicht
const zeile = (text: string, info = 'Noch nicht eingeplant.') => ({ text, info });
const ectsZeile = (text: string) => ({ text });

function ects(minimumEcts: number, achievedEcts: number, prerequisiteMode: PrerequisiteMode, fulfilled = false): EctsPrerequisite {
  return { minimumEcts, achievedEcts, prerequisiteMode, fulfilled };
}

function ergebnis(
  modulePrerequisites: PredecessorModule[],
  ectsPrerequisites: EctsPrerequisite[] = [],
  moduleNumber = 'B99',
): AllPrerequisitesOfModule {
  return { id: 99, moduleNumber, modulePrerequisites, ectsPrerequisites };
}

// Bachelorarbeit (B66): notwendig 141 ECTS, empfohlen 151 ECTS. Ob erfuellt, liefert das Backend (fulfilled).
function bachelorarbeit(achievedEcts: number, modulePrerequisites: PredecessorModule[] = []): AllPrerequisitesOfModule {
  return ergebnis(
    modulePrerequisites,
    [ects(141, achievedEcts, 'NOTWENDIG', achievedEcts >= 141), ects(151, achievedEcts, 'EMPFOHLEN', achievedEcts >= 151)],
    'B66',
  );
}

describe('buildPrerequisiteWarning', () => {
  it('liefert null, wenn es keine Voraussetzungen gibt', () => {
    expect(buildPrerequisiteWarning('Mathe 3', ergebnis([]))).toBeNull();
  });

  it('liefert null, wenn alle Voraussetzungen erfuellt sind', () => {
    const result = ergebnis(
      [modul('Mathe 2', 'NOTWENDIG', true), modul('Mathe 1', 'EMPFOHLEN', true)],
      [ects(60, 70, 'NOTWENDIG', true)],
    );

    expect(buildPrerequisiteWarning('Mathe 3', result)).toBeNull();
  });

  it('zeigt bei offener notwendiger Voraussetzung den strengen Dialog mit Checkbox und rotem Button', () => {
    const warning = buildPrerequisiteWarning('Mathe 3', ergebnis([modul('Mathe 2', 'NOTWENDIG')]));

    expect(warning).toEqual({
      title: 'Notwendige Voraussetzungen nicht erfüllt',
      sections: [{ heading: 'Für Mathe 3 fehlt dir noch:', items: [zeile('Mathe 2')] }],
      acknowledgeText: 'Ich weiß, dass ich das Modul so nicht belegen kann, und möchte es trotzdem einplanen.',
      confirmText: 'Trotzdem einplanen',
      cancelText: 'Abbrechen',
      confirmStyle: 'danger',
    });
  });

  it('zeigt bei nur offenen empfohlenen Voraussetzungen den soften Dialog ohne Checkbox', () => {
    const warning = buildPrerequisiteWarning('Mathe 3', ergebnis([modul('Mathe 1', 'EMPFOHLEN')]));

    expect(warning).toEqual({
      title: 'Empfohlene Voraussetzungen nicht erfüllt',
      sections: [{ heading: 'Für Mathe 3 wird empfohlen:', items: [zeile('Mathe 1')] }],
      note: 'Du kannst das Modul trotzdem einplanen.',
      confirmText: 'Trotzdem einplanen',
      cancelText: 'Abbrechen',
      confirmStyle: 'normal',
    });
  });

  it('listet im strengen Dialog offene empfohlene Voraussetzungen im Block "Außerdem empfohlen"', () => {
    const warning = buildPrerequisiteWarning(
      'Mathe 3',
      ergebnis([modul('Mathe 2', 'NOTWENDIG'), modul('Mathe 1', 'EMPFOHLEN')]),
    );

    expect(warning?.sections).toEqual([
      { heading: 'Für Mathe 3 fehlt dir noch:', items: [zeile('Mathe 2')] },
      { heading: 'Außerdem empfohlen:', items: [zeile('Mathe 1')] },
    ]);
  });

  it('fuehrt nur nicht erfuellte Voraussetzungen auf', () => {
    const warning = buildPrerequisiteWarning(
      'Mathe 3',
      ergebnis([modul('Mathe 2', 'NOTWENDIG'), modul('Mathe 1', 'NOTWENDIG', true)]),
    );

    expect(warning?.sections).toEqual([{ heading: 'Für Mathe 3 fehlt dir noch:', items: [zeile('Mathe 2')] }]);
  });

  it('ordnet "im selben Semester erlaubt" dem strengen Block zu und haengt den Hinweis an', () => {
    const warning = buildPrerequisiteWarning(
      'Mathe 3',
      ergebnis(
        [modul('Mathe 2', 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT')],
        [ects(60, 45, 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT')],
      ),
    );

    expect(warning?.title).toBe('Notwendige Voraussetzungen nicht erfüllt');
    expect(warning?.sections?.[0].items).toEqual([
      zeile('Mathe 2', 'Noch nicht eingeplant. Darf auch im selben Semester liegen.'),
      ectsZeile('mindestens 60 ECTS (in deinem Plan mit diesem Semester: 45)'),
    ]);
  });

  it.each<[EnrollmentStatus, string]>([
    ['OFFEN', 'Noch nicht eingeplant.'],
    ['NICHT_BESTANDEN', 'Noch nicht eingeplant.'],
    ['BELEGT', 'Erst nach diesem Semester eingeplant.'],
  ])('zeigt bei Stand %s im Tooltip "%s"', (status, info) => {
    const warning = buildPrerequisiteWarning('Mathe 3', ergebnis([modul('Mathe 2', 'NOTWENDIG', false, status)]));

    expect(warning?.sections?.[0].items).toEqual([zeile('Mathe 2', info)]);
  });

  it('listet im Block erst die Module, dann die ECTS', () => {
    const warning = buildPrerequisiteWarning(
      'Mathe 3',
      ergebnis([modul('Mathe 2', 'NOTWENDIG')], [ects(60, 45, 'NOTWENDIG')]),
    );

    expect(warning?.sections?.[0].items).toEqual([zeile('Mathe 2'), ectsZeile('mindestens 60 ECTS (in deinem Plan bis dahin: 45)')]);
  });

  it('laesst empfohlene ECTS weg, solange notwendige ECTS offen sind, empfohlene Module aber nicht', () => {
    const warning = buildPrerequisiteWarning(
      'Bachelorarbeit',
      ergebnis([modul('Mathe 1', 'EMPFOHLEN')], [ects(141, 6, 'NOTWENDIG'), ects(151, 6, 'EMPFOHLEN')]),
    );

    expect(warning?.sections).toEqual([
      { heading: 'Für Bachelorarbeit fehlt dir noch:', items: [ectsZeile('mindestens 141 ECTS (in deinem Plan bis dahin: 6)')] },
      { heading: 'Außerdem empfohlen:', items: [zeile('Mathe 1')] },
    ]);
  });

  it('zeigt empfohlene ECTS im soften Dialog, wenn die notwendigen ECTS erfuellt sind', () => {
    const warning = buildPrerequisiteWarning(
      'Mathe 3',
      ergebnis([], [ects(141, 145, 'NOTWENDIG', true), ects(151, 145, 'EMPFOHLEN')]),
    );

    expect(warning?.title).toBe('Empfohlene Voraussetzungen nicht erfüllt');
    expect(warning?.sections).toEqual([
      { heading: 'Für Mathe 3 wird empfohlen:', items: [ectsZeile('mindestens 151 ECTS (in deinem Plan bis dahin: 145)')] },
    ]);
  });

  describe('Bachelorarbeit (B66)', () => {
    const thesisMessage = (achievedEcts: number) =>
      `Für Bachelorarbeit brauchst du 151 ECTS, in deinem Plan sind es bis dahin ${achievedEcts}. `
      + 'Auf Antrag beim Prüfungsausschuss kannst du das Modul auch schon ab 141 ECTS belegen.';

    it.each([141, 145, 150])('zeigt mit %i ECTS den soften Dialog mit dem Hinweis auf den Antrag', (achievedEcts) => {
      expect(buildPrerequisiteWarning('Bachelorarbeit', bachelorarbeit(achievedEcts))).toEqual({
        title: 'Empfohlene Voraussetzungen nicht erfüllt',
        message: thesisMessage(achievedEcts),
        sections: [],
        note: 'Du kannst das Modul trotzdem einplanen.',
        confirmText: 'Trotzdem einplanen',
        cancelText: 'Abbrechen',
        confirmStyle: 'normal',
      });
    });

    it('zeigt unter 141 ECTS den strengen Dialog mit demselben Hinweis statt der ECTS-Zeile', () => {
      const warning = buildPrerequisiteWarning('Bachelorarbeit', bachelorarbeit(140));

      expect(warning?.title).toBe('Notwendige Voraussetzungen nicht erfüllt');
      expect(warning?.message).toBe(thesisMessage(140));
      expect(warning?.sections).toEqual([]);
    });

    it('zeigt ab 151 ECTS keinen Dialog', () => {
      expect(buildPrerequisiteWarning('Bachelorarbeit', bachelorarbeit(151))).toBeNull();
    });

    it('listet offene empfohlene Module weiter auf', () => {
      const warning = buildPrerequisiteWarning('Bachelorarbeit', bachelorarbeit(145, [modul('Mathe 1', 'EMPFOHLEN')]));

      expect(warning?.sections).toEqual([{ heading: 'Für Bachelorarbeit wird empfohlen:', items: [zeile('Mathe 1')] }]);
    });
  });
});
