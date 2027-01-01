import { Component } from '@angular/core';
import { Brand } from '../brand/brand';

// Rahmen fuer Seiten ohne Navbar (Login, E-Mail-Bestaetigung): Logo oben, Inhalt zentriert darunter.
// <app-auth-page> ... </app-auth-page>
@Component({
  selector: 'app-auth-page',
  imports: [Brand],
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.css',
})
export class AuthPage {}
