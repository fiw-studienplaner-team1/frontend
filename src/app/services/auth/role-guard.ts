import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Role } from '../../models/user';
import { CurrentUser } from './current-user';

// Laesst nur Konten mit mindestens einer der erlaubten Rollen auf die Seite.
// Das steuert nur die Anzeige: Das Backend muss Rollen bei eigenen Endpunkten selbst pruefen.
export function roleGuard(...allowedRoles: Role[]): CanActivateFn {
  return () => {
    const currentUser = inject(CurrentUser);
    const router = inject(Router);

    return currentUser.whenLoaded().pipe(
      map((status) => {
        if (status === 'error') {
          return router.createUrlTree(['/']); // dort zeigt das Layout die Fehlermeldung
        }
        const roles = currentUser.user()?.roles ?? [];
        return roles.some((role) => allowedRoles.includes(role))
          ? true
          : router.createUrlTree(['/no-access']);
      })
    );
  };
}
