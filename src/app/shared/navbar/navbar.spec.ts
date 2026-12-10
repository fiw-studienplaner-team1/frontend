import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Navbar } from './navbar';

describe('Navbar', () => {
  let fixture: ComponentFixture<Navbar>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
  });

  it('sollte die drei Hauptnavigationen mit ihren Routen anzeigen', () => {
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a')
    ) as HTMLAnchorElement[];

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/home',
      '/module-planner',
      '/module',
    ]);
    expect(links.map((link) => link.textContent?.trim()).join(' ')).toContain('Übersicht');
    expect(links.map((link) => link.textContent?.trim()).join(' ')).toContain('Modulplaner');
    expect(links.map((link) => link.textContent?.trim()).join(' ')).toContain('Alle Module');
  });

  it('enthaelt einen Link "Prüfungsversuche" auf /exam-attempts', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector('a[href="/exam-attempts"]')!;
    expect(link.textContent).toContain('Prüfungsversuche');
  });
});
