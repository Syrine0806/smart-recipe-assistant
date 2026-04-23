import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AdminService, AdminMealPlan, AdminMealPlanDetail } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-admin-meal-plans',
  templateUrl: './meal-plans.component.html',
  styleUrls: ['./meal-plans.component.scss'],
})
export class AdminMealPlansComponent implements OnInit, OnDestroy {
  mealPlans: AdminMealPlan[] = [];
  filtered: AdminMealPlan[] = [];
  loading = true;
  error = '';
  searchTerm = '';
  deletingId: string | null = null;

  viewingPlan: AdminMealPlanDetail | null = null;
  viewLoading = false;

  readonly displayedColumns = ['id', 'name', 'username', 'dates', 'itemCount', 'createdAt', 'actions'];

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly adminService: AdminService,
    private readonly notification: NotificationService,
  ) {}

  ngOnInit(): void {
    this.loadMealPlans();
  }

  loadMealPlans(): void {
    this.loading = true;
    this.adminService.getMealPlans().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.mealPlans = res.mealPlans;
        this.applyFilter();
        this.loading = false;
      },
      error: () => { this.error = 'Failed to load meal plans.'; this.loading = false; },
    });
  }

  applyFilter(): void {
    const q = this.searchTerm.toLowerCase().trim();
    this.filtered = q
      ? this.mealPlans.filter(p =>
          p.name.toLowerCase().includes(q) ||
          (p.username || '').toLowerCase().includes(q)
        )
      : [...this.mealPlans];
  }

  viewPlan(plan: AdminMealPlan): void {
    this.viewLoading = true;
    this.adminService.getMealPlanById(plan.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: detail => {
        this.viewingPlan = detail;
        this.viewLoading = false;
      },
      error: () => {
        this.notification.error('Failed to load meal plan details.');
        this.viewLoading = false;
      },
    });
  }

  closeDetail(): void {
    this.viewingPlan = null;
  }

  deleteMealPlan(plan: AdminMealPlan): void {
    if (!confirm(`Delete meal plan "${plan.name}"?`)) return;
    this.deletingId = plan.id;

    this.adminService.deleteMealPlan(plan.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.mealPlans = this.mealPlans.filter(p => p.id !== plan.id);
        this.applyFilter();
        this.deletingId = null;
        if (this.viewingPlan?.id === plan.id) this.viewingPlan = null;
        this.notification.success('Meal plan deleted.');
      },
      error: () => {
        this.notification.error('Failed to delete meal plan.');
        this.deletingId = null;
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
