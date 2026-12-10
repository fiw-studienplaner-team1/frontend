import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExamAttempts } from './exam-attempts';

describe('ExamAttempts', () => {
  let fixture: ComponentFixture<ExamAttempts>;

  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(ExamAttempts);
    fixture.detectChanges();
  });

  it('zeigt den Banner mit dem Seitentitel', () => {
    expect(el().querySelector('.pi-banner h1')!.textContent).toContain('Prüfungsversuche');
  });

  it('zeigt darunter den Container fuer die Module', () => {
    expect(el().querySelector('.pi-banner + .modules')).toBeTruthy();
  });
});
