import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ExamAttemptDialog, ExamAttemptDialogData, ExamModuleOption } from './exam-attempt-dialog';
import { Module } from '../../../models/module';

const graded: Module = {
  id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6,
  moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true,
};
const ungraded: Module = { ...graded, id: 2, name: 'Arbeitswelt IT', moduleNumber: 'B34.2', gradable: false };

const option = (module: Module, changes: Partial<ExamModuleOption> = {}): ExamModuleOption => ({
  module, blockedReason: null, isPlanned: true, assignableSemesterPlans: [], ...changes,
});
const plan = { id: 5, semesterId: 3, semesterLabel: 'WiSe 2026/27', modules: [] };

describe('ExamAttemptDialog', () => {
  let fixture: ComponentFixture<ExamAttemptDialog>;

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';
  const select = (name: string) => el().querySelector<HTMLSelectElement>(`select[name=${name}]`);
  const saveButton = () => el().querySelector<HTMLButtonElement>('.pi-btn--primary')!;

  function open(data: Partial<ExamAttemptDialogData>): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: MatDialogRef, useValue: { close: () => undefined } },
        { provide: MAT_DIALOG_DATA, useValue: { title: 'Versuch eintragen', grades: [1, 1.3, 4, 5], options: [], ...data } },
      ],
    });
    fixture = TestBed.createComponent(ExamAttemptDialog);
    fixture.detectChanges();
  }

  function choose(name: string, value: string): void {
    select(name)!.value = value;
    select(name)!.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('laesst bei benoteten Modulen eine Note waehlen und zeigt das Ergebnis dazu', () => {
    open({ selectedOption: option(graded) });
    expect(saveButton().disabled).toBe(true);

    choose('grade', '5');
    expect(el().querySelector('.grade-result')!.textContent).toContain('nicht bestanden');

    choose('grade', '1.3');
    expect(el().querySelector('.grade-result')!.textContent).not.toContain('nicht bestanden');
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()).toEqual({
      module: graded, semesterPlanId: null, request: { grade: 1.3, passed: null },
    });
  });

  it('bietet bei unbenoteten Modulen nur bestanden / nicht bestanden an', () => {
    open({ selectedOption: option(ungraded) });

    expect(select('grade')).toBeNull();
    el().querySelectorAll<HTMLInputElement>('input[type=radio]')[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.result()!.request).toEqual({ grade: null, passed: false });
  });

  it('zeigt beim Bearbeiten die aktuelle Note', () => {
    open({
      selectedOption: option(graded),
      attempt: { id: 7, enrollmentId: 1, attemptNumber: 1, grade: 4, passed: true, status: 'BESTANDEN' },
    });

    expect(select('grade')!.value).toBe('4');
    expect(saveButton().disabled).toBe(false);
  });

  it('sperrt Module ohne weiteren Versuch in der Auswahl und nennt den Grund', () => {
    open({ options: [option(graded, { blockedReason: 'bereits bestanden' }), option(ungraded)] });

    const options = el().querySelectorAll<HTMLOptionElement>('select[name=module] option');
    expect(options[1].disabled).toBe(true);
    expect(options[1].textContent).toContain('bereits bestanden');
    expect(options[2].disabled).toBe(false);
  });

  it('warnt bei nicht eingeplanten Modulen und verlangt ein Semester', () => {
    open({ options: [option(graded, { isPlanned: false, assignableSemesterPlans: [plan] })] });

    choose('module', '1');
    expect(text()).toContain('noch nicht eingeplant');
    choose('grade', '1');
    expect(saveButton().disabled).toBe(true);

    choose('semesterPlan', '5');
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()!.semesterPlanId).toBe(5);
  });

  it('verweist auf den Modulplaner, wenn es kein passendes Semester gibt', () => {
    open({ selectedOption: option(graded, { isPlanned: false }) });
    choose('grade', '1');

    expect(text()).toContain('Lege zuerst im Modulplaner ein passendes Semester an');
    expect(saveButton().disabled).toBe(true);
  });

  it('verwirft die Eingaben, wenn ein anderes Modul gewaehlt wird', () => {
    open({ options: [option(graded), option({ ...graded, id: 3 })] });
    choose('module', '1');
    choose('grade', '5');

    choose('module', '3');

    expect(select('grade')!.value).toBe('');
    expect(saveButton().disabled).toBe(true);
  });
});
