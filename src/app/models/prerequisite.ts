export type PrerequisiteMode = 'NOTWENDIG' | 'EMPFOHLEN';

// Wird spater fuer die Semesterplanvalidierung gebraucht
/* export interface Prerequisite {
  moduleId: number;
  moduleNumber: string;
  prerequisiteMode: PrerequisiteMode;
}*/

export interface PrerequisiteEdge {
  predecessorModuleId: number;
  successorModuleId: number;
  prerequisiteMode: PrerequisiteMode;
  id: number;
  predecessorModuleNumber: string;
  successorModuleNumber: string;
}
