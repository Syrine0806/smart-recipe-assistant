import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AdminService, AdminFavorite } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-admin-favorites',
  templateUrl: './favorites.component.html',
  styleUrls: ['./favorites.component.scss'],
})
export class AdminFavoritesComponent implements OnInit, OnDestroy {
  favorites: AdminFavorite[] = [];
  filtered: AdminFavorite[] = [];
  loading = true;
  error = '';
  searchTerm = '';
  deletingId: string | null = null;

  readonly displayedColumns = ['id', 'username', 'recipeTitle', 'recipeCategory', 'favoritedAt', 'actions'];

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly adminService: AdminService,
    private readonly notification: NotificationService,
  ) {}

  ngOnInit(): void {
    this.loadFavorites();
  }

  loadFavorites(): void {
    this.loading = true;
    this.adminService.getFavorites().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.favorites = res.favorites;
        this.applyFilter();
        this.loading = false;
      },
      error: () => { this.error = 'Failed to load favorites.'; this.loading = false; },
    });
  }

  applyFilter(): void {
    const q = this.searchTerm.toLowerCase().trim();
    this.filtered = q
      ? this.favorites.filter(f =>
          (f.username || '').toLowerCase().includes(q) ||
          (f.recipeTitle || '').toLowerCase().includes(q) ||
          (f.recipeCategory || '').toLowerCase().includes(q)
        )
      : [...this.favorites];
  }

  deleteFavorite(fav: AdminFavorite): void {
    if (!confirm(`Remove "${fav.recipeTitle}" from ${fav.username}'s favorites?`)) return;
    this.deletingId = fav.id;

    this.adminService.deleteFavorite(fav.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.favorites = this.favorites.filter(f => f.id !== fav.id);
        this.applyFilter();
        this.deletingId = null;
        this.notification.success('Favorite removed.');
      },
      error: () => {
        this.notification.error('Failed to remove favorite.');
        this.deletingId = null;
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
