import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterOutlet } from '@angular/router';
import { Navbar } from '../../shared/navbar/navbar';
import { Header } from '../../shared/header/header';
import { CurrentUser } from '../../services/auth/current-user';

@Component({
  imports: [RouterOutlet, Navbar, Header, MatButtonModule],
  selector: 'app-layout',
  styleUrl: './app-layout.css',
  templateUrl: './app-layout.html',
})
export class AppLayout {
  protected readonly currentUser = inject(CurrentUser);

  constructor() {
    // Das Layout wird nach jeder Anmeldung und nach dem Neuladen neu aufgebaut
    this.currentUser.load();
  }
}
