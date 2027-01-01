import { Routes } from '@angular/router';
import { AppLayout } from './pages/app-layout/app-layout';
import { authGuard, guestGuard } from './services/auth/auth-guard';
import { roleGuard } from './services/auth/role-guard';
import { startPageGuard } from './services/auth/start-page-guard';

// Alle Seiten laedt der Browser erst, wenn sie geoeffnet werden (Lazy Loading, loadComponent):
// Sie brauchen viel Angular Material/CDK (Drag-and-Drop, Menues, Dialoge, Chips), das sonst schon
// beim Start geladen wuerde. Auch die Startseite (Home), sonst liegt das Start-Bundle ueber dem Budget (500 kB).
export const routes: Routes = [
  // Login-Seite: ohne Navbar; Eingeloggte werden zur Startseite weitergeleitet
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
    canActivate: [guestGuard],
  },

  // Ziel des Links aus der Bestaetigungs-Mail: ohne Navbar und ohne Guard, weil man noch nicht eingeloggt sein kann
  {
    path: 'verify-email',
    loadComponent: () => import('./pages/verify-email/verify-email').then((m) => m.VerifyEmail),
  },

  // Ziel des Links aus der Einladungs-Mail fuer Lehrende, ebenfalls ohne Navbar und ohne Guard
  {
    path: 'accept-invitation',
    loadComponent: () =>
      import('./pages/accept-invitation/accept-invitation').then((m) => m.AcceptInvitation),
  },

  // Alle anderen Seiten liegen im Layout (Navbar bleibt stehen, nur der Inhalt wechselt)
  // und sind nur mit gueltiger Sitzung erreichbar
  {
    path: '',
    component: AppLayout,
    canActivate: [authGuard],
    children: [
      {
        path: 'home',
        canActivate: [roleGuard('STUDENT')],
        loadComponent: () => import('./pages/home/home').then((m) => m.Home),
      },
      {
        path: 'module',
        loadComponent: () => import('./pages/module-list/module-list').then((m) => m.ModuleList),
      },
      {
        path: 'module-planner',
        loadComponent: () =>
          import('./pages/module-planner/module-planner').then((m) => m.ModulePlanner),
      },
      {
        path: 'module/:id',
        loadComponent: () =>
          import('./pages/module-detail/module-detail').then((m) => m.ModuleDetail),
      },
      {
        path: 'module/:id/:slug',
        loadComponent: () =>
          import('./pages/module-detail/module-detail').then((m) => m.ModuleDetail),
      },
      {
        path: 'exam-attempts',
        canActivate: [roleGuard('STUDENT')],
        loadComponent: () =>
          import('./pages/exam-attempts/exam-attempts').then((m) => m.ExamAttempts),
      },
      {
        path: 'manage-users',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () => import('./pages/manage-users/manage-users').then((m) => m.ManageUsers),
      },
      // Diese drei Seiten sind erst angelegt, der Inhalt folgt spaeter
      {
        path: 'statistics',
        canActivate: [roleGuard('LECTURER')],
        loadComponent: () => import('./pages/statistics/statistics').then((m) => m.Statistics),
      },
      {
        path: 'manage-modules',
        canActivate: [roleGuard('ADMIN')],
        loadComponent: () =>
          import('./pages/manage-modules/manage-modules').then((m) => m.ManageModules),
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'no-access',
        loadComponent: () => import('./pages/no-access/no-access').then((m) => m.NoAccess),
      },
      // Leere Adresse (/): der Guard leitet zur Startseite der eigenen Rolle
      {
        path: '',
        pathMatch: 'full',
        canActivate: [startPageGuard],
        runGuardsAndResolvers: 'always', // damit "Erneut versuchen" nach einem Ladefehler weiterleitet
        children: [],
      },
      
      
      { // Muss als letzte Route stehen: faengt alle unbekannten URLs ab (Navbar bleibt sichtbar)
        path: '**',
        loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];
