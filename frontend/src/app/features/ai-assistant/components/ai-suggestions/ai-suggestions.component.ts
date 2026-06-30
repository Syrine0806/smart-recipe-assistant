import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy
} from '@angular/core';
import { Router } from '@angular/router';
import { GeneratedRecipe, Recipe } from '../../../../core/models/recipe.model';

@Component({
  selector: 'app-ai-suggestions',
  templateUrl: './ai-suggestions.component.html',
  styleUrls: ['./ai-suggestions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AiSuggestionsComponent {
  @Input() suggestions: Recipe[] = [];
  @Input() generatedRecipe: GeneratedRecipe | null = null;
  @Input() message = '';
  @Input() isLoading = false;
  @Input() ingredientsProvided: string[] = [];
  @Input() source: 'openai' | 'fallback' | null = null;
  @Output() tryAgain = new EventEmitter<void>();

  constructor(private router: Router) {}

  viewRecipe(id: string): void {
    this.router.navigate(['/recipes', id]);
  }

  trackByIndex(index: number): number { return index; }
  trackByRecipe(_: number, recipe: Recipe): string { return recipe.id; }

  get matchClass(): string {
    if (this.source === 'openai') return 'match-excellent';
    if (!this.suggestions.length) return '';
    const top = this.suggestions[0].matchScore ?? 0;
    if (top >= 80) return 'match-excellent';
    if (top >= 50) return 'match-good';
    return 'match-partial';
  }
}
