import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { FavoritesService, RecommendedRecipe } from '../../core/services/favorites.service';
import { AuthService } from '../../core/services/auth.service';
import { Recipe } from '../../core/models/recipe.model';

@Component({
  selector: 'app-favorites',
  templateUrl: './favorites.component.html',
  styleUrls: ['./favorites.component.scss']
})
export class FavoritesComponent implements OnInit, OnDestroy {
  favorites: Recipe[] = [];
  recommendations: RecommendedRecipe[] = [];
  recommendationsMessage = '';
  loadingRecs = false;
  showRecs = false;

  private destroy$ = new Subject<void>();

  constructor(
    private favoritesService: FavoritesService,
    private authService: AuthService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.favoritesService.favorites$
      .pipe(takeUntil(this.destroy$))
      .subscribe(recipes => {
        this.favorites = recipes;
        if (this.authService.isAuthenticated() && !this.showRecs) {
          this.loadRecommendations();
        }
      });
  }

  loadRecommendations(): void {
    if (!this.authService.isAuthenticated()) return;
    this.loadingRecs = true;
    this.favoritesService.getRecommendations().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.recommendations = res.recommendations;
        this.recommendationsMessage = res.message;
        this.showRecs = true;
        this.loadingRecs = false;
      },
      error: () => { this.loadingRecs = false; },
    });
  }

  navigateToRecipe(id: string): void {
    this.router.navigate(['/recipes', id]);
  }

  removeFavorite(recipeId: string, event: Event): void {
    event.stopPropagation();
    this.favoritesService.removeFavorite(recipeId);
  }

  clearAll(): void {
    this.favoritesService.clearFavorites();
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
