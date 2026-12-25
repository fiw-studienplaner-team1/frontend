import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EctsCard } from './ects-card';

describe('EctsCard', () => {
  let fixture: ComponentFixture<EctsCard>;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [EctsCard] });
    fixture = TestBed.createComponent(EctsCard);
  });

  it('sollte die erreichten ECTS von 180 zeigen', () => {
    fixture.componentRef.setInput('earnedEcts', 108);
    fixture.detectChanges();

    expect(text()).toContain('108');
    expect(text()).toContain('/ 180');
  });

  it('sollte den Anteil in ganzen Prozent berechnen und als Text zeigen', () => {
    fixture.componentRef.setInput('earnedEcts', 108);
    fixture.detectChanges();

    expect(fixture.componentInstance.percent()).toBe(60);
    expect(text()).toContain('60 % deines Studiums geschafft');
  });

  it('sollte den Prozentwert runden', () => {
    fixture.componentRef.setInput('earnedEcts', 5); // 5 / 180 = 2,78 %
    fixture.detectChanges();

    expect(fixture.componentInstance.percent()).toBe(3);
  });

  it('sollte den Fortschrittsbalken mit dem Prozentwert fuellen', () => {
    fixture.componentRef.setInput('earnedEcts', 90);
    fixture.detectChanges();

    const bar: HTMLElement = fixture.nativeElement.querySelector('mat-progress-bar');
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
  });
});
