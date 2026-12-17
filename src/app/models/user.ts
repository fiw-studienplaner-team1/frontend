// Rollen wie im Backend (Enum Role)
export type Role = 'STUDENT' | 'LECTURER' | 'ADMIN';

// Das angemeldete Konto, wie es GET /users/me liefert
export interface User {
  username: string;
  roles: Role[];
}
