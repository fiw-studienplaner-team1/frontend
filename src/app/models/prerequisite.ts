// NOTWENDIG_AUF_ANTRAG: Grenze, die nur mit Antrag beim Pruefungsausschuss gilt (Bachelorarbeit)
export type PrerequisiteMode = 'NOTWENDIG' | 'EMPFOHLEN' | 'NOTWENDIG_ABER_IM_SELBEN_SEMESTER_ERLAUBT' | 'NOTWENDIG_AUF_ANTRAG';
export type EnrollmentStatus = 'BESTANDEN' | 'BELEGT' | 'NICHT_BESTANDEN' | 'OFFEN'; 

export interface PredecessorModule{
  moduleId: number;
  moduleNumber: string;
  prerequisiteMode: PrerequisiteMode;
  moduleName: string;
  enrollmentStatus: EnrollmentStatus;
  semesterLabel: string | null; // Semester, in dem das Modul liegt; null = nicht eingeplant
  fulfilled: boolean;
  newlyBroken: boolean; // notwendig und faellt erst durch die geplanten Aenderungen weg
}

export interface EctsPrerequisite{
  minimumEcts: number;
  prerequisiteMode: PrerequisiteMode;
  achievedEcts: number;
  fulfilled: boolean;
  newlyBroken: boolean; // notwendig und faellt erst durch die geplanten Aenderungen weg
}

// Geplante Aenderung fuer POST /prerequisites/check (Backend: PlannedChangeDTO). Wird nur durchgespielt, nicht gespeichert.
export type PlannedChange =
  | { moduleId: number; targetSemesterPlanId: number } // einplanen
  | { enrollmentId: number; targetSemesterPlanId: number } // verschieben
  | { enrollmentId: number }; // entfernen

// Voraussetzungen einer Belegung nach den geplanten Aenderungen (Backend: EnrollmentPrerequisitesResponseDTO)
export interface EnrollmentPrerequisites {
  enrollmentId: number | null; // null, wenn das Modul erst eingeplant werden soll
  semesterPlanId: number; // Plan, in dem das Modul nach den Aenderungen liegt
  moduleId: number;
  moduleNumber: string;
  moduleName: string;
  ectsPrerequisites: EctsPrerequisite[];
  modulePrerequisites: PredecessorModule[];
}

export interface PrerequisiteEdge {
  predecessorModuleId: number;
  successorModuleId: number;
  prerequisiteMode: PrerequisiteMode;
  id: number;
  predecessorModuleNumber: string;
  successorModuleNumber: string;
}
