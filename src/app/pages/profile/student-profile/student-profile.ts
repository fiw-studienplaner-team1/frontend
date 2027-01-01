import { Component } from '@angular/core';
import { SemesterOfStudy } from '../../../shared/semester-of-study/semester-of-study';

// Abschnitt fuer Studentinnen auf der Profilseite
// TODO: Studiendaten anzeigen und bearbeiten, z. B. Startsemester (Fachsemester steht schon da)
@Component({
  selector: 'app-student-profile',
  imports: [SemesterOfStudy],
  templateUrl: './student-profile.html',
})
export class StudentProfile {}
