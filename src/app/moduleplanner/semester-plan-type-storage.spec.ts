import { SemesterPlanTypeStorage } from './semester-plan-type-storage';

// Tests fuer SemesterPlanTypeStorage (Uebergangsloesung im Browser).
// Werden zusammen mit dem Service geloescht, sobald das Backend den Semestertyp speichert.
describe('SemesterPlanTypeStorage', () => {
  const storageKey = 'semesterPlanTypes';

  beforeEach(() => localStorage.clear());

  it('liefert REGULAER, wenn nichts gespeichert ist', () => {
    const storage = new SemesterPlanTypeStorage();
    expect(storage.getSemesterPlanType(1)).toBe('REGULAER');
  });

  it('speichert und liest den Typ pro Semesterplan-ID', () => {
    const storage = new SemesterPlanTypeStorage();
    storage.setSemesterPlanType(1, 'URLAUB');
    storage.setSemesterPlanType(2, 'AUSLAND');

    expect(storage.getSemesterPlanType(1)).toBe('URLAUB');
    expect(storage.getSemesterPlanType(2)).toBe('AUSLAND');
    expect(storage.getSemesterPlanType(3)).toBe('REGULAER');
  });

  it('behaelt den Typ nach dem Neuladen (neuer Service liest aus dem localStorage)', () => {
    new SemesterPlanTypeStorage().setSemesterPlanType(1, 'AUSLAND');

    const afterReload = new SemesterPlanTypeStorage();
    expect(afterReload.getSemesterPlanType(1)).toBe('AUSLAND');
  });

  it('speichert REGULAER nicht, sondern entfernt den Eintrag', () => {
    const storage = new SemesterPlanTypeStorage();
    storage.setSemesterPlanType(1, 'URLAUB');
    storage.setSemesterPlanType(1, 'REGULAER');

    expect(storage.getSemesterPlanType(1)).toBe('REGULAER');
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual({});
  });

  it('entfernt den Typ eines Semesterplans', () => {
    const storage = new SemesterPlanTypeStorage();
    storage.setSemesterPlanType(1, 'URLAUB');
    storage.setSemesterPlanType(2, 'AUSLAND');

    storage.removeSemesterPlanType(1);

    expect(storage.getSemesterPlanType(1)).toBe('REGULAER');
    expect(storage.getSemesterPlanType(2)).toBe('AUSLAND');
  });

  it('startet bei kaputtem Inhalt im localStorage leer statt abzustuerzen', () => {
    localStorage.setItem(storageKey, 'kein JSON');
    const storage = new SemesterPlanTypeStorage();
    expect(storage.getSemesterPlanType(1)).toBe('REGULAER');
  });

  it('behandelt unbekannte Werte als REGULAER', () => {
    localStorage.setItem(storageKey, JSON.stringify({ 1: 'FERIEN' }));
    const storage = new SemesterPlanTypeStorage();
    expect(storage.getSemesterPlanType(1)).toBe('REGULAER');
  });
});
