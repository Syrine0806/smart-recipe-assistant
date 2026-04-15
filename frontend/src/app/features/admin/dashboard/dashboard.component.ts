import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AdminService, AdminStats } from '../../../core/services/admin.service';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent implements OnInit, OnDestroy {
  stats: AdminStats | null = null;
  loading  = true;
  error    = '';

  /** Stat cards shown in the top row */
  readonly statCards = [
    { key: 'totalRecipes',    label: 'Total Recipes',   icon: 'restaurant_menu', color: '#f57c00' },
    { key: 'totalUsers',      label: 'Total Users',     icon: 'people',          color: '#1976d2' },
    { key: 'totalCategories', label: 'Categories',      icon: 'category',        color: '#43a047' },
    { key: 'adminUsers',      label: 'Admin Users',     icon: 'admin_panel_settings', color: '#8e24aa' },
  ] as const;

  difficultyColors: Record<string, string> = {
    easy:   '#43a047',
    medium: '#f57c00',
    hard:   '#e53935',
  };

  private readonly destroy$ = new Subject<void>();

  constructor(private readonly adminService: AdminService) {}

  ngOnInit(): void {
    this.adminService.getStats().pipe(takeUntil(this.destroy$)).subscribe({
      next:  stats => { this.stats = stats; this.loading = false; },
      error: ()    => { this.error = 'Failed to load stats.'; this.loading = false; },
    });
  }

  objectEntries(obj: Record<string, number>): [string, number][] {
    return Object.entries(obj);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
