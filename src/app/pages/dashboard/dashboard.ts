import { Component } from '@angular/core';
import { signal } from '@angular/core';
import { computed } from '@angular/core';
import { SemesterProgressItem } from '../../models/dashboard';
import { SemesterProgressStatus } from '../../models/dashboard';
import { SEMESTER_PROGRESS_STATUS_LABEL } from '../../models/dashboard';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
// TODO: Sobald Username im Backend verfügbar ist, hier Benutzername laden
name = signal<string>('');















}
