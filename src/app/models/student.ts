// Fachsemester der angemeldeten Studentin, wie es GET /students/me/semester-of-study liefert.
// semesterOfStudy kann groesser als standardPeriod sein (z. B. 8 von 6).
export interface SemesterOfStudy {
  semesterOfStudy: number;
  standardPeriod: number; // Regelstudienzeit in Semestern
}
