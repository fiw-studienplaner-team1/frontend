import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../services/auth/auth-service';
import { VerifyEmail } from './verify-email';

describe('VerifyEmail', () => {
  let fixture: ComponentFixture<VerifyEmail>;
  const verifyEmail = vi.fn<(token: string) => Observable<void>>();

  beforeEach(() => verifyEmail.mockReset());

  // Oeffnet die Seite so, als haette man den Link aus der E-Mail angeklickt
  function open(response: Observable<void>, params: Record<string, string> = { token: 'abc' }): HTMLElement {
    verifyEmail.mockReturnValue(response);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { verifyEmail } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
      ],
    });
    fixture = TestBed.createComponent(VerifyEmail);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  const failWith = (status: number) => throwError(() => new HttpErrorResponse({ status }));

  it('sollte waehrend der Pruefung einen Ladehinweis zeigen', () => {
    expect(open(NEVER).textContent).toContain('wird geprüft');
  });

  it('sollte das Token aus dem Link senden und die Bestaetigung zeigen', () => {
    const page = open(of(undefined));

    expect(verifyEmail).toHaveBeenCalledExactlyOnceWith('abc');
    expect(page.textContent).toContain('Deine E-Mail-Adresse ist bestätigt.');
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/login');
  });

  it.each([
    [400, 'ungültig'],
    [404, 'ungültig'],
    [409, 'schon benutzt'],
    [410, 'abgelaufen'],
    [0, 'konnte gerade nicht bestätigt werden'],
    [500, 'konnte gerade nicht bestätigt werden'],
  ])('sollte bei Status %i die passende Meldung und den Link zum Login zeigen', (status, text) => {
    const page = open(failWith(status));

    expect(page.textContent).toContain(text);
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/login');
  });

  it('sollte ohne Token nichts senden und den Link als ungueltig melden', () => {
    const page = open(of(undefined), {});

    expect(verifyEmail).not.toHaveBeenCalled();
    expect(page.textContent).toContain('ungültig');
  });

  it('sollte es nach einem Serverfehler erneut versuchen koennen', () => {
    const page = open(failWith(0));
    verifyEmail.mockReturnValue(of(undefined));

    page.querySelector('button')!.click();
    fixture.detectChanges();

    expect(verifyEmail).toHaveBeenCalledTimes(2);
    expect(page.textContent).toContain('Deine E-Mail-Adresse ist bestätigt.');
  });
});
