import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../services/auth/auth-service';
import { ErrorSnackbar } from '../error-snackbar/error-snackbar';
import { ResendVerification } from './resend-verification';

describe('ResendVerification', () => {
  let fixture: ComponentFixture<ResendVerification>;
  const resendVerification = vi.fn<(email: string) => Observable<void>>();
  const showError = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    resendVerification.mockReset().mockReturnValue(of(undefined));
    showError.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { resendVerification } },
        { provide: ErrorSnackbar, useValue: { showError } },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function create(justSent = false): HTMLButtonElement {
    fixture = TestBed.createComponent(ResendVerification);
    fixture.componentRef.setInput('email', 'neu@studyplanner.de');
    fixture.componentRef.setInput('justSent', justSent);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('button');
  }

  function wait(seconds: number): void {
    vi.advanceTimersByTime(seconds * 1000);
    fixture.detectChanges();
  }

  it('sollte die E-Mail anfordern und den Button 60 Sekunden sperren', () => {
    const button = create();
    expect(button.disabled).toBe(false);

    button.click();
    fixture.detectChanges();

    expect(resendVerification).toHaveBeenCalledWith('neu@studyplanner.de');
    expect(fixture.nativeElement.textContent).toContain('bekommst du gleich eine neue E-Mail');
    expect(button.disabled).toBe(true);
    wait(59);
    expect(button.disabled).toBe(true);
    wait(1);
    expect(button.disabled).toBe(false);
  });

  it('sollte direkt nach der Registrierung gesperrt starten', () => {
    const button = create(true);

    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('60 s');
    wait(60);
    expect(button.disabled).toBe(false);
  });

  it('sollte bei einem Fehler eine Meldung zeigen und den Button nicht sperren', () => {
    const error = new HttpErrorResponse({ status: 0 });
    resendVerification.mockReturnValue(throwError(() => error));
    const button = create();

    button.click();
    fixture.detectChanges();

    expect(showError).toHaveBeenCalledWith(error, expect.any(String));
    expect(fixture.nativeElement.textContent).not.toContain('bekommst du gleich');
    expect(button.disabled).toBe(false);
  });
});
