import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil, switchMap } from 'rxjs';
import { RecipeService } from '../../../../core/services/recipe.service';
import { FavoritesService } from '../../../../core/services/favorites.service';
import { Recipe } from '../../../../core/models/recipe.model';

@Component({
  selector: 'app-recipe-detail',
  templateUrl: './recipe-detail.component.html',
  styleUrls: ['./recipe-detail.component.scss']
})
export class RecipeDetailComponent implements OnInit, OnDestroy {
  recipe: Recipe | null = null;
  isLoading = true;
  error = '';
  isFavorite = false;
  checkedIngredients = new Set<string>();
  checkedSteps = new Set<number>();

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private recipeService: RecipeService,
    private favoritesService: FavoritesService
  ) {}

  ngOnInit(): void {
    this.route.params.pipe(
      switchMap(params => {
        this.isLoading = true;
        this.error = '';
        return this.recipeService.getRecipeById(params['id']);
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: recipe => {
        this.recipe = recipe;
        this.isFavorite = this.favoritesService.isFavorite(recipe.id);
        this.isLoading = false;
      },
      error: () => {
        this.error = 'Recipe not found or the server is unavailable.';
        this.isLoading = false;
      }
    });
  }

  toggleFavorite(): void {
    if (!this.recipe) return;
    this.favoritesService.toggleFavorite(this.recipe);
    this.isFavorite = this.favoritesService.isFavorite(this.recipe.id);
  }

  toggleIngredient(ingredient: string): void {
    this.checkedIngredients.has(ingredient)
      ? this.checkedIngredients.delete(ingredient)
      : this.checkedIngredients.add(ingredient);
  }

  toggleStep(index: number): void {
    this.checkedSteps.has(index)
      ? this.checkedSteps.delete(index)
      : this.checkedSteps.add(index);
  }

  get stars(): number[] {
    return this.recipe ? Array.from({ length: Math.round(this.recipe.rating) }) : [];
  }

  get emptyStars(): number[] {
    return this.recipe ? Array.from({ length: 5 - Math.round(this.recipe.rating) }) : [];
  }

  goBack(): void {
    this.router.navigate(['/recipes']);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
