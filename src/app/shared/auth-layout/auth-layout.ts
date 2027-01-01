import { Component } from '@angular/core';
import { Brand } from '../brand/brand';

// Rahmen fuer Seiten ohne Navbar (Login, E-Mail-Bestaetigung): Logo oben, Inhalt zentriert darunter.
// <app-auth-layout> ... </app-auth-layout>
@Component({
  selector: 'app-auth-layout',
  imports: [Brand],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayout {}
