import { Injectable, signal } from '@angular/core';
import { SEMESTER_PLAN_TYPE_LABEL, SemesterPlanType } from '../models/semesterplan';

// Speichert den Typ eines Semesterplans (regulaer, Urlaub, Ausland) im Browser (localStorage).
// Nur dieser Service kennt den Speicher; die Komponente fragt ihn ueber die Semesterplan-ID.
// TODO: Entfernen, sobald das Backend den Typ am Semesterplan speichert, siehe Issue 207
// Bis dahin gilt der Typ nur im selben Browser; Achtung, nach einem Backend-Neustart koennen sich Plan-IDs aendern.
@Injectable({ providedIn: 'root' })
export class SemesterPlanTypeStorage {
  private readonly storageKey = 'semesterPlanTypes';

  // Gespeicherte Typen pro Semesterplan-ID, z. B. { 1: 'URLAUB' }. Regulaere Plaene stehen nicht drin.
  // Als Signal, damit sich die Ansicht nach einer Aenderung neu zeichnet (kein zone.js).
  private readonly typesByPlanId = signal<Record<number, SemesterPlanType>>(this.readFromStorage());

  // Ohne gespeicherten oder mit unbekanntem Wert gilt ein Semester als regulaer
  getSemesterPlanType(planId: number): SemesterPlanType {
    const type = this.typesByPlanId()[planId];
    return type in SEMESTER_PLAN_TYPE_LABEL ? type : 'REGULAER';
  }

  setSemesterPlanType(planId: number, type: SemesterPlanType): void {
    if (type === 'REGULAER') {
      // Standardwert nicht speichern, sondern den Eintrag entfernen
      this.removeSemesterPlanType(planId);
      return;
    }
    this.typesByPlanId.update((types) => ({ ...types, [planId]: type }));
    this.writeToStorage();
  }

  // Wird beim Entfernen eines Semesters aufgerufen, damit kein verwaister Eintrag bleibt
  removeSemesterPlanType(planId: number): void {
    this.typesByPlanId.update((types) => {
      const remaining = { ...types };
      delete remaining[planId];
      return remaining;
    });
    this.writeToStorage();
  }

  // Kaputter oder von Hand geaenderter Inhalt fuehrt nicht zum Absturz, sondern zu einem leeren Stand
  private readFromStorage(): Record<number, SemesterPlanType> {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? '{}');
      const isPlainObject = typeof stored === 'object' && stored !== null && !Array.isArray(stored);
      return isPlainObject ? (stored as Record<number, SemesterPlanType>) : {};
    } catch {
      return {};
    }
  }

  private writeToStorage(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.typesByPlanId()));
    } catch {
      // Speichern nicht moeglich (z. B. Speicher voll): Typ gilt dann nur bis zum Neuladen
    }
  }
}
