import { Component, OnInit } from '@angular/core';
import { signal, inject} from '@angular/core';
import { computed } from '@angular/core';
import { SemesterProgressItem } from '../../models/dashboard';
import { SemesterProgressStatus } from '../../models/dashboard';
import { SEMESTER_PROGRESS_STATUS_LABEL } from '../../models/dashboard';
import { LoadStatus } from '../../models/load-status';
import { RouterLink } from '@angular/router';
import { WelcomeBanner } from './welcome-banner/welcome-banner';
import { UserApi } from '../../services/user-api';

@Component({
  imports: [WelcomeBanner],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
 private readonly userApi = inject(UserApi);
 name = signal<string>('');
 
 status = signal<LoadStatus>('loading');
 
 
  ngOnInit() {
    this.userApi.getCurrentUser().subscribe({
      next: (user) => {
        this.name.set(user.username);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }
















}
