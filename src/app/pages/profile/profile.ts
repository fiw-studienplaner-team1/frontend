import { Component, computed, inject } from '@angular/core';
import { CurrentUser } from '../../services/auth/current-user';
import { LecturerProfile } from './lecturer-profile/lecturer-profile';
import { StudentProfile } from './student-profile/student-profile';
import { UserInfo } from './user-info/user-info';

// Eine Seite und eine Adresse fuer alle Rollen, ohne id in der URL: Es ist immer das eigene Profil,
// das Backend erkennt das Konto am Token. Oben die Daten fuer alle, darunter je Rolle ein Abschnitt.
// Bei mehreren Rollen erscheinen alle passenden Abschnitte.
// TODO: Abschnitte mit echten Daten fuellen und danach den Hinweis "Diese Seite folgt bald" entfernen
@Component({
  selector: 'app-profile',
  imports: [UserInfo, StudentProfile, LecturerProfile],
  templateUrl: './profile.html',
})
export class Profile {
  protected readonly user = inject(CurrentUser).user;
  protected readonly roles = computed(() => this.user()?.roles ?? []);
}
