export type PrerequisiteMode = 'NOTWENDIG' | 'EMPFOHLEN' | 'NOTWENDIG_ABER_IM_GLEICHEN_SEMESTER_ERLAUBT';
export type EnrollmentStatus = 'BESTANDEN' | 'BELEGT' | 'NICHT_BESTANDEN' | 'OFFEN'; 

export interface PredecessorModule{
  moduleId: number;
  moduleNumber: string;
  prerequisiteMode: PrerequisiteMode;
  moduleName: string;
  enrollmentStatus: EnrollmentStatus;
  fulfilled: boolean;
}

export interface EctsPrerequisite{
  minimumEcts: number;
  prerequisiteMode: PrerequisiteMode;
  achievedEcts: number;
  fulfilled: boolean;
}

export interface AllPrerequisitesOfModule{
  id: number;
  moduleNumber: string;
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
