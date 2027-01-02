import { HttpErrorResponse } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { LoadStatus } from '../../models/load-status';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { SNACK_BAR_CONFIG } from '../../shared/snack-bar-config/snack-bar-config';

// Haelt die Semesterplaene des Modulplaners: laden, Ladebalken beim Speichern und neu laden nach einer Aenderung.
// autoProvided: false = nicht fuer die ganze App, sondern nur in ModulePlanner (providers) angelegt.
// So startet jeder Besuch der Seite mit leerem Stand, auch nach einem Wechsel des Kontos.
@Service({ autoProvided: false })
export class SemesterPlanStore {
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly errorSnackbar = inject(ErrorSnackbar);

  semesterPlans = signal<SemesterPlan[]>([]);
  semesterPlansLoadStatus = signal<LoadStatus>('loading');

  // true, sobald die Startplaene einmal angefragt wurden. Wird bewusst nicht zurueckgesetzt:
  // So wird hoechstens einmal pro Seitenbesuch angelegt, auch wenn loadSemesterPlans() oefter laeuft.
  // Loescht die Studentin danach alle Semester, kommen sie nicht sofort wieder.
  private startPlansRequested = false;

  // true, solange die Startplaene angelegt werden: Der Ladehinweis nennt dann den Grund fuer die Wartezeit
  isCreatingStartPlans = signal<boolean>(false);

  // Laedt die Semesterplaene. Hat die Studentin noch keinen, werden einmalig die Startplaene angelegt.
  // onLoaded (optional): laeuft, sobald die neuen Plaene angezeigt werden oder das Laden fehlschlug,
  // z. B. stopSaving nach einer Aenderung, damit der Ladebalken genau dann verschwindet.
  loadSemesterPlans(onLoaded?: () => void): void {
    this.semesterPlanApi.getAllSemesterPlans().subscribe({
      next: (data) => {
        if (data.length === 0 && !this.startPlansRequested) {
          onLoaded?.();
          this.createStartPlans();
          return; // Status bleibt 'loading', bis die Startplaene da sind
        }
        this.semesterPlans.set(data);
        this.semesterPlansLoadStatus.set('ok');
        onLoaded?.();
      },
      error: () => {
        onLoaded?.();
        this.semesterPlansLoadStatus.set('error');
      },
    });
  }

  // Legt die Plaene ab dem Startsemester an. Die Antwort enthaelt schon alle Plaene, deshalb kein Neuladen.
  private createStartPlans(): void {
    this.startPlansRequested = true; // vor dem Aufruf setzen, damit ein zweiter Aufruf gar nicht erst startet
    this.isCreatingStartPlans.set(true);
    this.semesterPlanApi.createStartPlans().subscribe({
      next: (plans) => {
        this.isCreatingStartPlans.set(false);
        this.semesterPlans.set(plans);
        this.semesterPlansLoadStatus.set('ok');
        if (plans.length > 0) {
          this.snackBar.open(`Deine Semesterpläne ab ${plans[0].semesterLabel} wurden angelegt.`, 'OK', SNACK_BAR_CONFIG);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isCreatingStartPlans.set(false);
        // 404: Konto ohne Studierendenprofil (Lehrende, Admins). Kein Fehler: leere Liste zeigen,
        // damit sie ueber "Semester hinzufuegen" trotzdem Plaene anlegen koennen
        if (err.status === 404) {
          this.semesterPlans.set([]);
          this.semesterPlansLoadStatus.set('ok');
          return;
        }
        // 409: Ein zweiter Tab hat die Startplaene gerade angelegt -> einfach neu laden.
        // Keine Schleife: startPlansRequested ist schon true, die Startplaene werden nicht noch einmal angelegt
        if (err.status === 409) {
          this.loadSemesterPlans();
          return;
        }
        this.semesterPlansLoadStatus.set('error');
        this.errorSnackbar.showError(err, 'Deine Semesterpläne konnten nicht angelegt werden.');
      },
    });
  }

  // Semester, die gerade speichern (IDs der Plaene): Ihre Kachel zeigt oben einen Ladebalken.
  // Eine ID bleibt drin, bis die Plaene neu geladen sind, denn erst dann sieht man die Aenderung.
  private savingPlanIds = signal<ReadonlySet<number>>(new Set());

  // Ladebalken fuer diese Semester einschalten. Gibt eine Funktion zurueck, die ihn wieder ausschaltet:
  // bei Erfolg nach dem Neuladen (loadSemesterPlans(stopSaving)), bei einem Fehler sofort.
  startSaving(...planIds: number[]): () => void {
    this.savingPlanIds.update((ids) => new Set([...ids, ...planIds])); // neue Menge, damit das Signal es bemerkt
    return () => this.savingPlanIds.update((ids) => new Set([...ids].filter((id) => !planIds.includes(id))));
  }

  isSaving(planId: number): boolean {
    return this.savingPlanIds().has(planId);
  }

  // Gemeinsamer Ablauf fuer Aenderungen an Semestern: Ladebalken an, Anfrage senden, danach
  // - bei Erfolg Meldung zeigen und neu laden (der Ladebalken bleibt bis nach dem Neuladen)
  // - bei einem Fehler Ladebalken aus und Fehlermeldung zeigen, ohne neu zu laden
  // Das Leeren nutzt ihn nicht: Dort wird auch nach einem Fehler neu geladen, weil schon Module entfernt sein koennen.
  saveChange(planIds: number[], request: Observable<unknown>, successText: string, errorText: string): void {
    const stopSaving = this.startSaving(...planIds);
    request.subscribe({
      next: () => {
        this.snackBar.open(successText, 'OK', SNACK_BAR_CONFIG);
        this.loadSemesterPlans(stopSaving);
      },
      error: (err: HttpErrorResponse) => {
        stopSaving();
        this.errorSnackbar.showError(err, errorText);
      },
    });
  }
}
