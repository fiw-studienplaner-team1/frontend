import { Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { Cycle } from '../../models/module';

// Ein Semester ist immer Winter- oder Sommersemester ('SONST' gibt es nur bei Modulen)
export type SemesterCycle = Exclude<Cycle, 'SONST'>;

// Ein Eintrag im Dropdown
export interface SemesterOption {
  label: string;
  cycle: SemesterCycle;
  year: number;
}

// Kurzschreibweise wie im Backend: "WiSe 2026/27" bzw. "SoSe 2026"
export function getSemesterLabel(cycle: SemesterCycle, year: number): string {
  return cycle === 'WISE' ? `WiSe ${year}/${String(year + 1).slice(2)}` : `SoSe ${year}`;
}

// Erzeugt die Eintraege fuer die letzten Jahre, neueste zuerst
// (WiSe 2026/27, SoSe 2026, WiSe 2025/26, ...)
export function buildSemesterOptions(yearsBack = 10): SemesterOption[] {
  const options: SemesterOption[] = [];
  const thisYear = new Date().getFullYear();
  for (let year = thisYear; year > thisYear - yearsBack; year--) {
    options.push({ label: getSemesterLabel('WISE', year), cycle: 'WISE', year });
    options.push({ label: getSemesterLabel('SOSE', year), cycle: 'SOSE', year });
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