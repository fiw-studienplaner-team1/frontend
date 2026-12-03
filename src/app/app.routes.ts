import { Routes } from '@angular/router';
import { ModuleList } from './pages/module-list/module-list';
import { Dashboard } from './dashboard/dashboard';
import { AppLayout } from './app-layout/app-layout';
import { Login } from './login/login';
import { authGuard, guestGuard } from './services/auth/auth-guard';

// Die Startseite (ModuleList) wird sofort geladen. Die anderen Seiten laedt der Browser erst,
// wenn sie geoeffnet werden (Lazy Loading, loadComponent): Sie brauchen viel Angular Material/CDK
// (Drag-and-Drop, Menues, Dialoge, Chips), das sonst schon beim Start geladen wuerde.
export const routes: Routes = [
  // Login-Seite: ohne Navbar; Eingeloggte werden zur Startseite weitergeleitet
  { path: 'login', component: Login, canActivate: [guestGuard] },

  // Alle anderen Seiten liegen im Layout (Navbar bleibt stehen, nur der Inhalt wechselt)
  // und sind nur mit gueltiger Sitzung erreichbar
  {
    path: '',
    component: AppLayout,
    canActivate: [authGuard],
    children: [
      { path: 'home', component: Dashboard }, //home ist als url kuerzer und einfacher als dashboard
      { path: 'module', component: ModuleList },
      { path: 'module-planner', loadComponent: () => import('./pages/module-planner/module-planner').then((m) => m.ModulePlanner)},
      {
        path: 'module/:id',
        loadComponent: () => import('./pages/module-detail/module-detail').then((m) => m.ModuleDetail),
      },
      {
        path: 'module/:id/:slug',
        loadComponent: () => import('./pages/module-detail/module-detail').then((m) => m.ModuleDetail),
      },
      ],
  },
  // Muss als letzte Route stehen: faengt alle URLs ab, zu denen keine Route oben passt
      {
        path: '**',
        loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
      },
    

  // Unbekannte Adressen: zurueck zur Startseite (der Guard schickt Ausgeloggte zum Login)
  { path: '**', redirectTo: '' },
];