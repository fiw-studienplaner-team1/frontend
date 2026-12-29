import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { LoadStatus } from '../../models/load-status';
import { SemesterOfStudy as SemesterOfStudyData } from '../../models/student';
import { StudentApi } from '../../services/student-api';

// Zeigt das Fachsemester der angemeldeten Studentin, z. B. "Semester 3/6".
// Laedt die Daten selbst, deshalb reicht auf jeder Seite <app-semester-of-study />.
// Konten ohne Studierendenprofil (404, z. B. Lehrende) sehen nichts: Fuer sie gibt es kein Fachsemester.
@Component({
  selector: 'app-semester-of-study',
  templateUrl: './semester-of-study.html',
})
export class SemesterOfStudy implements OnInit {
  private readonly studentApi = inject(StudentApi);

  semester = signal<SemesterOfStudyData | null>(null);
  status = signal<LoadStatus | 'not-found'>('loading');

  ngOnInit(): void {
    this.studentApi.getSemesterOfStudy().subscribe({
      next: (data) => {
        this.semester.set(data);
        this.status.set('ok');
      },
      error: (err: HttpErrorResponse) => {
        this.status.set(err.status === 404 ? 'not-found' : 'error');
      },
    });
  }
}
