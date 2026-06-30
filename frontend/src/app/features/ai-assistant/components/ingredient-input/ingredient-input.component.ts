import { Component, Output, EventEmitter } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { MatChipInputEvent } from '@angular/material/chips';

@Component({
  selector: 'app-ingredient-input',
  templateUrl: './ingredient-input.component.html',
  styleUrls: ['./ingredient-input.component.scss']
})
export class IngredientInputComponent {
  @Output() databaseRecommendationsRequested = new EventEmitter<string[]>();
  @Output() generatedRecipeRequested = new EventEmitter<string[]>();

  readonly separatorKeyCodes = [ENTER, COMMA] as const;
  ingredients: string[] = [];
  inputCtrl = new FormControl('');

  readonly suggestions = [
    'eggs', 'chicken', 'pasta', 'tomatoes', 'garlic',
    'olive oil', 'cheese', 'butter', 'onion', 'rice',
    'salmon', 'avocado', 'spinach', 'mushrooms', 'lemon'
  ];

  add(event: MatChipInputEvent): void {
    const value = (event.value || '').trim().toLowerCase();
    if (value && !this.ingredients.includes(value)) {
      this.ingredients.push(value);
    }
    event.chipInput!.clear();
    this.inputCtrl.setValue(null);
  }

  addSuggestion(ingredient: string): void {
    if (!this.ingredients.includes(ingredient)) {
      this.ingredients.push(ingredient);
    }
  }

  remove(ingredient: string): void {
    this.ingredients = this.ingredients.filter(i => i !== ingredient);
  }

  clear(): void {
    this.ingredients = [];
  }

  recommendFromDatabase(): void {
    if (this.ingredients.length > 0) {
      this.databaseRecommendationsRequested.emit([...this.ingredients]);
    }
  }

  createGeneratedRecipe(): void {
    if (this.ingredients.length > 0) {
      this.generatedRecipeRequested.emit([...this.ingredients]);
    }
  }

  trackByIndex(index: number): number { return index; }
}
