import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AiMealPlanResponse,
  MealPlan,
  MealPlanDetail,
  MealPlanItem,
  MealPlansResponse,
  ShoppingListResponse,
} from '../models/meal-plan.model';

@Injectable({ providedIn: 'root' })
export class MealPlanService {
  private readonly api = `${environment.apiUrl}/meal-plans`;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<MealPlansResponse> {
    return this.http.get<MealPlansResponse>(this.api);
  }

  getById(id: string): Observable<MealPlanDetail> {
    return this.http.get<MealPlanDetail>(`${this.api}/${id}`);
  }

  create(name: string, startDate: string, endDate: string): Observable<MealPlan> {
    return this.http.post<MealPlan>(this.api, { name, startDate, endDate });
  }

  generateAiPlan(data: {
    goal: string;
    startDate: string;
    name?: string;
    targetDailyCalories?: number;
  }): Observable<AiMealPlanResponse> {
    return this.http.post<AiMealPlanResponse>(`${this.api}/ai-generate`, data);
  }

  update(id: string, data: { name?: string; startDate?: string; endDate?: string }): Observable<MealPlan> {
    return this.http.put<MealPlan>(`${this.api}/${id}`, data);
  }

  delete(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/${id}`);
  }

  addItem(planId: string, recipeId: string, dayOfWeek: number, mealType: string, servings: number): Observable<MealPlanItem> {
    return this.http.post<MealPlanItem>(`${this.api}/${planId}/items`, { recipeId, dayOfWeek, mealType, servings });
  }

  removeItem(planId: string, itemId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/${planId}/items/${itemId}`);
  }

  getShoppingList(planId: string): Observable<ShoppingListResponse> {
    return this.http.get<ShoppingListResponse>(`${this.api}/${planId}/shopping-list`);
  }
}
