
export type SemesterProgressStatus = 'completed'| 'current' | 'open';


export interface SemesterProgressItem {
    semesterNumber: number;
    termLabel: string;
    status: SemesterProgressStatus;
    progressPercent: number;
}

export const SEMESTER_PROGRESS_STATUS_LABEL: Record<SemesterProgressStatus, string> = {
    completed: 'abgeschlossen',
    current: 'aktuell',
    open: 'offen',
};