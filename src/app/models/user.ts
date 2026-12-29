// Rollen wie im Backend (Enum Role)
export type Role = 'STUDENT' | 'LECTURER' | 'ADMIN';

// So heissen die Rollen auf der Oberflaeche
export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Studentin',
  LECTURER: 'Lehrende',
  ADMIN: 'Admin',
};

// Studienform wie im Backend (Enum StudyMode), wird bei der Registrierung abgefragt
export type StudyMode = 'VOLLZEIT' | 'TEILZEIT';

// So heissen die Studienformen auf der Oberflaeche
export const STUDY_MODE_LABELS: Record<StudyMode, string> = {
  VOLLZEIT: 'Vollzeit',
  TEILZEIT: 'Teilzeit',
};

// Das angemeldete Konto, wie es GET /users/me liefert
export interface User {
  username: string;
  roles: Role[];
}
