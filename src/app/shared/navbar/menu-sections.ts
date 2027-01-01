import { Role } from '../../models/user';

export interface MenuItem {
  label: string;
  route: string;
  icon: string;
}

export interface MenuSection {
  role: Role;
  title: string;
  items: MenuItem[];
}

const MODULE_PLANNER: MenuItem = { label: 'Modulplaner', route: '/module-planner', icon: 'calendar_today' };
const ALL_MODULES: MenuItem = { label: 'Alle Module', route: '/module', icon: 'list_alt' };

// Navigation je Rolle. Neuer Menuepunkt: hier beim passenden Abschnitt ergaenzen.
export const MENU_SECTIONS: MenuSection[] = [
  {
    role: 'STUDENT',
    title: 'Studium',
    items: [
      { label: 'Home', route: '/home', icon: 'home' },
      MODULE_PLANNER,
      ALL_MODULES,
      { label: 'Prüfungsversuche', route: '/exam-attempts', icon: 'assignment_turned_in' },
    ],
  },
  {
    role: 'LECTURER',
    title: 'Lehre',
    items: [{ label: 'Statistiken', route: '/statistics', icon: 'bar_chart' }, MODULE_PLANNER, ALL_MODULES],
  },
  // Admins ohne die Rolle Lehrende: gleiche Aufteilung, aber ohne Statistiken (die Seite ist nur fuer Lehrende)
  {
    role: 'ADMIN',
    title: 'Lehre',
    items: [MODULE_PLANNER, ALL_MODULES],
  },
  {
    role: 'ADMIN',
    title: 'Verwaltung',
    items: [
      { label: 'Module verwalten', route: '/manage-modules', icon: 'edit_note' },
      { label: 'Benutzer & Rollen', route: '/manage-users', icon: 'group' },
    ],
  },
];
