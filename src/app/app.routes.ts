import { Routes } from '@angular/router';
import { Dashboard } from './pages/dashboard/dashboard';
import { AppLayout } from './pages/app-layout/app-layout';
import { authGuard, guestGuard } from './services/auth/auth-guard';
import { roleGuard } from './services/auth/role-guard';
import { startPageGuard } from './services/auth/start-page-guard';

// Die Startseite (Dashboard, /home) wird sofort geladen. Die anderen Seiten laedt der Browser erst,
// wenn sie geoeffnet werden (Lazy Loading, loadComponent): Sie brauchen viel Angular Material/CDK
// (Drag-and-Drop, Menues, Dialoge, Chips), das sonst schon beim Start geladen wuerde.
export const routes: Routes = [
  // Login-Seite: ohne Navbar; Eingeloggte werden zur Startseite weitergeleitet
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
    canActivate: [guestGuard],
  },

  // Alle anderen Seiten liegen im Layout (Navbar bleibt stehen, nur der Inhalt wechselt)
  // und sind nur mit gueltiger Sitzung erreichbar
  {
    path: '',
    component: AppLayout,
    canActivate: [authGuard],
    children: [
      // home ist als url kuerzer und einfacher als dashboard
      { path: 'home', component: Dashboard, canActivate: [roleGuard('STUDENT')] },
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
