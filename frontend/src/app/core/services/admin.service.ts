import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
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
  byDifficulty: Record<string, number>;
  byCategory: Record<string, number>;
}

/**
 * AdminService — wraps all /api/admin/* calls.
 * The JWT (with role=admin) is automatically injected by AuthInterceptor.
 */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = `${environment.apiUrl}/admin`;

  constructor(private readonly http: HttpClient) {}

  getStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.api}/stats`);
  }

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.api}/users`);
  }

  deleteUser(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/users/${id}`);
  }

  getRecipes(): Observable<Recipe[]> {
    return this.http.get<Recipe[]>(`${this.api}/recipes`);
  }

  deleteRecipe(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/recipes/${id}`);
  }
}
