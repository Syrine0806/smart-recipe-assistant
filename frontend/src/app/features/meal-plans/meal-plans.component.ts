import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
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
  showAiForm = false;
  saving = false;
  generatingAi = false;

  formName = '';
  formStart: Date | null = null;
  formEnd: Date | null = null;

  aiGoal = '';
  aiName = '';
  aiStart: Date | null = null;
  aiTargetDailyCalories = 2000;

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly mealPlanService: MealPlanService,
    private readonly notification: NotificationService,
    private readonly router: Router,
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

  generateAiPlan(): void {
    if (!this.aiGoal.trim() || !this.aiStart) {
      this.notification.error('Goal and start date are required.');
      return;
    }

    if (!Number.isInteger(this.aiTargetDailyCalories) || this.aiTargetDailyCalories < 800 || this.aiTargetDailyCalories > 5000) {
      this.notification.error('Target daily calories must be between 800 and 5000.');
      return;
    }

    this.generatingAi = true;
    const startDate = this.aiStart.toISOString().slice(0, 10);
    const payload = {
      goal: this.aiGoal.trim(),
      startDate,
      name: this.aiName.trim() || undefined,
      targetDailyCalories: this.aiTargetDailyCalories,
    };

    this.mealPlanService.generateAiPlan(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: plan => {
          this.notification.success('AI meal plan created!');
          this.generatingAi = false;
          this.showAiForm = false;
          this.aiGoal = '';
          this.aiName = '';
          this.aiStart = null;
          this.aiTargetDailyCalories = 2000;
          this.router.navigate(['/meal-plans', plan.id]);
        },
        error: err => {
          this.notification.error(err?.error?.error || 'Failed to generate AI meal plan.');
          this.generatingAi = false;
        },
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
