import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ACCOUNT_STATUS_LABEL, Account, AccountStatus } from '../../models/account';
import { LoadStatus } from '../../models/load-status';
import { ROLE_LABELS } from '../../models/user';
import { AccountApi } from '../../services/account-api';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { PageBanner } from '../../shared/page-banner/page-banner';
import { SNACK_BAR_CONFIG } from '../../shared/snack-bar-config/snack-bar-config';
import { LecturerDialogService } from './lecturer-dialog/lecturer-dialog';

type StatusFilter = 'ALL' | AccountStatus;

// Aussehen des Status-Chips. icon ist der Name aus Material Symbols, style das Ende der Klasse pi-chip--...
const STATUS_CHIP: Record<AccountStatus, { icon: string; style: string }> = {
  INVITED: { icon: 'mail', style: 'info' },
  UNVERIFIED: { icon: 'schedule', style: 'warning' },
  ACTIVE: { icon: 'check', style: 'success' },
  ARCHIVED: { icon: 'inventory_2', style: 'neutral' },
};

// Seite "Benutzer & Rollen" fuer Admins: alle Konten, Lehrende anlegen und Einladungen erneut senden
@Component({
  selector: 'app-manage-users',
  imports: [
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    PageBanner,
  ],
  templateUrl: './manage-users.html',
  styleUrl: './manage-users.css',
})
export class ManageUsers implements OnInit {
  private readonly accountApi = inject(AccountApi);
  private readonly lecturerDialog = inject(LecturerDialogService);
  private readonly errorSnackbar = inject(ErrorSnackbar);
  private readonly snackBar = inject(MatSnackBar);

  status = signal<LoadStatus>('loading');
  accounts = signal<Account[]>([]);
  statusFilter = signal<StatusFilter>('ALL');
  resendingIds = signal<ReadonlySet<number>>(new Set()); // Konten, deren Einladung gerade verschickt wird

  // Es sind immer alle Konten geladen, deshalb filtert das Frontend selbst (ohne ?status= im Backend)
  filteredAccounts = computed(() => {
    const filter = this.statusFilter();
    return this.accounts().filter((account) => filter === 'ALL' || account.status === filter);
  });

  readonly statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Alle Konten' },
    { value: 'INVITED', label: ACCOUNT_STATUS_LABEL.INVITED },
    { value: 'ACTIVE', label: ACCOUNT_STATUS_LABEL.ACTIVE },
  ];
  readonly statusLabel = ACCOUNT_STATUS_LABEL;
  readonly statusChip = STATUS_CHIP;

  ngOnInit(): void {
    this.loadAccounts();
  }

  loadAccounts(): void {
    this.accountApi.getAllAccounts().subscribe({
      next: (accounts) => {
        this.accounts.set(accounts);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }

  // z. B. "Prof. Dr. Anna Muster"
  getDisplayName({ title, username }: Account): string {
    return title ? `${title} ${username}` : username;
  }

  getRoleNames({ roles }: Account): string {
    return roles.map((role) => ROLE_LABELS[role]).join(', ');
  }

  addLecturer(): void {
    this.lecturerDialog.open().subscribe((account) => {
      if (!account) return; // abgebrochen
      if (this.statusFilter() !== 'INVITED') {
        this.statusFilter.set('ALL'); // sonst waere das neue Konto nicht zu sehen
      }
      this.showMessage(`Das Konto wurde angelegt. Die Einladung geht an ${account.email}.`);
      this.loadAccounts();
    });
  }

  resendInvitation(account: Account): void {
    this.setResending(account.id, true);
    this.accountApi.resendInvitation(account.id).subscribe({
      next: () => {
        this.setResending(account.id, false);
        this.showMessage(
          `Eine neue Einladung geht an ${account.email}. Der alte Link gilt nicht mehr.`,
        );
      },
      error: (err: HttpErrorResponse) => {
        this.setResending(account.id, false);
        this.errorSnackbar.showError(err, 'Die Einladung konnte nicht verschickt werden.');
        // Die Einladung wurde inzwischen angenommen oder das Konto archiviert: Liste ist veraltet
        if (err.status === 404 || err.status === 409) this.loadAccounts();
      },
    });
  }

  private setResending(id: number, resending: boolean): void {
    this.resendingIds.update((current) => {
      const ids = new Set(current);
      if (resending) ids.add(id);
      else ids.delete(id);
      return ids;
    });
  }

  private showMessage(message: string): void {
    this.snackBar.open(message, 'OK', SNACK_BAR_CONFIG);
  }
}
