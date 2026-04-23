import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { RecipeService } from '../../core/services/recipe.service';
import { AuthService } from '../../core/services/auth.service';
import { Recipe } from '../../core/models/recipe.model';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent implements OnInit, OnDestroy {
  featuredRecipes: Recipe[] = [];
  isLoading = true;
  error = '';
  isAuthenticated = false;

  readonly categories = [
    { label: 'Breakfast', icon: '🍳', value: 'breakfast' },
    { label: 'Lunch',     icon: '🥗', value: 'lunch'     },
    { label: 'Dinner',    icon: '🍽️', value: 'dinner'    },
    { label: 'Dessert',   icon: '🍰', value: 'dessert'   },
  ];

  readonly stats = [
    { value: '15+',  label: 'Recipes',    icon: 'menu_book' },
    { value: 'AI',   label: 'Powered',    icon: 'auto_awesome' },
    { value: '100%', label: 'Free',       icon: 'volunteer_activism' },
    { value: '5★',   label: 'Rated',      icon: 'star' },
  ];

  private destroy$ = new Subject<void>();

  constructor(
    private recipeService: RecipeService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.isAuthenticated = this.authService.isAuthenticated();
    this.loadFeaturedRecipes();
  }

  loadFeaturedRecipes(): void {
    this.isLoading = true;
    this.error = '';

    this.recipeService.getFeaturedRecipes()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: recipes => {
          this.featuredRecipes = recipes;
          this.isLoading = false;
        },
        error: () => {
          this.error = 'Could not load featured recipes. Is the backend running?';
          this.isLoading = false;
        }
      });
  }

  navigateToRecipe(id: string): void {
    this.router.navigate(['/recipes', id]);
  }

  browseCategory(category: string): void {
    this.router.navigate(['/recipes'], { queryParams: { category } });
  }

  trackByIndex(index: number): number { return index; }
  trackByRecipe(_: number, recipe: Recipe): string { return recipe.id; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
