import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AdminService } from '../../../core/services/admin.service';
import { User } from '../../../core/models/user.model';

@Component({
  selector: 'app-admin-users',
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.scss'],
})
export class UsersComponent implements OnInit, OnDestroy {
  users: User[]  = [];
  loading        = true;
  error          = '';
  deletingId: string | null = null;

  readonly displayedColumns = ['id', 'username', 'email', 'role', 'actions'];

  private readonly destroy$ = new Subject<void>();

  constructor(private readonly adminService: AdminService) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.adminService.getUsers().pipe(takeUntil(this.destroy$)).subscribe({
      next:  users => { this.users = users; this.loading = false; },
      error: ()    => { this.error = 'Failed to load users.'; this.loading = false; },
    });
  }

  deleteUser(user: User): void {
    if (user.role === 'admin') return;
    if (!confirm(`Delete user "${user.username}"?`)) return;

    this.deletingId = user.id;
    this.adminService.deleteUser(user.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.users = this.users.filter(u => u.id !== user.id);
        this.deletingId = null;
      },
      error: () => {
        this.error = 'Failed to delete user.';
        this.deletingId = null;
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
