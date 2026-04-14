import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { FavoritesService } from '../../core/services/favorites.service';
import { Recipe } from '../../core/models/recipe.model';

@Component({
  selector: 'app-favorites',
  templateUrl: './favorites.component.html',
  styleUrls: ['./favorites.component.scss']
})
export class FavoritesComponent implements OnInit, OnDestroy {
  favorites: Recipe[] = [];
  private destroy$ = new Subject<void>();

  constructor(
    private favoritesService: FavoritesService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.favoritesService.favorites$
      .pipe(takeUntil(this.destroy$))
      .subscribe(recipes => (this.favorites = recipes));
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

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
