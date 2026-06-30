import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AISuggestionResponse, GeneratedRecipeResponse } from '../models/recipe.model';
import { ChatResponse, ChatHistoryEntry } from '../models/chat-message.model';

@Injectable({ providedIn: 'root' })
export class AiService {
  private readonly apiUrl = `${environment.apiUrl}/ai`;

  constructor(private http: HttpClient) {}

  suggestRecipes(ingredients: string[]): Observable<AISuggestionResponse> {
    return this.http.post<AISuggestionResponse>(`${this.apiUrl}/suggest`, { ingredients }).pipe(
      catchError(err => throwError(() => err))
    );
  }

  generateRecipe(ingredients: string[]): Observable<GeneratedRecipeResponse> {
    return this.http.post<GeneratedRecipeResponse>(`${this.apiUrl}/generate-recipe`, { ingredients }).pipe(
      catchError(err => throwError(() => err))
    );
  }

  chat(message: string, history?: ChatHistoryEntry[]): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(`${this.apiUrl}/chat`, { message, history }).pipe(
      catchError(err => throwError(() => err))
    );
  }
}
