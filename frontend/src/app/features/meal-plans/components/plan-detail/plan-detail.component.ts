import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil, debounceTime, switchMap, distinctUntilChanged } from 'rxjs/operators';
import { MealPlanService } from '../../../../core/services/meal-plan.service';
import { RecipeService } from '../../../../core/services/recipe.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { MealPlanDetail, MealPlanItem, ShoppingListResponse } from '../../../../core/models/meal-plan.model';
import { Recipe } from '../../../../core/models/recipe.model';

interface DaySlot {
  dayOfWeek: number;
  dayName: string;
  meals: { [type: string]: MealPlanItem[] };
}

@Component({
  selector: 'app-plan-detail',
  templateUrl: './plan-detail.component.html',
  styleUrls: ['./plan-detail.component.scss'],
})
export class PlanDetailComponent implements OnInit, OnDestroy {
  plan: MealPlanDetail | null = null;
  loading = true;
  error = '';

  days: DaySlot[] = [];
  mealTypes = ['breakfast', 'lunch', 'dinner', 'snack'];
  dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  showAddForm = false;
  addDay = 0;
  addMealType = 'lunch';
  addServings = 1;
  recipeSearch = '';
  searchResults: Recipe[] = [];
  searching = false;
  selectedRecipe: Recipe | null = null;
  addingItem = false;

  showShoppingList = false;
  shoppingData: ShoppingListResponse | null = null;
  loadingShoppingList = false;

  showEditForm = false;
  editName = '';
  editStart: Date | null = null;
  editEnd: Date | null = null;
  savingEdit = false;

  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly mealPlanService: MealPlanService,
    private readonly recipeService: RecipeService,
    private readonly notification: NotificationService,
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.loadPlan(id);

    this.search$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$),
    ).subscribe(term => {
      if (!term || term.length < 2) {
        this.searchResults = [];
        this.searching = false;
        return;
      }
      this.searching = true;
      this.recipeService.getRecipes({ search: term }).pipe(takeUntil(this.destroy$)).subscribe({
        next: res => { this.searchResults = res.recipes.slice(0, 8); this.searching = false; },
        error: () => { this.searching = false; },
      });
    });
  }

  loadPlan(id: string): void {
    this.loading = true;
    this.mealPlanService.getById(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: plan => {
        this.plan = plan;
        this.buildDays();
        this.loading = false;
      },
      error: () => { this.error = 'Failed to load meal plan.'; this.loading = false; },
    });
  }

  buildDays(): void {
    this.days = this.dayNames.map((name, i) => {
      const meals: { [type: string]: MealPlanItem[] } = {};
      for (const type of this.mealTypes) {
        meals[type] = (this.plan?.items || []).filter(
          item => item.dayOfWeek === i && item.mealType === type
        );
      }
      return { dayOfWeek: i, dayName: name, meals };
    });
  }

  onSearchInput(term: string): void {
    this.search$.next(term);
  }

  selectRecipe(recipe: Recipe): void {
    this.selectedRecipe = recipe;
    this.recipeSearch = recipe.title;
    this.searchResults = [];
  }

  clearSelection(): void {
    this.selectedRecipe = null;
    this.recipeSearch = '';
    this.searchResults = [];
  }

  openAddForm(dayOfWeek: number, mealType: string): void {
    this.showAddForm = true;
    this.addDay = dayOfWeek;
    this.addMealType = mealType;
    this.addServings = 1;
    this.clearSelection();
  }

  cancelAdd(): void {
    this.showAddForm = false;
    this.clearSelection();
  }

  addItem(): void {
    if (!this.selectedRecipe || !this.plan) return;
    this.addingItem = true;
    this.mealPlanService.addItem(
      this.plan.id, this.selectedRecipe.id, this.addDay, this.addMealType, this.addServings
    ).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.notification.success('Recipe added to meal plan!');
        this.showAddForm = false;
        this.clearSelection();
        this.addingItem = false;
        this.loadPlan(this.plan!.id);
      },
      error: () => { this.notification.error('Failed to add recipe.'); this.addingItem = false; },
    });
  }

  removeItem(item: MealPlanItem): void {
    if (!this.plan) return;
    if (!confirm(`Remove "${item.recipe?.title}" from this plan?`)) return;
    this.mealPlanService.removeItem(this.plan.id, item.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.notification.success('Recipe removed.');
        this.loadPlan(this.plan!.id);
      },
      error: () => this.notification.error('Failed to remove recipe.'),
    });
  }

  toggleShoppingList(): void {
    if (this.showShoppingList) {
      this.showShoppingList = false;
      return;
    }
    if (!this.plan) return;
    this.loadingShoppingList = true;
    this.mealPlanService.getShoppingList(this.plan.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: data => {
        this.shoppingData = data;
        this.showShoppingList = true;
        this.loadingShoppingList = false;
      },
      error: () => { this.notification.error('Failed to load shopping list.'); this.loadingShoppingList = false; },
    });
  }

  openEditForm(): void {
    if (!this.plan) return;
    this.editName = this.plan.name;
    this.editStart = this.plan.startDate ? new Date(this.plan.startDate) : null;
    this.editEnd = this.plan.endDate ? new Date(this.plan.endDate) : null;
    this.showEditForm = true;
  }

  saveEdit(): void {
    if (!this.plan || !this.editName) return;
    this.savingEdit = true;
    this.mealPlanService.update(this.plan.id, {
      name: this.editName,
      startDate: this.editStart ? this.editStart.toISOString().slice(0, 10) : '',
      endDate: this.editEnd ? this.editEnd.toISOString().slice(0, 10) : '',
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: updated => {
        this.plan!.name = updated.name;
        this.plan!.startDate = updated.startDate;
        this.plan!.endDate = updated.endDate;
        this.notification.success('Meal plan updated!');
        this.showEditForm = false;
        this.savingEdit = false;
      },
      error: () => { this.notification.error('Failed to update plan.'); this.savingEdit = false; },
    });
  }

  getMealTypeIcon(type: string): string {
    switch (type) {
      case 'breakfast': return 'free_breakfast';
      case 'lunch': return 'lunch_dining';
      case 'dinner': return 'dinner_dining';
      case 'snack': return 'cookie';
      default: return 'restaurant';
    }
  }

  getCategoryIcon(category: string): string {
    switch (category) {
      case 'Produce': return 'eco';
      case 'Dairy & Eggs': return 'egg';
      case 'Meat & Seafood': return 'set_meal';
      case 'Grains & Bread': return 'bakery_dining';
      case 'Pantry & Spices': return 'kitchen';
      default: return 'shopping_basket';
    }
  }

  get totalItems(): number {
    return this.plan?.items?.length || 0;
  }

  getDayCalories(day: DaySlot): number {
    return this.mealTypes.reduce((total, type) => {
      const meals = day.meals[type] || [];
      return total + meals.reduce((mealTotal, item) => {
        const calories = item.recipe?.calories || 0;
        return mealTotal + (calories * item.servings);
      }, 0);
    }, 0);
  }

  trackByIndex(index: number): number { return index; }
  trackByDayOfWeek(_: number, day: DaySlot): number { return day.dayOfWeek; }
  trackByItemId(_: number, item: MealPlanItem): string { return item.id; }
  trackByRecipeId(_: number, recipe: Recipe): string { return recipe.id; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
