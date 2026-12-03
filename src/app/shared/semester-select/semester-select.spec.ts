import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { SemesterSelect, buildSemesterOptions, getSemesterLabel } from './semester-select';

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

  it('sollte Winter- und Sommersemester mit Lesbarkeit formatieren', () => {
    expect(getSemesterLabel('WISE', 2026)).toBe('WiSe 2026/27');
    expect(getSemesterLabel('SOSE', 2026)).toBe('SoSe 2026');
  });

  it('sollte fuer den gewaehlten Zeitraum absteigende Semester erzeugen', () => {
    const options = buildSemesterOptions(2);

    expect(options).toHaveLength(4);
    expect(options[0]).toEqual({
      label: `WiSe ${new Date().getFullYear()}/${String(new Date().getFullYear() + 1).slice(2)}`,
      cycle: 'WISE',
      year: new Date().getFullYear(),
    });
  });

  it('sollte Semestereintrage ueber Zyklus und Jahr vergleichen', () => {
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
