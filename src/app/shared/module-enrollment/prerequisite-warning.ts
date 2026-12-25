import { AllPrerequisitesOfModule, EctsPrerequisite, PredecessorModule, PrerequisiteMode } from '../../models/prerequisite';
import { ConfirmDialogData, ConfirmDialogItem, ConfirmDialogSection } from '../confirm-dialog/confirm-dialog';

// Modulnummer der Bachelorarbeit: regulaer ab den empfohlenen ECTS, auf Antrag schon ab den notwendigen.
// TODO: Uebergangsloesung, weil das Backend diesen Fall noch nicht kennzeichnet. Besser markiert das Backend
// die Voraussetzung mit einem eigenen PrerequisiteMode (wie NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT),
// dann faellt die feste Modulnummer hier weg. Sie ist ausserdem nur zusammen mit der StuPO eindeutig.
const BACHELOR_THESIS_MODULE_NUMBER = 'B66';

const isRequired = (mode: PrerequisiteMode) => mode !== 'EMPFOHLEN';
const isRecommended = (mode: PrerequisiteMode) => mode === 'EMPFOHLEN';
const isSameSemesterAllowed = (mode: PrerequisiteMode) => mode === 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT';

// Baut aus dem Ergebnis der Voraussetzungspruefung (GET /prerequisites/{moduleId}) den passenden Warn-Dialog.
// Aufgefuehrt wird nur, was fulfilled: false hat (ob erfuellt, entscheidet das Backend):
// - mindestens eine notwendige Voraussetzung offen: strenger Dialog mit Checkbox,
//   offene empfohlene Voraussetzungen stehen darunter im Block "Außerdem empfohlen"
// - sonst mindestens eine empfohlene Voraussetzung offen: softer Dialog ohne Checkbox
// - alles erfuellt: null (kein Dialog, direkt einplanen)
// Solange notwendige ECTS offen sind, werden empfohlene ECTS nicht aufgefuehrt (sonst zwei fast gleiche ECTS-Zeilen).
// Bei der Bachelorarbeit erklaert ein Satz oben im Dialog die ECTS samt Antrag, dann gibt es keine ECTS-Zeilen.
export function buildPrerequisiteWarning(moduleName: string, result: AllPrerequisitesOfModule): ConfirmDialogData | null {
  const thesisMessage = getThesisMessage(moduleName, result);
  const ects = thesisMessage ? [] : result.ectsPrerequisites;

  const requiredEcts = openLines(ects, isRequired, ectsLine);
  const required = [...openLines(result.modulePrerequisites, isRequired, moduleLine), ...requiredEcts];
  const recommended = [
    ...openLines(result.modulePrerequisites, isRecommended, moduleLine),
    ...(requiredEcts.length > 0 ? [] : openLines(ects, isRecommended, ectsLine)),
  ];
  const hasOpenRequired = [...result.modulePrerequisites, ...result.ectsPrerequisites]
    .some((p) => !p.fulfilled && isRequired(p.prerequisiteMode));

  const base = { message: thesisMessage, confirmText: 'Trotzdem einplanen', cancelText: 'Abbrechen' };
  if (hasOpenRequired) {
    return {
      ...base,
      title: 'Notwendige Voraussetzungen nicht erfüllt',
      sections: toSections([`Für ${moduleName} fehlt dir noch:`, required], ['Außerdem empfohlen:', recommended]),
      acknowledgeText: 'Ich weiß, dass ich das Modul so nicht belegen kann, und möchte es trotzdem einplanen.',
      confirmStyle: 'danger',
    };
  }
  if (recommended.length > 0 || thesisMessage) {
    return {
      ...base,
      title: 'Empfohlene Voraussetzungen nicht erfüllt',
      sections: toSections([`Für ${moduleName} wird empfohlen:`, recommended]),
      note: 'Du kannst das Modul trotzdem einplanen.',
      confirmStyle: 'normal',
    };
  }
  return null;
}

// Satz zu den ECTS der Bachelorarbeit, undefined bei anderen Modulen oder wenn die empfohlenen ECTS erreicht sind
function getThesisMessage(moduleName: string, result: AllPrerequisitesOfModule): string | undefined {
  const regular = result.ectsPrerequisites.find((e) => isRecommended(e.prerequisiteMode));
  const withApplication = result.ectsPrerequisites.find((e) => isRequired(e.prerequisiteMode));
  if (result.moduleNumber !== BACHELOR_THESIS_MODULE_NUMBER || !regular || regular.fulfilled || !withApplication) {
    return undefined;
  }
  return `Für ${moduleName} brauchst du ${regular.minimumEcts} ECTS, in deinem Plan sind es bis dahin ${regular.achievedEcts}. `
    + `Auf Antrag beim Prüfungsausschuss kannst du das Modul auch schon ab ${withApplication.minimumEcts} ECTS belegen.`;
}

// Offene Voraussetzungen eines Blocks als Aufzaehlungszeilen
function openLines<T extends PredecessorModule | EctsPrerequisite>(
  prerequisites: T[],
  inBlock: (mode: PrerequisiteMode) => boolean,
  toLine: (prerequisite: T) => ConfirmDialogItem,
): ConfirmDialogItem[] {
  return prerequisites.filter((p) => !p.fulfilled && inBlock(p.prerequisiteMode)).map((p) => toLine(p));
}

// Nur Abschnitte mit mindestens einer Zeile
function toSections(...sections: [heading: string, items: ConfirmDialogItem[]][]): ConfirmDialogSection[] {
  return sections.filter(([, items]) => items.length > 0).map(([heading, items]) => ({ heading, items }));
}

// Stand im Tooltip. Nicht bestanden zaehlt wie nicht eingeplant: Das Modul ist dann einfach wieder offen.
function moduleLine(module: PredecessorModule): ConfirmDialogItem {
  const status = module.enrollmentStatus === 'BELEGT' ? 'Erst nach diesem Semester eingeplant.' : 'Noch nicht eingeplant.';
  const sameSemester = isSameSemesterAllowed(module.prerequisiteMode) ? ' Darf auch im selben Semester liegen.' : '';
  return { text: module.moduleName, info: status + sameSemester };
}

// Bei "im selben Semester erlaubt" zaehlen die ECTS dieses Semesters mit
function ectsLine(ects: EctsPrerequisite): ConfirmDialogItem {
  const plan = isSameSemesterAllowed(ects.prerequisiteMode) ? 'mit diesem Semester' : 'bis dahin';
  return { text: `mindestens ${ects.minimumEcts} ECTS (in deinem Plan ${plan}: ${ects.achievedEcts})` };
}
