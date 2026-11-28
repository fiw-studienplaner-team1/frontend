import { Component, signal, OnInit, Inject, inject, computed} from '@angular/core';
import {MatCardModule} from '@angular/material/card';
import {MatButtonModule} from '@angular/material/button';
import {MatListModule} from '@angular/material/list';
import {MatInputModule} from '@angular/material/input';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatMenuModule} from '@angular/material/menu';
import { SemesterplanApi } from '../services/semesterplan-api';
import { Enrollment, Semesterplan } from '../models/semesterplan';
import { Module } from '../models/module';
import {CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup} from '@angular/cdk/drag-drop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog'; // NEU
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog'; // NEU

// Hinweis: Lokales,komponenten-internes Hilfsinterface. Muss nicht nach /models,
// da es nur innerhalb dieser Komponente verwendet wird.
// Beim Ziehen eines bereits eingeplanten Moduls (nicht aus dem Katalog, sondern
// aus einem Semesterplan heraus) wird nicht nur die Belegung, sondern auch ihr
// bisheriger Plan mitgeschickt - noetig, um per PUT zu verschieben statt per POST
// neu einzuplanen.
interface MovedEnrollment {
  enrollment: Enrollment;
  sourcePlanId: number;
}

@Component({
  imports: [MatCardModule, MatButtonModule, MatListModule, MatInputModule, MatFormFieldModule, MatMenuModule, 
    CdkDrag, CdkDropList, CdkDropListGroup],
  selector: 'app-modulplaner',
  styleUrl: './moduleplanner.css',
  templateUrl: './moduleplanner.html',
})
export class Moduleplanner implements OnInit{
private api = inject(SemesterplanApi);
private snackBar = inject(MatSnackBar);
private dialog = inject(MatDialog);

modules = signal<Module[]>([]);
semesterplan = signal<Semesterplan[]>([]);

status = signal<string>('laden');
catalogStatus = signal<string>('laden');

search = signal<string>('');

// Berechnet automatisch eine duplikatfreie Menge (Set) aller Modul-IDs,
// die bereits in irgendeinem Semesterplan eingeplant sind
plannedModuleIds = computed(() => new Set(this.semesterplan().flatMap(plan => plan.modules.map(m => m.moduleId))));

// Modulkatalog nach Kuerzel oder Name gefiltert
filteredModules = computed(() => {
const query = this.search().toLowerCase().trim();
return this.modules().filter(m =>
m.moduleNumber.toLowerCase().includes(query) || m.name.toLowerCase().includes(query));
});

cycleLabel(cycle: Module['cycle']): string {
  if (cycle === 'WISE') return 'WiSe';
  if (cycle === 'SOSE') return 'SoSe';
  return 'kein fester Turnus';
}

getTotalEcts(plan:Semesterplan): number {
  return plan.modules.reduce((sum, module) => sum + module.ects, 0);
}

onSearch(event: Event): void {
  this.search.set((event.target as HTMLInputElement).value)
}

// Prueft, ob ein bestimmtes Modul bereits eingeplant ist,
// z.B. um im Modulkatalog "Eingeplant" anzuzeigen
isPlanned(moduleId: number): boolean {
  return this.plannedModuleIds().has(moduleId);
}

// Unterscheidet, ob beim ziehen ein Modul aus dem Katalog gezogen und neu 
// eingeplant werden muss oder ob es sich um eine Belegung handelt, die nur neu
// eingeplant werden muss.
private isMovedEnrollment(data: Module | MovedEnrollment): data is MovedEnrollment {
  return !!data && 'enrollment' in data;
}
 
// ANGEPASST: gab es vorher schon nur fuer Module aus dem Katalog - ist jetzt um die
// Verschieben-Logik fuer bereits eingeplante Module erweitert (siehe isMovedEnrollment).
drop(event: CdkDragDrop<Semesterplan, unknown, Module | MovedEnrollment>, plan: Semesterplan): void {
  if (event.previousContainer === event.container) return;
 
  const data = event.item.data;
  if (!data) return;
 
  if (this.isMovedEnrollment(data)) {
    this.moveEnrollment(data.enrollment, data.sourcePlanId, plan);
  } 
  else {
    this.addModule(data, plan);
  }
}

addModule(module: Module, plan: Semesterplan): void {
  this.api.addEnrollModule(plan.id, module.id).subscribe ({
    next: () => {
      this.snackBar.open(`${module.id} wurde in ${plan.semesterLabel} eingeplant.`, 'OK', {
        duration: 3000,
      });
      this.loadPlans();
    },
    error: (err: HttpErrorResponse) => this.showError(err, 'Modul konnte nicht eingeplant werden.'),
  });
}

// Verschiebt eine bestehende Belegung in einen anderen Semesterplan,
// sowohl per Drag-and-Drop (drop()) als auch ueber den "Verschieben"-Button im Template.
moveEnrollment(enrollment: Enrollment, sourcePlanId: number, targetPlan: Semesterplan): void {
  if (sourcePlanId === targetPlan.id) return; // Quelle = Ziel, nichts zu tun
 
  this.api.updateEnrollment(sourcePlanId, enrollment.id, targetPlan.id).subscribe({
    next: () => {
      this.snackBar.open(`${enrollment.moduleName} wurde nach ${targetPlan.semesterLabel} verschoben.`, 'OK', {
        duration: 3000,
      });
      this.loadPlans();
    },
    error: (err: HttpErrorResponse) => this.showError(err, 'Modul konnte nicht verschoben werden.'),
  });
}
 
confirmDelete(enrollment: Enrollment, plan: Semesterplan): void {
  const dialogRef = this.dialog.open(ConfirmDialog, {
    data: {
      title: 'Modul entfernen',
      message: `Möchtest du ${enrollment.moduleName} wirklich aus ${plan.semesterLabel} entfernen?`,
      confirmText: 'Entfernen',
    },
  });
 
  dialogRef.afterClosed().subscribe(confirmed => {
    if (!confirmed) return;
    this.deleteEnrollment(enrollment, plan);
  });
}
 
private deleteEnrollment(enrollment: Enrollment, plan: Semesterplan): void {
  this.api.deleteEnrollmentById(plan.id, enrollment.id).subscribe({
    next: () => {
      this.snackBar.open(`${enrollment.moduleName} wurde entfernt.`, 'OK', {
        duration: 3000,
      });
      this.loadPlans();
    },
    error: (err: HttpErrorResponse) => this.showError(err, 'Modul konnte nicht entfernt werden.'),
  });
}

private showError(err: HttpErrorResponse, fallback: string): void {
  const message = err.error?.message ?? fallback;
  this.snackBar.open(message, 'Schließen', { duration: 5000 });
}

loadModules(): void {
  this.api.getModules().subscribe ({
    next: (data) => {
      this.modules.set(data);
      this.catalogStatus.set('ok');
    },
    error: ()=> this.catalogStatus.set('fehler')
  });
}

loadPlans(): void {
  this.api.getSemesterplan().subscribe ({
      next: (data) => {
        this.semesterplan.set(data);
        this.status.set('ok');
      },
      error: ()=> this.status.set('fehler')
    });
}

  ngOnInit(): void {
    this.loadModules();
    this.loadPlans();
  }
}