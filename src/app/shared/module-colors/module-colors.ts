import { Injectable, inject, signal } from '@angular/core';
import { ModuleApi } from '../../services/module-api';
import { getModuleColorNumbers } from '../../models/module';

// Modulfarben fuer die ganze App: Ein Modul hat ueberall dieselbe Farbe (Klassen .pi-mod--1 bis --14 in planit.css).
// Die Farben haengen an der Position im ganzen Modulkatalog (siehe getModuleColorNumbers). Deshalb laedt der Service
// den Katalog selbst, einmal fuer die ganze Sitzung, statt sich auf die Liste einer Seite zu verlassen.
@Injectable({ providedIn: 'root' })
export class ModuleColors {
  private readonly moduleApi = inject(ModuleApi);

  // moduleId -> Farbnummer; leer, solange der Katalog laedt oder nicht geladen werden konnte
  private readonly colorNumbers = signal<ReadonlyMap<number, number>>(new Map());

  // Laedt beim ersten Gebrauch (der Service entsteht erst, wenn ihn eine Komponente braucht)
  constructor() {
    this.moduleApi.getAllModules().subscribe({
      next: (modules) => this.colorNumbers.set(getModuleColorNumbers(modules)),
      // Nur Deko: Ohne Farben sehen die Kacheln neutral aus, deshalb keine Fehlermeldung
      error: () => {},
    });
  }

  // CSS-Klasse fuer ein Modul, z. B. "pi-mod--3"; leer, solange es keine Farbe gibt
  classFor(moduleId: number): string {
    const colorNumber = this.colorNumbers().get(moduleId);
    return colorNumber ? `pi-mod--${colorNumber}` : '';
  }
}
