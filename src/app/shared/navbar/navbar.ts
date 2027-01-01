import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { CurrentUser } from '../../services/auth/current-user';
import { Brand } from '../brand/brand';
import { MENU_SECTIONS } from './menu-sections';

@Component({
  imports: [RouterLink, RouterLinkActive, MatIconModule, Brand],
  selector: 'app-navbar',
  styleUrl: './navbar.css',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly currentUser = inject(CurrentUser);

  // Abschnitte der eigenen Rollen. Gemeinsame Menuepunkte stehen nur im ersten Abschnitt, leere Abschnitte fallen weg.
  protected readonly sections = computed(() => {
    const roles = this.currentUser.user()?.roles ?? [];
    const shownRoutes = new Set<string>();

    return MENU_SECTIONS.filter((section) => roles.includes(section.role)).map((section) => {
      const items = section.items.filter((item) => !shownRoutes.has(item.route));
      items.forEach((item) => shownRoutes.add(item.route));
      return { ...section, items };
    }).filter((section) => section.items.length > 0);
  });
}
