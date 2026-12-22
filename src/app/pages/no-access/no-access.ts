import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';

// Seite fuer Angemeldete ohne passende Rolle, hierhin leitet der roleGuard
@Component({
  selector: 'app-no-access',
  imports: [RouterLink, MatButtonModule],
  templateUrl: './no-access.html',
})
export class NoAccess {}
