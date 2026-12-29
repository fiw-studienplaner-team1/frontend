import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeAverageCard } from './grade-average-card';

describe('GradeAverageCard', () => {
  let fixture: ComponentFixture<GradeAverageCard>;

  const value = () =>
    (fixture.nativeElement as HTMLElement).querySelector('.pi-stat__value')?.textContent?.trim();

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

  it('sollte den Hinweis beim Antippen des Info-Buttons auf- und zuklappen', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = element.querySelector<HTMLButtonElement>('.info-button')!;
    const hint = element.querySelector('.pi-stat__hint')!;

    expect(hint.classList).toContain('pi-desktop-only');

    button.click();
    fixture.detectChanges();
    expect(hint.classList).not.toContain('pi-desktop-only');
    expect(button.getAttribute('aria-expanded')).toBe('true');

    button.click();
    fixture.detectChanges();
    expect(hint.classList).toContain('pi-desktop-only');
  });
});
