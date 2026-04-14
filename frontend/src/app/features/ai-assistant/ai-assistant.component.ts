import { Component, OnDestroy } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { AiService } from '../../core/services/ai.service';
import { Recipe, AISuggestionResponse } from '../../core/models/recipe.model';

@Component({
  selector: 'app-ai-assistant',
  templateUrl: './ai-assistant.component.html',
  styleUrls: ['./ai-assistant.component.scss']
})
export class AIAssistantComponent implements OnDestroy {
  activeTab: 'suggest' | 'chat' = 'suggest';

  // AI Suggestions state
  suggestions: Recipe[] = [];
  aiMessage = '';
  ingredientsProvided: string[] = [];
  isSuggestLoading = false;

  private destroy$ = new Subject<void>();

  constructor(private aiService: AiService) {}

  onIngredientsSubmitted(ingredients: string[]): void {
    this.isSuggestLoading = true;
    this.suggestions = [];
    this.aiMessage = '';
    this.ingredientsProvided = ingredients;

    this.aiService.suggestRecipes(ingredients)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: AISuggestionResponse) => {
          this.suggestions = response.suggestions;
          this.aiMessage = response.message;
          this.isSuggestLoading = false;
        },
        error: () => {
          this.aiMessage = 'Could not reach the AI service. Please ensure the backend is running.';
          this.isSuggestLoading = false;
        }
      });
  }

  onTryAgain(): void {
    this.suggestions = [];
    this.aiMessage = '';
    this.ingredientsProvided = [];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
