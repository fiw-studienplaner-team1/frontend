import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ACCOUNT_STATUS_LABEL, Account, AccountStatus } from '../../models/account';
import { LoadStatus } from '../../models/load-status';
import { ROLE_LABELS, Role } from '../../models/user';
import { AccountApi } from '../../services/account-api';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { FilterList } from '../../shared/filter-list/filter-list';
import { FilterOption, FilterSelect } from '../../shared/filter-select/filter-select';
import { PageBanner } from '../../shared/page-banner/page-banner';
import { SNACK_BAR_CONFIG } from '../../shared/snack-bar-config/snack-bar-config';
import { LecturerDialogService } from './lecturer-dialog/lecturer-dialog';

type StatusFilter = 'ALL' | AccountStatus;
type RoleFilter = 'ALL' | Role;
type SortOrder = 'NAME_ASC' | 'NAME_DESC';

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
    MatIconModule,
    FilterList,
    FilterSelect,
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
  resendingIds = signal<ReadonlySet<number>>(new Set()); // Konten, deren Einladung gerade verschickt wird

  search = signal('');
  statusFilter = signal<StatusFilter>('ALL');
  roleFilter = signal<RoleFilter>('ALL');
  sortOrder = signal<SortOrder>('NAME_ASC');

  // Sortieren zaehlt nicht als Filter, dabei verschwindet nichts
  hasActiveFilter = computed(
    () => this.search() !== '' || this.statusFilter() !== 'ALL' || this.roleFilter() !== 'ALL',
  );

  // Es sind immer alle Konten geladen, deshalb filtert das Frontend selbst (ohne ?status= im Backend)
  filteredAccounts = computed(() => {
    const query = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    const role = this.roleFilter();
    const direction = this.sortOrder() === 'NAME_ASC' ? 1 : -1;
    return this.accounts()
      .filter(
        (account) =>
          (status === 'ALL' || account.status === status) &&
          (role === 'ALL' || account.roles.includes(role)) &&
          `${this.getDisplayName(account)} ${account.email}`.toLowerCase().includes(query),
      )
      .sort((a, b) => direction * a.username.localeCompare(b.username, 'de'));
  });

  countText = computed(() => `${this.filteredAccounts().length} von ${this.accounts().length} Konten`);

  // Kennzahlen ueber der Liste, unabhaengig von Suche und Filtern
  stats = computed(() => {
    const active = this.accounts().filter(({ status }) => status === 'ACTIVE');
    return [
      { label: 'Aktive Konten', value: active.length, hint: 'mit Zugang', style: 'active' },
      {
        label: 'Archiviert',
        value: this.accounts().filter(({ status }) => status === 'ARCHIVED').length,
        hint: 'ohne Zugang',
        style: 'archived',
      },
      {
        label: 'Admins',
        value: active.filter(({ roles }) => roles.includes('ADMIN')).length,
        hint: 'mit Vollzugriff',
        style: 'admins',
      },
    ];
  });

  readonly statusOptions: FilterOption<StatusFilter>[] = [
    { value: 'ALL', label: 'Alle Status' },
    { value: 'ACTIVE', label: ACCOUNT_STATUS_LABEL.ACTIVE },
    { value: 'INVITED', label: ACCOUNT_STATUS_LABEL.INVITED },
    { value: 'UNVERIFIED', label: ACCOUNT_STATUS_LABEL.UNVERIFIED },
    { value: 'ARCHIVED', label: ACCOUNT_STATUS_LABEL.ARCHIVED },
  ];
  readonly roleOptions: FilterOption<RoleFilter>[] = [
    { value: 'ALL', label: 'Alle Rollen' },
    { value: 'STUDENT', label: ROLE_LABELS.STUDENT },
    { value: 'LECTURER', label: ROLE_LABELS.LECTURER },
    { value: 'ADMIN', label: ROLE_LABELS.ADMIN },
  ];
  readonly sortOptions: FilterOption<SortOrder>[] = [
    { value: 'NAME_ASC', label: 'Name A–Z' },
    { value: 'NAME_DESC', label: 'Name Z–A' },
  ];
  readonly roleLabels = ROLE_LABELS;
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

  // Anfangsbuchstaben von Vor- und Nachname, z. B. "AM"
  getInitials({ username }: Account): string {
    const names = username.trim().split(/\s+/);
    const initials = names.length > 1 ? [names[0], names[names.length - 1]] : names;
    return initials.map((name) => name.charAt(0).toUpperCase()).join('');
  }

  resetFilters(): void {
    this.search.set('');
    this.statusFilter.set('ALL');
    this.roleFilter.set('ALL');
  }

  addLecturer(): void {
    this.lecturerDialog.open().subscribe((account) => {
      if (!account) return; // abgebrochen
      this.resetFilters(); // sonst waere das neue Konto vielleicht nicht zu sehen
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
