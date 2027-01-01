import { Role } from './user';

// Status eines Kontos wie im Backend (Enum AccountStatus), wird dort berechnet
export type AccountStatus = 'INVITED' | 'UNVERIFIED' | 'ACTIVE' | 'ARCHIVED';

// So heissen die Status auf der Oberflaeche
export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  INVITED: 'Eingeladen',
  UNVERIFIED: 'Nicht bestätigt',
  ACTIVE: 'Aktiv',
  ARCHIVED: 'Archiviert',
};

// Ein Konto, wie Admins es sehen (GET /admin/users)
export interface Account {
  id: number;
  title: string | null; // nur bei Lehrenden, z. B. "Prof. Dr."
  username: string;
  email: string;
  roles: Role[];
  status: AccountStatus;
}

// Body fuer POST /admin/lecturers. Die Rolle LECTURER vergibt das Backend immer selbst.
export interface LecturerRequest {
  title: string | null;
  firstName: string;
  lastName: string;
  email: string;
  additionalRoles: Role[]; // erlaubt ist nur ADMIN
}
