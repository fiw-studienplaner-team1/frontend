import { AllPrerequisitesOfModule, EctsPrerequisite, PredecessorModule, PrerequisiteMode } from '../../models/prerequisite';
import { buildPrerequisiteWarning } from './prerequisite-warning';

// Kleine Helfer, damit die Testfaelle nur zeigen, worauf es ankommt (Name, Modus, erfuellt)
function modul(moduleName: string, prerequisiteMode: PrerequisiteMode, fulfilled = false): PredecessorModule {
  return { moduleId: 1, moduleNumber: 'B1', moduleName, prerequisiteMode, enrollmentStatus: 'OFFEN', fulfilled };
}

function ects(minimumEcts: number, achievedEcts: number, prerequisiteMode: PrerequisiteMode, fulfilled = false): EctsPrerequisite {
  return { minimumEcts, achievedEcts, prerequisiteMode, fulfilled };
}

function ergebnis(modulePrerequisites: PredecessorModule[], ectsPrerequisites: EctsPrerequisite[] = []): AllPrerequisitesOfModule {
  return { id: 99, moduleNumber: 'B99', modulePrerequisites, ectsPrerequisites };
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
      sections: [{ heading: 'Für Mathe 3 fehlt dir noch:', items: ['Mathe 2'] }],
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
      sections: [{ heading: 'Für Mathe 3 wird empfohlen:', items: ['Mathe 1'] }],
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
      { heading: 'Für Mathe 3 fehlt dir noch:', items: ['Mathe 2'] },
      { heading: 'Außerdem empfohlen:', items: ['Mathe 1'] },
    ]);
  });

  it('fuehrt nur nicht erfuellte Voraussetzungen auf', () => {
    const warning = buildPrerequisiteWarning(
      'Mathe 3',
      ergebnis([modul('Mathe 2', 'NOTWENDIG'), modul('Mathe 1', 'NOTWENDIG', true)]),
    );

    expect(warning?.sections).toEqual([{ heading: 'Für Mathe 3 fehlt dir noch:', items: ['Mathe 2'] }]);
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
      'Mathe 2 (auch im selben Semester möglich)',
      'mindestens 60 ECTS (in deinem Plan bis dahin: 45) (auch im selben Semester möglich)',
    ]);
  });

  it('listet im Block erst die Module, dann die ECTS', () => {
    const warning = buildPrerequisiteWarning(
      'Mathe 3',
      ergebnis([modul('Mathe 2', 'NOTWENDIG')], [ects(60, 45, 'NOTWENDIG')]),
    );

    expect(warning?.sections?.[0].items).toEqual(['Mathe 2', 'mindestens 60 ECTS (in deinem Plan bis dahin: 45)']);
  });

  it('laesst empfohlene ECTS weg, solange notwendige ECTS offen sind, empfohlene Module aber nicht', () => {
    const warning = buildPrerequisiteWarning(
      'Bachelorarbeit',
      ergebnis([modul('Mathe 1', 'EMPFOHLEN')], [ects(141, 6, 'NOTWENDIG'), ects(151, 6, 'EMPFOHLEN')]),
    );

    expect(warning?.sections).toEqual([
      { heading: 'Für Bachelorarbeit fehlt dir noch:', items: ['mindestens 141 ECTS (in deinem Plan bis dahin: 6)'] },
      { heading: 'Außerdem empfohlen:', items: ['Mathe 1'] },
    ]);
  });

  it('zeigt empfohlene ECTS im soften Dialog, wenn die notwendigen ECTS erfuellt sind', () => {
    const warning = buildPrerequisiteWarning(
      'Bachelorarbeit',
      ergebnis([], [ects(141, 145, 'NOTWENDIG', true), ects(151, 145, 'EMPFOHLEN')]),
    );

    expect(warning?.title).toBe('Empfohlene Voraussetzungen nicht erfüllt');
    expect(warning?.sections).toEqual([
      { heading: 'Für Bachelorarbeit wird empfohlen:', items: ['mindestens 151 ECTS (in deinem Plan bis dahin: 145)'] },
    ]);
  });
});
