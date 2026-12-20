import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeAverageCard } from './grade-average-card';

describe('GradeAverageCard', () => {
  let fixture: ComponentFixture<GradeAverageCard>;

  const value = () =>
    (fixture.nativeElement as HTMLElement).querySelector('.value')?.textContent?.trim();

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [GradeAverageCard] });
    fixture = TestBed.createComponent(GradeAverageCard);
  });

  it('sollte den Schnitt in deutscher Schreibweise mit einer Nachkommastelle zeigen', () => {
    fixture.componentRef.setInput('average', 1.7);
    fixture.detectChanges();

    expect(value()).toBe('1,7');
  });

  it('sollte ohne Note einen Strich zeigen', () => {
    fixture.componentRef.setInput('average', null);
    fixture.detectChanges();

    expect(value()).toBe('–');
  });

  it('sollte den Ring bei 1,0 voll und bei 4,0 leer fuellen', () => {
    fixture.componentRef.setInput('average', 1.0);
    expect(fixture.componentInstance.ringPercent()).toBe(100);

    fixture.componentRef.setInput('average', 4.0);
    expect(fixture.componentInstance.ringPercent()).toBe(0);

    fixture.componentRef.setInput('average', 2.5);
    expect(fixture.componentInstance.ringPercent()).toBe(50);
  });

  it('sollte den Ring ohne Note leer lassen', () => {
    fixture.componentRef.setInput('average', null);

    expect(fixture.componentInstance.ringPercent()).toBe(0);
  });
});
