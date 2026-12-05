import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { Navigation, Router } from '@angular/router';
import { BackButton } from './back-button';

// Baut ein vereinfachtes Navigation-Objekt, wie es der Router liefert (nur die Felder, die BackButton liest)
function navigation(previousNavigation: Navigation | null, replaceUrl = false): Navigation {
  return { previousNavigation, extras: { replaceUrl } } as unknown as Navigation;
}

describe('BackButton', () => {
  let fixture: ComponentFixture<BackButton>;
  let lastSuccessfulNavigation: ReturnType<typeof signal<Navigation | null>>;
  let router: { lastSuccessfulNavigation: typeof lastSuccessfulNavigation; navigateByUrl: ReturnType<typeof vi.fn> };
  let location: { back: ReturnType<typeof vi.fn> };

  const click = () => (fixture.nativeElement as HTMLElement).querySelector('button')!.click();

  beforeEach(() => {
    lastSuccessfulNavigation = signal<Navigation | null>(null);
    router = { lastSuccessfulNavigation, navigateByUrl: vi.fn() };
    location = { back: vi.fn() };

    TestBed.configureTestingModule({
      imports: [BackButton],
      providers: [
        { provide: Router, useValue: router },
        { provide: Location, useValue: location },
      ],
    });
    fixture = TestBed.createComponent(BackButton);
    fixture.detectChanges();
  });

  it('zeigt einen Button mit dem Text "Zurück"', () => {
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Zurück');
  });

  it('geht im Verlauf zurück, wenn es eine vorherige Seite in der App gibt', () => {
    lastSuccessfulNavigation.set(navigation(navigation(null)));

    click();

    expect(location.back).toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('geht auf die Übersicht, wenn die Seite direkt geöffnet wurde', () => {
    lastSuccessfulNavigation.set(navigation(null));

    click();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/module');
    expect(location.back).not.toHaveBeenCalled();
  });

  it('zählt eine Korrektur mit replaceUrl nicht als vorherige Seite', () => {
    // Direkt geoeffnet (/module/1), danach von der Detailseite auf /module/1/b11-... korrigiert
    lastSuccessfulNavigation.set(navigation(navigation(null), true));

    click();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/module');
    expect(location.back).not.toHaveBeenCalled();
  });

  it('nutzt eine eigene fallbackUrl, wenn sie gesetzt ist', () => {
    fixture.componentRef.setInput('fallbackUrl', '/module-planner');
    lastSuccessfulNavigation.set(navigation(null));

    click();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/module-planner');
  });
});
