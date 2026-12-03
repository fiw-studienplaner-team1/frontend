import { Routes } from '@angular/router';
import { ModuleList } from './pages/module-list/module-list';
import { ModulePlanner } from './pages/module-planner/module-planner';
import { ModuleDetail } from './pages/module-detail/module-detail';
import { NotFound } from './pages/not-found/not-found';

export const routes: Routes = [
  { path: 'module', component: ModuleList },
  { path: 'module-planner', component: ModulePlanner },
  { path: '', redirectTo: 'module', pathMatch: 'full' },
  // Geladen wird nur ueber die id. Der lesbare Teil (slug) ist optional und wird von der Detailseite korrigiert.
  { path: 'module/:id', component: ModuleDetail },
  { path: 'module/:id/:slug', component: ModuleDetail },
  // Muss als letzte Route stehen: faengt alle URLs ab, zu denen keine Route oben passt
  { path: '**', component: NotFound },
];
