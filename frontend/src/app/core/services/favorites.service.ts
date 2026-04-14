import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Recipe } from '../models/recipe.model';
import { NotificationService } from './notification.service';

const FAVORITES_KEY = 'sra_favorites';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private favoritesSubject = new BehaviorSubject<Recipe[]>(this.loadFromStorage());
  readonly favorites$: Observable<Recipe[]> = this.favoritesSubject.asObservable();

  constructor(private notification: NotificationService) {}

  get favorites(): Recipe[] {
    return this.favoritesSubject.value;
  }

  isFavorite(recipeId: string): boolean {
    return this.favorites.some(r => r.id === recipeId);
  }

  toggleFavorite(recipe: Recipe): void {
    if (this.isFavorite(recipe.id)) {
      this.removeFavorite(recipe.id);
    } else {
      this.addFavorite(recipe);
    }
  }

  addFavorite(recipe: Recipe): void {
    if (this.isFavorite(recipe.id)) return;
    const updated = [...this.favorites, { ...recipe, isFavorite: true }];
    this.persist(updated);
    this.notification.success(`"${recipe.title}" added to favorites!`);
  }

  removeFavorite(recipeId: string): void {
    const recipe = this.favorites.find(r => r.id === recipeId);
    const updated = this.favorites.filter(r => r.id !== recipeId);
    this.persist(updated);
    if (recipe) {
      this.notification.info(`"${recipe.title}" removed from favorites.`);
    }
  }

  clearFavorites(): void {
    this.persist([]);
  }

  private persist(recipes: Recipe[]): void {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(recipes));
    this.favoritesSubject.next(recipes);
  }

  private loadFromStorage(): Recipe[] {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}
