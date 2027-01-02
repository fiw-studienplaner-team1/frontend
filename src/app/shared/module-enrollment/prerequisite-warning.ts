import { AllPrerequisitesOfModule, EctsPrerequisite, PredecessorModule, PrerequisiteMode } from '../../models/prerequisite';
import { Enrollment } from '../../models/semester-plan';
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
export function buildPrerequisiteWarning(moduleName: string, result: AllPrerequisitesOfModule): ConfirmDialogData | null {
  const { required, recommended } = getOpenPrerequisites(result);

  const base = { confirmText: 'Trotzdem einplanen', cancelText: 'Abbrechen' };
  if (required.length > 0) {
    return {
      ...base,
      title: 'Notwendige Voraussetzungen nicht erfüllt',
      sections: toSections([`Für ${moduleName} fehlt dir noch:`, required], ['Außerdem empfohlen:', recommended]),
      acknowledgeText: 'Trotz fehlender notwendiger Voraussetzungen einplanen',
      confirmStyle: 'danger',
    };
  }
  if (recommended.length > 0) {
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

// Stand der Voraussetzungen eines Semesterplans, fuer das Icon in der Semesterkachel:
// ok = alles erfuellt, recommended = nur empfohlene offen, required = mindestens eine notwendige offen
export type PrerequisiteStatus = 'ok' | 'recommended' | 'required';

export interface PlanPrerequisiteStatus {
  status: PrerequisiteStatus;
  tooltip: string; // je Modul mit offenen Voraussetzungen eine Zeile
}

// Pruefergebnis einer Belegung (GET /prerequisites/{moduleId} mit dem Plan der Belegung)
export interface EnrollmentPrerequisiteCheck {
  enrollment: Enrollment;
  result: AllPrerequisitesOfModule;
}

// Fasst die Pruefergebnisse aller geprueften Belegungen eines Plans zusammen.
// Offen ist dieselbe Auswahl wie im Warn-Dialog (getOpenPrerequisites), damit Icon und Dialog gleich urteilen.
export function buildPlanPrerequisiteStatus(checks: EnrollmentPrerequisiteCheck[]): PlanPrerequisiteStatus {
  const open = checks.map(({ enrollment, result }) => ({ moduleName: enrollment.moduleName, ...getOpenPrerequisites(result) }));
  const lines = open.flatMap(({ moduleName, required, recommended }) => [
    ...(required.length > 0 ? [`${moduleName} – notwendig: ${itemTexts(required)}`] : []),
    ...(recommended.length > 0 ? [`${moduleName} – empfohlen: ${itemTexts(recommended)}`] : []),
  ]);
  if (open.some((o) => o.required.length > 0)) return { status: 'required', tooltip: lines.join('\n') };
  if (lines.length > 0) return { status: 'recommended', tooltip: lines.join('\n') };
  return { status: 'ok', tooltip: 'Alle Voraussetzungen erfüllt' };
}

// Offene Voraussetzungen als Zeilen, aufgeteilt in notwendig und empfohlen.
// Solange notwendige ECTS offen sind, werden empfohlene ECTS nicht aufgefuehrt (sonst zwei fast gleiche ECTS-Zeilen).
function getOpenPrerequisites(result: AllPrerequisitesOfModule): { required: ConfirmDialogItem[]; recommended: ConfirmDialogItem[] } {
  const ects = getDisplayedEcts(result);
  const requiredEcts = openLines(ects, isRequired, ectsLine);
  return {
    required: [...openLines(result.modulePrerequisites, isRequired, moduleLine), ...requiredEcts],
    recommended: [
      ...openLines(result.modulePrerequisites, isRecommended, moduleLine),
      ...(requiredEcts.length > 0 ? [] : openLines(ects, isRecommended, ectsLine)),
    ],
  };
}

function itemTexts(items: ConfirmDialogItem[]): string {
  return items.map((item) => item.text).join(', ');
}

// ECTS-Voraussetzung mit optionalem Tooltip-Text
type DisplayedEcts = EctsPrerequisite & { info?: string };

// Bachelorarbeit: nur eine ECTS-Zeile mit der regulaeren Grenze, die Grenze mit Antrag steht im Tooltip.
// Die Zeile ist notwendig, solange auch die Grenze mit Antrag noch offen ist, sonst empfohlen.
function getDisplayedEcts(result: AllPrerequisitesOfModule): DisplayedEcts[] {
  const regular = result.ectsPrerequisites.find((e) => isRecommended(e.prerequisiteMode));
  const withApplication = result.ectsPrerequisites.find((e) => isRequired(e.prerequisiteMode));
  if (result.moduleNumber !== BACHELOR_THESIS_MODULE_NUMBER || !regular || !withApplication) {
    return result.ectsPrerequisites;
  }
  return [{
    ...regular,
    prerequisiteMode: withApplication.fulfilled ? regular.prerequisiteMode : withApplication.prerequisiteMode,
    info: `Auf Antrag beim Prüfungsausschuss reichen ${withApplication.minimumEcts} ECTS.`,
  }];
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
  const status = module.enrollmentStatus === 'BELEGT' ? 'Nicht vor diesem Semester eingeplant.' : 'Noch nicht eingeplant.';
  const sameSemester = isSameSemesterAllowed(module.prerequisiteMode) ? ' Darf auch im selben Semester liegen.' : '';
  return { text: module.moduleName, info: status + sameSemester };
}

// Bei "im selben Semester erlaubt" zaehlen die ECTS dieses Semesters mit
function ectsLine(ects: DisplayedEcts): ConfirmDialogItem {
  const plan = isSameSemesterAllowed(ects.prerequisiteMode) ? 'mit diesem Semester' : 'bis dahin';
  return { text: `mindestens ${ects.minimumEcts} ECTS (in deinem Plan ${plan}: ${ects.achievedEcts})`, info: ects.info };
}
