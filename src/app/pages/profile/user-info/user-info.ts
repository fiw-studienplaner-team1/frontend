import { Component, computed, input } from '@angular/core';
import { ROLE_LABELS, User } from '../../../models/user';

// Daten, die jedes Konto hat, egal mit welcher Rolle
// TODO: E-Mail ergaenzen, sobald das Backend sie mit Name und Rollen liefert
@Component({
  selector: 'app-user-info',
  templateUrl: './user-info.html',
})
export class UserInfo {
  readonly user = input.required<User>();

  protected readonly roleNames = computed(() =>
    this.user()
      .roles.map((role) => ROLE_LABELS[role])
      .join(', ')
  );
}
