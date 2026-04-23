import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Recipe, RecipeFilter, RecipesResponse } from '../models/recipe.model';

@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly apiUrl = `${environment.apiUrl}/recipes`;

  constructor(private http: HttpClient) {}

  getRecipes(filters?: RecipeFilter): Observable<RecipesResponse> {
    let params = new HttpParams();

    if (filters?.search)      params = params.set('search', filters.search);
    if (filters?.category)    params = params.set('category', filters.category);
    if (filters?.difficulty)  params = params.set('difficulty', filters.difficulty);
    if (filters?.maxCookTime) params = params.set('maxCookTime', filters.maxCookTime.toString());
    if (filters?.tags?.length) params = params.set('tags', filters.tags.join(','));

    return this.http.get<RecipesResponse>(this.apiUrl, { params }).pipe(
      catchError(err => throwError(() => err))
    );
  }

  getRecipeById(id: string): Observable<Recipe> {
    return this.http.get<Recipe>(`${this.apiUrl}/${id}`).pipe(
      catchError(err => throwError(() => err))
    );
  }

  getCategories(): Observable<string[]> {
    return this.http.get<string[]>(`${this.apiUrl}/meta/categories`).pipe(
      catchError(err => throwError(() => err))
    );
  }

  getFeaturedRecipes(): Observable<Recipe[]> {
    return this.http.get<Recipe[]>(`${this.apiUrl}/meta/featured`).pipe(
      catchError(err => throwError(() => err))
    );
  }

  createRecipe(recipe: Partial<Recipe>): Observable<Recipe> {
    return this.http.post<Recipe>(this.apiUrl, recipe).pipe(
      catchError(err => throwError(() => err))
    );
  }

  updateRecipe(id: string, recipe: Partial<Recipe>): Observable<Recipe> {
    return this.http.put<Recipe>(`${this.apiUrl}/${id}`, recipe).pipe(
      catchError(err => throwError(() => err))
    );
  }

  deleteRecipe(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${id}`).pipe(
      catchError(err => throwError(() => err))
    );
  }
}
