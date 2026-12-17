import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { Role } from '../../models/user';
import { CurrentUser } from './current-user';

// Startseite je Rolle. Bei mehreren Rollen gilt die erste passende in dieser Reihenfolge.
const START_PAGES: { role: Role; route: string }[] = [
  { role: 'STUDENT', route: '/home' },
  { role: 'LECTURER', route: '/statistics' },
  { role: 'ADMIN', route: '/manage-modules' },
];

// Fuer die leere Adresse (/): wartet auf die Rollen und leitet zur passenden Startseite weiter
export const startPageGuard: CanActivateFn = () => {
  const currentUser = inject(CurrentUser);
  const router = inject(Router);
  currentUser.loadIfNeeded();

  return toObservable(currentUser.status).pipe(
    filter((status) => status !== 'loading'),
    take(1),
    map((status) => {
      if (status === 'error') {
        return true; // hier bleiben, das Layout zeigt die Fehlermeldung
      }
      const roles = currentUser.user()?.roles ?? [];
      const startPage = START_PAGES.find((page) => roles.includes(page.role));
      return router.createUrlTree([startPage?.route ?? '/profile']);
    })
  );
};
