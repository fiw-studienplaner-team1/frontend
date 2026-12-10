import { Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { getSemesterByDate, getSemesterLabel, SemesterCycle } from '../../models/semester-plan';

// Bisheriger Importpfad bleibt gueltig (z. B. fuer andere Dateien, die SemesterCycle von hier holen)
export type { SemesterCycle } from '../../models/semester-plan';

// Ein Eintrag im Dropdown
export interface SemesterOption {
  label: string;
  cycle: SemesterCycle;
  year: number;
}

// Erzeugt die Eintraege, beginnend mit dem aktuellen Semester, dann zurueck in die Vergangenheit
// (z. B. im Dezember 2026: WiSe 2026/27, SoSe 2026, WiSe 2025/26, ...).
// "today" ist nur fuer Tests gedacht.
export function buildSemesterOptions(yearsBack = 10, today = new Date()): SemesterOption[] {
  const options: SemesterOption[] = [];
  const start = getSemesterByDate(today);
  let cycle: SemesterCycle = start.cycle;
  let year = start.year;
  for (let i = 0; i < yearsBack * 2; i++) {
    options.push({ label: getSemesterLabel(cycle, year), cycle, year });
    // Ein Semester zurueck: vor dem Winter liegt der Sommer (gleiches Jahr),
    // vor dem Sommer liegt der Winter des Vorjahres
    if (cycle === 'WISE') {
      cycle = 'SOSE';
    } else {
      cycle = 'WISE';
      year -= 1;
    }
  }
  return options;
}

// Fertiges Dropdown zur Auswahl eines Semesters.
// Einbinden in ein Formular: <app-semester-select [control]="form.controls.semester" />
@Component({
  selector: 'app-semester-select',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  templateUrl: './semester-select.html',
})
export class SemesterSelect {
  // Das Formularfeld aus dem umgebenden Formular, in dem die Auswahl landet
  control = input.required<FormControl<SemesterOption | null>>();

  // Beschriftung des Feldes und Anzahl der Jahre, die zur Auswahl stehen
  label = input('Studienbeginn');
  yearsBack = input(10);

  // Die Eintraege des Dropdowns; werden neu berechnet, wenn sich yearsBack aendert
  options = computed(() => buildSemesterOptions(this.yearsBack()));

  // Zwei Optionen sind gleich, wenn Zyklus und Jahr uebereinstimmen
  // (damit ein vorausgewaehltes Semester im Dropdown gefunden wird)
  isSameSemester(a: SemesterOption | null, b: SemesterOption | null): boolean {
    return a?.cycle === b?.cycle && a?.year === b?.year;
  }
}