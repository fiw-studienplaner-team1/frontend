import { Routes } from '@angular/router';
import { ModuleList } from './pages/module-list/module-list';

// Die Startseite (ModuleList) wird sofort geladen. Die anderen Seiten laedt der Browser erst,
// wenn sie geoeffnet werden (Lazy Loading, loadComponent): Sie brauchen viel Angular Material/CDK
// (Drag-and-Drop, Menues, Dialoge, Chips), das sonst schon beim Start geladen wuerde.
export const routes: Routes = [
  { path: 'module', component: ModuleList },
  {
    path: 'module-planner',
    loadComponent: () => import('./pages/module-planner/module-planner').then((m) => m.ModulePlanner),
  },
  { path: '', redirectTo: 'module', pathMatch: 'full' },
  // Geladen wird nur ueber die id. Der lesbare Teil (slug) ist optional und wird von der Detailseite korrigiert.
  {
    path: 'module/:id',
    loadComponent: () => import('./pages/module-detail/module-detail').then((m) => m.ModuleDetail),
  },
  {
    path: 'module/:id/:slug',
    loadComponent: () => import('./pages/module-detail/module-detail').then((m) => m.ModuleDetail),
  },
  // Muss als letzte Route stehen: faengt alle URLs ab, zu denen keine Route oben passt
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
