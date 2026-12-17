// Rollen wie im Backend (Enum Role)
export type Role = 'STUDENT' | 'LECTURER' | 'ADMIN';

// So heissen die Rollen auf der Oberflaeche
export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Studentin',
  LECTURER: 'Lehrende',
  ADMIN: 'Admin',
};

// Das angemeldete Konto, wie es GET /users/me liefert
export interface User {
  username: string;
  roles: Role[];
}
