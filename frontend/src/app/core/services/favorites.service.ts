import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Recipe } from '../models/recipe.model';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';

export interface RecommendedRecipe extends Recipe {
  reason: string;
}

export interface RecommendationsResponse {
  recommendations: RecommendedRecipe[];
  message: string;
  profile?: {
    topCategories: string[];
    topTags: string[];
    avgDifficulty: string;
    avgCalories: number;
  };
}

const FAVORITES_KEY = 'sra_favorites';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly api = `${environment.apiUrl}/favorites`;
  private favoritesSubject = new BehaviorSubject<Recipe[]>(this.loadFromStorage());
  readonly favorites$: Observable<Recipe[]> = this.favoritesSubject.asObservable();

  constructor(
    private http: HttpClient,
    private auth: AuthService,
    private notification: NotificationService,
  ) {
    this.auth.currentUser$.subscribe(user => {
      if (user) {
        this.loadFromServer();
      } else {
        this.favoritesSubject.next(this.loadFromStorage());
      }
    });
  }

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
    this.persistLocal(updated);

    if (this.auth.isAuthenticated()) {
      this.http.post(`${this.api}/${recipe.id}`, {}).subscribe({ error: () => {} });
    }

    this.notification.success(`"${recipe.title}" added to favorites!`);
  }

  removeFavorite(recipeId: string): void {
    const recipe = this.favorites.find(r => r.id === recipeId);
    const updated = this.favorites.filter(r => r.id !== recipeId);
    this.persistLocal(updated);

    if (this.auth.isAuthenticated()) {
      this.http.delete(`${this.api}/${recipeId}`).subscribe({ error: () => {} });
    }

    if (recipe) {
      this.notification.info(`"${recipe.title}" removed from favorites.`);
    }
  }

  clearFavorites(): void {
    const ids = this.favorites.map(r => r.id);
    this.persistLocal([]);

    if (this.auth.isAuthenticated()) {
      ids.forEach(id => this.http.delete(`${this.api}/${id}`).subscribe({ error: () => {} }));
    }
  }

  loadFromServer(): void {
    if (!this.auth.isAuthenticated()) return;
    this.http.get<{ favorites: Recipe[]; total: number }>(this.api).subscribe({
      next: res => {
        const recipes = res.favorites.map(r => ({ ...r, isFavorite: true }));
        this.persistLocal(recipes);
      },
      error: () => {},
    });
  }

  checkFavorite(recipeId: string): Observable<{ isFavorited: boolean }> {
    return this.http.get<{ isFavorited: boolean }>(`${this.api}/check/${recipeId}`);
  }

  getRecommendations(): Observable<RecommendationsResponse> {
    return this.http.get<RecommendationsResponse>(`${this.api}/recommendations`);
  }

  private persistLocal(recipes: Recipe[]): void {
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
