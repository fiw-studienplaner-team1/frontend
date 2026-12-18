import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Navbar } from './navbar';

describe('Navbar', () => {
  let fixture: ComponentFixture<Navbar>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([{ path: '**', children: [] }])],
    });
    fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
  });

  it('sollte die vier Hauptnavigationen mit ihren Routen anzeigen', () => {
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a')
    ) as HTMLAnchorElement[];

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/home',
      '/module-planner',
      '/module',
      '/exam-attempts',
    ]);
    expect(links.map((link) => link.textContent?.trim()).join(' ')).toContain('Übersicht');
    expect(links.map((link) => link.textContent?.trim()).join(' ')).toContain('Modulplaner');
    expect(links.map((link) => link.textContent?.trim()).join(' ')).toContain('Alle Module');
    expect(links.map((link) => link.textContent?.trim()).join(' ')).toContain('Prüfungsversuche');
  });

  it('markiert nur die aktuelle Seite', async () => {
    await TestBed.inject(Router).navigateByUrl('/module-planner');
    await fixture.whenStable();
    fixture.detectChanges();

    const current = (fixture.nativeElement as HTMLElement).querySelectorAll('a[aria-current=page]');
    expect(Array.from(current).map((link) => link.getAttribute('href'))).toEqual(['/module-planner']);
  });
});
