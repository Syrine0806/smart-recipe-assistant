import { Component, OnDestroy } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { AiService } from '../../core/services/ai.service';
import { Recipe, AISuggestionResponse, GeneratedRecipe, GeneratedRecipeResponse } from '../../core/models/recipe.model';

@Component({
  selector: 'app-ai-assistant',
  templateUrl: './ai-assistant.component.html',
  styleUrls: ['./ai-assistant.component.scss']
})
export class AIAssistantComponent implements OnDestroy {
  activeTab: 'suggest' | 'chat' = 'suggest';

  suggestions: Recipe[] = [];
  aiMessage = '';
  ingredientsProvided: string[] = [];
  isSuggestLoading = false;
  isGenerateLoading = false;
  suggestSource: 'openai' | 'fallback' | null = null;
  generatedRecipe: GeneratedRecipe | null = null;

  private destroy$ = new Subject<void>();

  constructor(private aiService: AiService) {}

  onDatabaseRecommendationsRequested(ingredients: string[]): void {
    this.isSuggestLoading = true;
    this.isGenerateLoading = false;
    this.suggestions = [];
    this.generatedRecipe = null;
    this.aiMessage = '';
    this.suggestSource = null;
    this.ingredientsProvided = ingredients;

    this.aiService.suggestRecipes(ingredients)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: AISuggestionResponse) => {
          this.suggestions = response.suggestions;
          this.aiMessage = response.message;
          this.suggestSource = response.source;
          this.isSuggestLoading = false;
        },
        error: () => {
          this.aiMessage = 'Could not reach the AI service. Please ensure the backend is running.';
          this.suggestSource = null;
          this.isSuggestLoading = false;
        }
      });
  }

  onGeneratedRecipeRequested(ingredients: string[]): void {
    this.isGenerateLoading = true;
    this.isSuggestLoading = false;
    this.suggestions = [];
    this.generatedRecipe = null;
    this.aiMessage = '';
    this.suggestSource = null;
    this.ingredientsProvided = ingredients;

    this.aiService.generateRecipe(ingredients)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: GeneratedRecipeResponse) => {
          this.generatedRecipe = response.recipe;
          this.aiMessage = response.message;
          this.suggestSource = response.source;
          this.isGenerateLoading = false;
        },
        error: () => {
          this.aiMessage = 'Could not reach the AI recipe generator. Please ensure the backend is running.';
          this.suggestSource = null;
          this.isGenerateLoading = false;
        }
      });
  }

  onTryAgain(): void {
    this.suggestions = [];
    this.generatedRecipe = null;
    this.aiMessage = '';
    this.ingredientsProvided = [];
    this.suggestSource = null;
    this.isSuggestLoading = false;
    this.isGenerateLoading = false;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
