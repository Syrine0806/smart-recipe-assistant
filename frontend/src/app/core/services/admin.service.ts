import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User } from '../models/user.model';
import { Recipe } from '../models/recipe.model';

export interface AdminStats {
  totalUsers: number;
  totalRecipes: number;
  totalCategories: number;
  adminUsers: number;
  regularUsers: number;
  totalReviews: number;
  totalMealPlans: number;
  totalFavorites: number;
  byDifficulty: Record<string, number>;
  byCategory: Record<string, number>;
}

export interface AdminReview {
  id: string;
  userId: string;
  recipeId: string;
  rating: number;
  comment: string;
  username: string | null;
  recipeTitle: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReviewsResponse {
  reviews: AdminReview[];
  total: number;
}

export interface AdminMealPlan {
  id: string;
  userId: string;
  username: string | null;
  name: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
}

export interface AdminMealPlansResponse {
  mealPlans: AdminMealPlan[];
  total: number;
}

export interface AdminMealPlanDetail extends AdminMealPlan {
  items: AdminMealPlanItem[];
}

export interface AdminMealPlanItem {
  id: string;
  mealPlanId: string;
  recipeId: string;
  dayOfWeek: number;
  dayName: string;
  mealType: string;
  servings: number;
  createdAt: string;
  recipe?: {
    id: string;
    title: string;
    category: string;
    image: string;
    calories: number;
    difficulty: string;
  };
}

export interface AdminFavorite {
  id: string;
  userId: string;
  username: string | null;
  recipeId: string;
  recipeTitle: string | null;
  recipeCategory: string | null;
  recipeImage: string | null;
  favoritedAt: string;
}

export interface AdminFavoritesResponse {
  favorites: AdminFavorite[];
  total: number;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = `${environment.apiUrl}/admin`;

  constructor(private readonly http: HttpClient) {}

  // ── Stats ──
  getStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.api}/stats`);
  }

  // ── Users ──
  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.api}/users`);
  }

  deleteUser(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/users/${id}`);
  }

  updateUserRole(id: string, role: 'user' | 'admin'): Observable<User> {
    return this.http.put<User>(`${this.api}/users/${id}`, { role });
  }

  // ── Recipes ──
  getRecipes(): Observable<Recipe[]> {
    return this.http.get<Recipe[]>(`${this.api}/recipes`);
  }

  deleteRecipe(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/recipes/${id}`);
  }

  // ── Reviews ──
  getReviews(filters?: { recipeId?: string; userId?: string }): Observable<AdminReviewsResponse> {
    let params = new HttpParams();
    if (filters?.recipeId) params = params.set('recipeId', filters.recipeId);
    if (filters?.userId) params = params.set('userId', filters.userId);
    return this.http.get<AdminReviewsResponse>(`${this.api}/reviews`, { params });
  }

  updateReview(id: string, data: { rating?: number; comment?: string }): Observable<{ review: AdminReview; averageRating: number; reviewCount: number }> {
    return this.http.put<{ review: AdminReview; averageRating: number; reviewCount: number }>(`${this.api}/reviews/${id}`, data);
  }

  deleteReview(id: string): Observable<{ message: string; averageRating: number; reviewCount: number }> {
    return this.http.delete<{ message: string; averageRating: number; reviewCount: number }>(`${this.api}/reviews/${id}`);
  }

  // ── Meal Plans ──
  getMealPlans(filters?: { userId?: string }): Observable<AdminMealPlansResponse> {
    let params = new HttpParams();
    if (filters?.userId) params = params.set('userId', filters.userId);
    return this.http.get<AdminMealPlansResponse>(`${this.api}/meal-plans`, { params });
  }

  getMealPlanById(id: string): Observable<AdminMealPlanDetail> {
    return this.http.get<AdminMealPlanDetail>(`${this.api}/meal-plans/${id}`);
  }

  deleteMealPlan(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/meal-plans/${id}`);
  }

  // ── Favorites ──
  getFavorites(filters?: { userId?: string; recipeId?: string }): Observable<AdminFavoritesResponse> {
    let params = new HttpParams();
    if (filters?.userId) params = params.set('userId', filters.userId);
    if (filters?.recipeId) params = params.set('recipeId', filters.recipeId);
    return this.http.get<AdminFavoritesResponse>(`${this.api}/favorites`, { params });
  }

  deleteFavorite(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/favorites/${id}`);
  }
}
