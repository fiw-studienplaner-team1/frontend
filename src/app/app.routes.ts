import { Routes } from '@angular/router';
import { ModuleUebersicht } from './module-uebersicht/module-uebersicht';
import { Moduleplanner } from './moduleplanner/moduleplanner';
import { ModuleDetail } from './module-detail/module-detail';

export const routes: Routes = [
  { path: 'module', component: ModuleUebersicht },
  { path: 'moduleplanner', component: Moduleplanner },
  { path: '', redirectTo: 'module', pathMatch: 'full' },
  // Geladen wird nur ueber die id. Der lesbare Teil (slug) ist optional und wird von der Detailseite korrigiert.
  { path: 'module/:id', component: ModuleDetail },
  { path: 'module/:id/:slug', component: ModuleDetail },

];
