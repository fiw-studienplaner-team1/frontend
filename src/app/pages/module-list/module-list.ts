import { Component, signal, OnInit, inject } from '@angular/core';
import { Module, MODULE_TYPE_LABEL, CYCLE_LABEL, MODULE_FORM_LABEL, getModuleLink } from '../../models/module';
import { ModuleApi } from '../../services/module-api';
import { LoadStatus } from '../../models/load-status';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-module-list',
  imports: [RouterLink],
  templateUrl: './module-list.html',
})
export class ModuleList implements OnInit {
  private readonly moduleApi = inject(ModuleApi); 

  status = signal<LoadStatus>('loading');
  modules = signal<Module[]>([]);

  readonly typeLabel = MODULE_TYPE_LABEL;
  readonly cycleLabel = CYCLE_LABEL;
  readonly formLabel = MODULE_FORM_LABEL;
  // Link zur Moduldetailseite mit Slug (siehe models/module.ts).
  // Damit das Template die Funktion aufrufen kann (Templates sehen nur, was in der Komponente steht)
  readonly getModuleLink = getModuleLink;

  ngOnInit() {
    this.moduleApi.getAllModules().subscribe({
      next: (data) => {
        this.modules.set(data);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }
}