import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SemesterProgressCard } from './semester-progress-card';
import { SemesterProgressItem } from '../../../models/study-progress';

// Drei Semester: eins abgeschlossen, eins laufend, eins geplant
const ITEMS: SemesterProgressItem[] = [
  {
    semesterNumber: 1,
    termLabel: 'WiSe 2025/26',
    status: 'completed',
    progressPercent: 100,
    ects: 27,
  },
  { semesterNumber: 2, termLabel: 'SoSe 2026', status: 'current', progressPercent: 50, ects: 24 },
  { semesterNumber: 3, termLabel: 'WiSe 2026/27', status: 'open', progressPercent: 0, ects: 6 },
];

describe('SemesterProgressCard', () => {
  let fixture: ComponentFixture<SemesterProgressCard>;

  const element = () => fixture.nativeElement as HTMLElement;
  const semesters = () => Array.from(element().querySelectorAll('li.semester'));

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SemesterProgressCard] });
    fixture = TestBed.createComponent(SemesterProgressCard);
  });

  function render(items: SemesterProgressItem[]) {
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
  }

  it('sollte pro Semester einen Eintrag mit Nummer und Bezeichnung zeigen', () => {
    render(ITEMS);

    expect(semesters()).toHaveLength(3);
    expect(semesters()[0].textContent).toContain('Sem. 1');
    expect(semesters()[0].textContent).toContain('WiSe 2025/26');
  });

  it('sollte die zweite Zeile je nach Status beschriften', () => {
    render(ITEMS);

    expect(semesters()[0].textContent).toContain('27 ECTS');
    expect(semesters()[1].textContent).toContain('jetzt · 24 belegt');
    expect(semesters()[2].textContent).toContain('6 ECTS geplant');
  });

  it('sollte nur das aktuelle Semester mit aria-current="step" markieren', () => {
    render(ITEMS);

    expect(semesters().map((li) => li.getAttribute('aria-current'))).toEqual([null, 'step', null]);
  });

  it('sollte den Status als CSS-Klasse setzen (fuer die Farbe des Balkens)', () => {
    render(ITEMS);

    expect(semesters()[0].classList).toContain('completed');
    expect(semesters()[1].classList).toContain('current');
    expect(semesters()[2].classList).toContain('open');
  });

  it('sollte im aria-label das aktuelle Semester und die Anzahl nennen', () => {
    render(ITEMS);

    expect(element().querySelector('section')?.getAttribute('aria-label')).toBe(
      'Semesterübersicht: Semester 2 von 3',
    );
  });

  it('sollte ohne aktuelles Semester nur die Anzahl im aria-label nennen', () => {
    render([ITEMS[0], ITEMS[2]]);

    expect(fixture.componentInstance.ariaLabel()).toBe('Semesterübersicht: 2 Semester');
  });

  it('sollte mehr als 6 Semester anzeigen koennen', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      ...ITEMS[2],
      semesterNumber: index + 1,
    }));
    render(many);

    expect(semesters()).toHaveLength(9);
  });

  it('sollte einen Hinweis zeigen, wenn es keine Semester gibt', () => {
    render([]);

    expect(semesters()).toHaveLength(0);
    expect(element().textContent).toContain('Noch keine Semester geplant.');
  });
});
