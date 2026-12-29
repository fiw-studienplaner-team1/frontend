import { PrerequisiteEdge, PrerequisiteMode } from '../../models/prerequisite';
import { Enrollment, SemesterPlan } from '../../models/semester-plan';
import { ConfirmDialogItem } from '../../shared/confirm-dialog/confirm-dialog';
import { EnrollmentPrerequisiteCheck } from '../../shared/module-enrollment/prerequisite-warning';

// Geplante Aenderung: Belegung (id) -> Ziel-Plan (id), null = Belegung wird entfernt
export type EnrollmentChanges = ReadonlyMap<number, number | null>;

// Belegung mit Semester (Index in der zeitlich sortierten Liste der Plaene) vor und nach der Aenderung, null = entfernt
interface Position {
  enrollment: Enrollment;
  before: number;
  after: number | null;
}

// Welche eingeplanten Module verlieren durch eine Aenderung (Entfernen, Verschieben, Semester leeren)
// eine notwendige Voraussetzung? Genutzt fuer den Warnhinweis, bevor der Planer die Aenderung ausfuehrt.
// - Module: Eine Voraussetzung gilt als erfuellt, wenn das Vorgaengermodul in einem frueheren Semester liegt
//   (bei NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT auch im selben) und nicht mit einem Versuch nicht bestanden ist.
// - ECTS: Ausgangswert ist achievedEcts aus der letzten Backend-Pruefung (checks). Dazu kommt nur die Differenz:
//   ECTS der Belegungen, die durch die Aenderung nicht mehr bzw. neu vor dem Modul liegen.
//   Ohne Pruefergebnis (Pruefung laeuft noch) werden die ECTS nicht geprueft.
// passedModuleIds: Module mit bestandenem Versuch; Belegungen mit Versuch zaehlen nur, wenn das Modul bestanden ist.
// Ergebnis: je betroffener Belegung eine Zeile, z. B. "Semesterprojekt (WiSe 2027/28)", das Fehlende im Tooltip.
export function findBrokenPrerequisites(
  plans: SemesterPlan[],
  edges: PrerequisiteEdge[],
  checks: EnrollmentPrerequisiteCheck[],
  changes: EnrollmentChanges,
  passedModuleIds: ReadonlySet<number>,
): ConfirmDialogItem[] {
  const indexByPlanId = new Map(plans.map((plan, index) => [plan.id, index]));
  const resultByEnrollmentId = new Map(checks.map((check) => [check.enrollment.id, check.result]));
  const positions: Position[] = plans.flatMap((plan, index) =>
    plan.modules.map((enrollment) => ({ enrollment, before: index, after: positionAfter(enrollment, index) })),
  );
  // Belegungen, die Voraussetzungen erfuellen koennen
  const counting = positions.filter((p) => !p.enrollment.hasExamAttempt || passedModuleIds.has(p.enrollment.moduleId));

  function positionAfter(enrollment: Enrollment, index: number): number | null {
    if (!changes.has(enrollment.id)) return index;
    const targetPlanId = changes.get(enrollment.id);
    return targetPlanId == null ? null : (indexByPlanId.get(targetPlanId) ?? null);
  }

  // Vorgaengermodule, die vorher frueh genug lagen und danach nicht mehr
  function missingModules(successor: Position): string[] {
    return edges
      .filter((edge) => edge.successorModuleId === successor.enrollment.moduleId && edge.prerequisiteMode !== 'EMPFOHLEN')
      .filter((edge) => {
        const predecessors = counting.filter((p) => p.enrollment.moduleId === edge.predecessorModuleId);
        const fulfilledBefore = predecessors.some((p) => isEarlier(p.before, successor.before, edge.prerequisiteMode));
        const fulfilledAfter = predecessors.some((p) => isEarlier(p.after, successor.after, edge.prerequisiteMode));
        return fulfilledBefore && !fulfilledAfter;
      })
      .map((edge) => positions.find((p) => p.enrollment.moduleId === edge.predecessorModuleId)?.enrollment.moduleName ?? '');
  }

  // Notwendige ECTS-Grenzen, die vorher erreicht waren und danach nicht mehr
  function missingEcts(successor: Position): string[] {
    const result = resultByEnrollmentId.get(successor.enrollment.id);
    return (result?.ectsPrerequisites ?? [])
      .filter((ects) => ects.fulfilled && ects.prerequisiteMode !== 'EMPFOHLEN')
      .flatMap((ects) => {
        const difference = counting.reduce((sum, p) => sum + p.enrollment.ects
          * (Number(isEarlier(p.after, successor.after, ects.prerequisiteMode)) - Number(isEarlier(p.before, successor.before, ects.prerequisiteMode))), 0);
        const achievedAfter = ects.achievedEcts + difference;
        return achievedAfter < ects.minimumEcts ? [`mindestens ${ects.minimumEcts} ECTS (dann ${achievedAfter})`] : [];
      });
  }

  // Nur Nachfolger, die danach noch eingeplant sind und noch keinen Versuch haben (schon gelaufen)
  return positions
    .filter((p) => p.after !== null && !p.enrollment.hasExamAttempt)
    .flatMap((successor) => {
      const missing = [...missingModules(successor), ...missingEcts(successor)];
      const semesterLabel = plans[successor.after ?? successor.before].semesterLabel; // Semester nach der Aenderung
      return missing.length > 0
        ? [{ text: `${successor.enrollment.moduleName} (${semesterLabel})`, info: `Es fehlt dann: ${missing.join(', ')}` }]
        : [];
    });
}

// Liegt der Vorgaenger frueh genug? null = Belegung entfernt, zaehlt nie
function isEarlier(predecessor: number | null, successor: number | null, mode: PrerequisiteMode): boolean {
  if (predecessor === null || successor === null) return false;
  return predecessor < successor || (predecessor === successor && mode === 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT');
}
