import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

// Button "Semester planen": fuehrt zum Modulplaner.
// Eigene Komponente, weil er zweimal vorkommt: am Desktop rechts im Begruessungsbanner,
// am Handy als breiter Button unter den Kacheln (welcher gerade sichtbar ist, regelt das CSS der Eltern).
@Component({
  imports: [MatButtonModule, MatIconModule, RouterLink],
  selector: 'app-plan-semester-button',
  styleUrl: './plan-semester-button.css',
  templateUrl: './plan-semester-button.html',
})
export class PlanSemesterButton {}
