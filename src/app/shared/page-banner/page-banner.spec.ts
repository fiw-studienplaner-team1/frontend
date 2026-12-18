import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageBanner } from './page-banner';

describe('PageBanner', () => {
  let fixture: ComponentFixture<PageBanner>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(PageBanner);
    fixture.componentRef.setInput('eyebrow', 'Deine Prüfungen');
    fixture.componentRef.setInput('heading', 'Prüfungsversuche');
    fixture.detectChanges();
  });

  it('zeigt Titel und Zeile darueber, ohne Untertitel und Info-Icon', () => {
    expect(el().querySelector('h1')!.textContent).toBe('Prüfungsversuche');
    expect(el().querySelector('.pi-eyebrow')!.textContent).toBe('Deine Prüfungen');
    expect(el().querySelector('.subtitle')).toBeNull();
    expect(el().querySelector('.info-icon')).toBeNull();
  });

  it('zeigt Untertitel und die Erklaerung am Info-Icon, wenn sie gesetzt sind', () => {
    fixture.componentRef.setInput('subtitle', 'Im Überblick');
    fixture.componentRef.setInput('info', 'Du hast 4 Versuche.');
    fixture.detectChanges();

    expect(el().querySelector('.subtitle')!.textContent).toBe('Im Überblick');
    expect(el().querySelector('.info-icon')!.getAttribute('aria-label')).toBe('Du hast 4 Versuche.');
  });
});
