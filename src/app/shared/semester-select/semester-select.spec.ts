import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { SemesterSelect, buildSemesterOptions } from './semester-select';

describe('SemesterSelect', () => {
  let component: SemesterSelect;
  let fixture: ComponentFixture<SemesterSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemesterSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(SemesterSelect);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('control', new FormControl<null>(null));
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('sollte fuer den gewaehlten Zeitraum absteigende Semester erzeugen', () => {
    // 10. Dezember 2026: aktuelles Semester ist WiSe 2026/27
    const options = buildSemesterOptions(2, new Date(2026, 11, 10));

    expect(options).toHaveLength(4);
    expect(options.map((option) => option.label)).toEqual([
      'WiSe 2026/27',
      'SoSe 2026',
      'WiSe 2025/26',
      'SoSe 2025',
    ]);
    expect(options[0]).toEqual({ label: 'WiSe 2026/27', cycle: 'WISE', year: 2026 });
  });

  it('sollte im Januar noch mit dem Wintersemester des Vorjahres beginnen', () => {
    expect(buildSemesterOptions(1, new Date(2027, 0, 15))[0].label).toBe('WiSe 2026/27');
  });

  it('sollte im Sommersemester mit dem aktuellen SoSe beginnen', () => {
    const options = buildSemesterOptions(1, new Date(2027, 4, 1));

    expect(options[0].label).toBe('SoSe 2027');
    expect(options[1].label).toBe('WiSe 2026/27');
  });

  it('sollte Semestereintraege ueber Zyklus und Jahr vergleichen', () => {
    expect(component.isSameSemester(
      { label: 'WiSe 2026/27', cycle: 'WISE', year: 2026 },
      { label: 'Anderes Label', cycle: 'WISE', year: 2026 },
    )).toBe(true);
    expect(component.isSameSemester(
      { label: 'WiSe 2026/27', cycle: 'WISE', year: 2026 },
      { label: 'SoSe 2026', cycle: 'SOSE', year: 2026 },
    )).toBe(false);
  });
});