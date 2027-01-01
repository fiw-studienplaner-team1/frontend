import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Module } from '../../models/module';
import { ModuleApi } from '../../services/module-api';
import { ModuleColors } from './module-colors';

const modul = (id: number, moduleNumber: string) => ({ id, moduleNumber } as Module);

describe('ModuleColors', () => {
  let calls: number;

  function setup(modules$: Observable<Module[]>): ModuleColors {
    calls = 0;
    TestBed.configureTestingModule({
      providers: [{ provide: ModuleApi, useValue: { getAllModules: () => { calls++; return modules$; } } }],
    });
    return TestBed.inject(ModuleColors);
  }

  it('gibt nach dem Laden die Farbklasse nach Modulnummer zurueck', () => {
    const colors = setup(of([modul(1, 'B11'), modul(2, 'B3')]));
    expect(colors.classFor(2)).toBe('pi-mod--1'); // B3
    expect(colors.classFor(1)).toBe('pi-mod--2'); // B11
  });

  it('gibt keine Klasse zurueck, solange der Katalog laedt', () => {
    const modules$ = new Subject<Module[]>();
    const colors = setup(modules$);
    expect(colors.classFor(1)).toBe('');

    modules$.next([modul(1, 'B11')]);
    expect(colors.classFor(1)).toBe('pi-mod--1');
  });

  it('gibt keine Klasse zurueck fuer ein unbekanntes Modul oder bei einem Fehler', () => {
    const colors = setup(throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(colors.classFor(1)).toBe('');
  });

  it('laedt den Katalog nur einmal, auch wenn mehrere Stellen fragen', () => {
    const colors = setup(of([modul(1, 'B11')]));
    colors.classFor(1);
    TestBed.inject(ModuleColors).classFor(1);
    expect(calls).toBe(1);
  });
});
