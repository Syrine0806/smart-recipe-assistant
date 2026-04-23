import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { MealPlanService } from '../../core/services/meal-plan.service';
import { NotificationService } from '../../core/services/notification.service';
import { MealPlan } from '../../core/models/meal-plan.model';

@Component({
  selector: 'app-meal-plans',
  templateUrl: './meal-plans.component.html',
  styleUrls: ['./meal-plans.component.scss'],
})
export class MealPlansComponent implements OnInit, OnDestroy {
  plans: MealPlan[] = [];
  loading = true;
  error = '';
  showForm = false;
  saving = false;

  formName = '';
  formStart: Date | null = null;
  formEnd: Date | null = null;

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly mealPlanService: MealPlanService,
    private readonly notification: NotificationService,
  ) {}

  ngOnInit(): void {
    this.loadPlans();
  }

  loadPlans(): void {
    this.loading = true;
    this.mealPlanService.getAll().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.plans = res.mealPlans;
        this.loading = false;
      },
      error: () => { this.error = 'Failed to load meal plans.'; this.loading = false; },
    });
  }

  createPlan(): void {
    if (!this.formName || !this.formStart || !this.formEnd) {
      this.notification.error('All fields are required.');
      return;
    }
    this.saving = true;
    const start = this.formStart.toISOString().slice(0, 10);
    const end = this.formEnd.toISOString().slice(0, 10);
    this.mealPlanService.create(this.formName, start, end)
      .pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.notification.success('Meal plan created!');
          this.showForm = false;
          this.formName = ''; this.formStart = null; this.formEnd = null;
          this.saving = false;
          this.loadPlans();
        },
        error: () => { this.notification.error('Failed to create plan.'); this.saving = false; },
      });
  }

  deletePlan(plan: MealPlan): void {
    if (!confirm(`Delete "${plan.name}"?`)) return;
    this.mealPlanService.delete(plan.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.plans = this.plans.filter(p => p.id !== plan.id);
        this.notification.success('Meal plan deleted.');
      },
      error: () => this.notification.error('Failed to delete plan.'),
    });
  }

  trackByPlan(_: number, plan: MealPlan): string { return plan.id; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
