import { Component, signal, OnInit, inject } from '@angular/core';
import { Module, MODULE_TYPE_LABEL, CYCLE_LABEL, MODULE_FORM_LABEL, getModuleSlug } from '../../models/module';
import { ModulApi } from '../../services/modul-api';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-module-list',
  imports: [RouterLink],
  templateUrl: './module-list.html',
})
export class ModuleList implements OnInit {
  private api = inject(ModulApi); 

  status = signal<'loading' | 'error' | 'ok'>('loading');
  module = signal<Module[]>([]);

  readonly typeLabel = MODULE_TYPE_LABEL;
  readonly cycleLabel = CYCLE_LABEL;
  readonly formLabel = MODULE_FORM_LABEL;
  // Damit das Template die Funktion aufrufen kann (Templates sehen nur, was in der Komponente steht)
  readonly slug = getModuleSlug;

  ngOnInit() {
    this.api.getModule().subscribe({
      next: (daten) => {
        this.module.set(daten);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }
}