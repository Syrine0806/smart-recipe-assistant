import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil, switchMap, of } from 'rxjs';
import { RecipeService } from '../../../../core/services/recipe.service';
import { Recipe, RecipeFilter } from '../../../../core/models/recipe.model';

@Component({
  selector: 'app-recipe-list',
  templateUrl: './recipe-list.component.html',
  styleUrls: ['./recipe-list.component.scss']
})
export class RecipeListComponent implements OnInit, OnDestroy {
  recipes: Recipe[] = [];
  categories: string[] = [];
  totalResults = 0;
  isLoading = true;
  error = '';

  private currentFilter: RecipeFilter = {};
  private destroy$ = new Subject<void>();

  constructor(
    private recipeService: RecipeService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadCategories();

    // Pre-populate filter from query params (e.g. from Home category click)
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      if (params['category']) {
        this.currentFilter = { category: params['category'] };
      }
      this.loadRecipes();
    });
  }

  loadCategories(): void {
    this.recipeService.getCategories()
      .pipe(takeUntil(this.destroy$))
      .subscribe(cats => (this.categories = cats));
  }

  onFiltersChanged(filter: RecipeFilter): void {
    this.currentFilter = filter;
    this.loadRecipes();
  }

  loadRecipes(): void {
    this.isLoading = true;
    this.error = '';

    this.recipeService.getRecipes(this.currentFilter)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: response => {
          this.recipes = response.recipes;
          this.totalResults = response.total;
          this.isLoading = false;
        },
        error: () => {
          this.error = 'Failed to load recipes. Please check if the backend is running.';
          this.isLoading = false;
        }
      });
  }

  navigateToRecipe(id: string): void {
    this.router.navigate(['/recipes', id]);
  }

  trackByRecipe(_: number, recipe: Recipe): string {
    return recipe.id;
  }

  trackByIndex(index: number): number { return index; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
