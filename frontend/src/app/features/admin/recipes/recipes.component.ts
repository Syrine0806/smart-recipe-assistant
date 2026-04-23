import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AdminService } from '../../../core/services/admin.service';
import { RecipeService } from '../../../core/services/recipe.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Recipe } from '../../../core/models/recipe.model';

@Component({
  selector: 'app-admin-recipes',
  templateUrl: './recipes.component.html',
  styleUrls: ['./recipes.component.scss'],
})
export class AdminRecipesComponent implements OnInit, OnDestroy {
  recipes: Recipe[] = [];
  filtered: Recipe[] = [];
  loading = true;
  error = '';
  searchTerm = '';
  deletingId: string | null = null;

  showForm = false;
  editingRecipe: Recipe | null = null;
  saving = false;

  form: Partial<Recipe> = this.emptyForm();

  readonly displayedColumns = ['id', 'image', 'title', 'category', 'difficulty', 'rating', 'actions'];
  readonly categories  = ['breakfast', 'lunch', 'dinner', 'dessert'];
  readonly difficulties = ['easy', 'medium', 'hard'];

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly adminService: AdminService,
    private readonly recipeService: RecipeService,
    private readonly notification: NotificationService,
  ) {}

  ngOnInit(): void {
    this.loadRecipes();
  }

  loadRecipes(): void {
    this.loading = true;
    this.adminService.getRecipes().pipe(takeUntil(this.destroy$)).subscribe({
      next: recipes => {
        this.recipes = recipes;
        this.applyFilter();
        this.loading = false;
      },
      error: () => { this.error = 'Failed to load recipes.'; this.loading = false; },
    });
  }

  applyFilter(): void {
    const q = this.searchTerm.toLowerCase().trim();
    this.filtered = q
      ? this.recipes.filter(r => r.title.toLowerCase().includes(q) || r.category.includes(q))
      : [...this.recipes];
  }

  openCreateForm(): void {
    this.editingRecipe = null;
    this.form = this.emptyForm();
    this.showForm = true;
  }

  openEditForm(recipe: Recipe): void {
    this.editingRecipe = recipe;
    this.form = { ...recipe };
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingRecipe = null;
  }

  saveRecipe(): void {
    if (!this.form.title || !this.form.description || !this.form.category) {
      this.notification.error('Title, description and category are required.');
      return;
    }
    this.saving = true;

    const payload: Partial<Recipe> = {
      ...this.form,
      ingredients: this.parseArray(this.form.ingredients as any),
      instructions: this.parseArray(this.form.instructions as any),
      tags: this.parseArray(this.form.tags as any),
    };

    const op = this.editingRecipe
      ? this.recipeService.updateRecipe(this.editingRecipe.id, payload)
      : this.recipeService.createRecipe(payload);

    op.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.notification.success(this.editingRecipe ? 'Recipe updated!' : 'Recipe created!');
        this.closeForm();
        this.loadRecipes();
        this.saving = false;
      },
      error: () => {
        this.notification.error('Failed to save recipe.');
        this.saving = false;
      },
    });
  }

  deleteRecipe(recipe: Recipe): void {
    if (!confirm(`Delete "${recipe.title}"?`)) return;
    this.deletingId = recipe.id;
    this.adminService.deleteRecipe(recipe.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.recipes = this.recipes.filter(r => r.id !== recipe.id);
        this.applyFilter();
        this.deletingId = null;
        this.notification.success('Recipe deleted.');
      },
      error: () => {
        this.notification.error('Failed to delete recipe.');
        this.deletingId = null;
      },
    });
  }

  private emptyForm(): Partial<Recipe> {
    return {
      title: '', description: '', category: 'dinner', difficulty: 'medium',
      cookTime: 0, prepTime: 0, servings: 1, calories: 0, rating: 0,
      image: '', ingredients: [], instructions: [], tags: [],
      nutritionInfo: { protein: 0, carbs: 0, fat: 0, fiber: 0 },
    };
  }

  private parseArray(val: any): string[] {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') return val.split('\n').map((s: string) => s.trim()).filter(Boolean);
    return [];
  }

  trackByIndex(index: number): number { return index; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
