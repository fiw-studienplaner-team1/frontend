import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NoAccess } from './no-access';

describe('NoAccess', () => {
  it('sollte einen Hinweis und den Link zur eigenen Startseite zeigen', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NoAccess);
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('h1')!.textContent).toBe('Kein Zugriff');
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/');
  });
});
