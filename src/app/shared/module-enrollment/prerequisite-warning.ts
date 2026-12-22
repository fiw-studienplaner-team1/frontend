import { AllPrerequisitesOfModule, EctsPrerequisite, PredecessorModule, PrerequisiteMode } from '../../models/prerequisite';
import { ConfirmDialogData, ConfirmDialogSection } from '../confirm-dialog/confirm-dialog';

// Baut aus dem Ergebnis der Voraussetzungspruefung (GET /prerequisites/{moduleId}) den passenden Warn-Dialog.
// Aufgefuehrt wird nur, was fulfilled: false hat (ob erfuellt, entscheidet das Backend):
// - mindestens eine notwendige Voraussetzung offen: strenger Dialog mit Checkbox,
//   offene empfohlene Voraussetzungen stehen darunter im Block "Außerdem empfohlen"
// - sonst mindestens eine empfohlene Voraussetzung offen: softer Dialog ohne Checkbox
// - alles erfuellt: null (kein Dialog, direkt einplanen)
// Solange notwendige ECTS offen sind, werden empfohlene ECTS nicht aufgefuehrt (sonst zwei fast gleiche ECTS-Zeilen).
export function buildPrerequisiteWarning(moduleName: string, result: AllPrerequisitesOfModule): ConfirmDialogData | null {
  const isRequired = (mode: PrerequisiteMode) => mode !== 'EMPFOHLEN';
  const isRecommended = (mode: PrerequisiteMode) => mode === 'EMPFOHLEN';

  const requiredEcts = openEctsLines(result, isRequired);
  const required = [...openModuleLines(result, isRequired), ...requiredEcts];
  const recommended = [
    ...openModuleLines(result, isRecommended),
    ...(requiredEcts.length > 0 ? [] : openEctsLines(result, isRecommended)),
  ];

  if (required.length > 0) {
    const sections: ConfirmDialogSection[] = [{ heading: `Für ${moduleName} fehlt dir noch:`, items: required }];
    if (recommended.length > 0) {
      sections.push({ heading: 'Außerdem empfohlen:', items: recommended });
    }
    return {
      title: 'Notwendige Voraussetzungen nicht erfüllt',
      sections,
      acknowledgeText: 'Ich weiß, dass ich das Modul so nicht belegen kann, und möchte es trotzdem einplanen.',
      confirmText: 'Trotzdem einplanen',
      cancelText: 'Abbrechen',
      confirmStyle: 'danger',
    };
  }

  if (recommended.length > 0) {
    return {
      title: 'Empfohlene Voraussetzungen nicht erfüllt',
      sections: [{ heading: `Für ${moduleName} wird empfohlen:`, items: recommended }],
      note: 'Du kannst das Modul trotzdem einplanen.',
      confirmText: 'Trotzdem einplanen',
      cancelText: 'Abbrechen',
      confirmStyle: 'normal',
    };
  }

  return null;
}

// Offene Modul-Voraussetzungen eines Blocks als Aufzaehlungszeilen
function openModuleLines(result: AllPrerequisitesOfModule, inBlock: (mode: PrerequisiteMode) => boolean): string[] {
  return result.modulePrerequisites
    .filter((m) => !m.fulfilled && inBlock(m.prerequisiteMode))
    .map((m) => moduleLine(m));
}

// Offene ECTS-Voraussetzungen eines Blocks als Aufzaehlungszeilen
function openEctsLines(result: AllPrerequisitesOfModule, inBlock: (mode: PrerequisiteMode) => boolean): string[] {
  return result.ectsPrerequisites
    .filter((e) => !e.fulfilled && inBlock(e.prerequisiteMode))
    .map((e) => ectsLine(e));
}

function moduleLine(module: PredecessorModule): string {
  return module.moduleName + sameSemesterHint(module.prerequisiteMode);
}

function ectsLine(ects: EctsPrerequisite): string {
  return `mindestens ${ects.minimumEcts} ECTS (in deinem Plan bis dahin: ${ects.achievedEcts})` + sameSemesterHint(ects.prerequisiteMode);
}

// Zusatz fuer notwendige Voraussetzungen, die auch im selben Semester belegt werden duerfen
function sameSemesterHint(mode: PrerequisiteMode): string {
  return mode === 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT' ? ' (auch im selben Semester möglich)' : '';
}
