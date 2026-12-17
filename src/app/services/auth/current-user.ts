import { Service, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { LoadStatus } from '../../models/load-status';
import { User } from '../../models/user';
import { UserApi } from '../user-api';

// Merkt sich Name und Rollen des angemeldeten Kontos, solange die App offen ist.
// Bewusst nicht im localStorage: So gelten nach dem Neuladen immer die aktuellen Rollen.
@Service()
export class CurrentUser {
  private readonly userApi = inject(UserApi);
  private request: Subscription | null = null;

  readonly user = signal<User | null>(null); // null = nicht angemeldet oder noch nicht geladen
  readonly status = signal<LoadStatus>('loading');

  load(): void {
    this.clear();
    this.request = this.userApi.getCurrentUser().subscribe({
      next: (user) => {
        this.user.set(user);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }

  // Guard und Layout brauchen beide die Rollen: Nur wer zuerst fragt, loest die Anfrage aus
  loadIfNeeded(): void {
    if (this.request === null) {
      this.load();
    }
  }

  // Beim Abmelden: auch eine noch laufende Anfrage abbrechen,
  // sonst koennten die Rollen des alten Kontos verspaetet ankommen
  clear(): void {
    this.request?.unsubscribe();
    this.request = null;
    this.user.set(null);
    this.status.set('loading');
  }
}
