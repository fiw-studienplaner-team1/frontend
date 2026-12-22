import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth-service';

// Nur mit gueltiger Sitzung (Token da, nicht abgelaufen, nicht inaktiv) auf die Seite
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.hasValidSession() ? true : router.createUrlTree(['/login']);
};

// Fuer die Login-Seite: wer schon eingeloggt ist, wird zur eigenen Startseite weitergeleitet
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.hasValidSession() ? router.createUrlTree(['/']) : true;
};
