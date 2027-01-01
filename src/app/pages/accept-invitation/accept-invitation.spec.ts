import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AcceptInvitationRequest, AuthService } from '../../services/auth/auth-service';
import { AcceptInvitation } from './accept-invitation';

describe('AcceptInvitation', () => {
  let fixture: ComponentFixture<AcceptInvitation>;
  const acceptInvitation = vi.fn<(request: AcceptInvitationRequest) => Observable<void>>();

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';
  const submitButton = () => el().querySelector<HTMLButtonElement>('button[type=submit]')!;
  const failWith = (status: number, message?: string) =>
    throwError(() => new HttpErrorResponse({ status, error: { message } }));

  beforeEach(() => acceptInvitation.mockReset());

  // Oeffnet die Seite so, als haette man den Link aus der E-Mail angeklickt
  function open(params: Record<string, string> = { token: 'abc' }): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { acceptInvitation } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
      ],
    });
    fixture = TestBed.createComponent(AcceptInvitation);
    fixture.detectChanges();
  }

  function submit(password: string, passwordRepeat = password): void {
    const inputs = el().querySelectorAll('input');
    [password, passwordRepeat].forEach((value, index) => {
      inputs[index].value = value;
      inputs[index].dispatchEvent(new Event('input'));
    });
    submitButton().click();
    fixture.detectChanges();
  }

  it('sollte Token und Passwort senden und danach zum Login fuehren', () => {
    acceptInvitation.mockReturnValue(of(undefined));
    open();
    submit('geheim123');

    expect(acceptInvitation).toHaveBeenCalledExactlyOnceWith({
      token: 'abc', password: 'geheim123', passwordRepeat: 'geheim123',
    });
    expect(text()).toContain('Ihr Passwort ist festgelegt');
    expect(el().querySelector('form')).toBeNull();
    expect(el().querySelector('a')!.getAttribute('href')).toBe('/login');
  });

  it.each([
    ['', '', 'Bitte wählen Sie ein Passwort.'],
    ['kurz', 'kurz', 'Mindestens 8 Zeichen.'],
    ['a'.repeat(65), 'a'.repeat(65), 'Höchstens 64 Zeichen.'],
    ['geheim123', '', 'Bitte wiederholen Sie Ihr Passwort.'],
    ['geheim123', 'geheim124', 'Die Passwörter stimmen nicht überein.'],
  ])('sollte ungueltige Eingaben (%#) nicht senden und den Fehler zeigen', (password, repeat, message) => {
    open();
    submit(password, repeat);

    expect(acceptInvitation).not.toHaveBeenCalled();
    expect(text()).toContain(message);
  });

  it.each([
    [404, 'ungültig'],
    [409, 'schon benutzt'],
    [410, 'abgelaufen'],
  ])('sollte bei Status %i statt des Formulars die passende Meldung zeigen', (status, message) => {
    acceptInvitation.mockReturnValue(failWith(status));
    open();
    submit('geheim123');

    expect(text()).toContain(message);
    expect(el().querySelector('form')).toBeNull();
    expect(el().querySelector('a')!.getAttribute('href')).toBe('/login');
  });

  it('sollte bei einem abgelaufenen Link an die Admins verweisen', () => {
    acceptInvitation.mockReturnValue(failWith(410));
    open();
    submit('geheim123');

    expect(text()).toContain('wenden Sie sich an die Admins');
  });

  it('sollte ohne Token gleich den ungueltigen Link melden', () => {
    open({});

    expect(text()).toContain('ungültig');
    expect(el().querySelector('form')).toBeNull();
  });

  it('sollte die Meldung des Backends zum Passwort zeigen', () => {
    acceptInvitation.mockReturnValue(failWith(400, 'Das Passwort ist zu lang.'));
    open();
    submit('ä'.repeat(40));

    expect(text()).toContain('Das Passwort ist zu lang.');
  });

  it('sollte es nach einem Serverfehler erneut versuchen koennen', () => {
    acceptInvitation.mockReturnValue(failWith(0));
    open();
    submit('geheim123');
    expect(text()).toContain('konnte gerade nicht gespeichert werden');

    acceptInvitation.mockReturnValue(of(undefined));
    submitButton().click();
    fixture.detectChanges();

    expect(acceptInvitation).toHaveBeenCalledTimes(2);
    expect(text()).toContain('Ihr Passwort ist festgelegt');
  });

  it('sollte den Button sperren, solange die Anfrage laeuft', () => {
    acceptInvitation.mockReturnValue(NEVER);
    open();
    submit('geheim123');

    expect(submitButton().disabled).toBe(true);
  });
});
