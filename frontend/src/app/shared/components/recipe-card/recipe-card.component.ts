import {
  Component, Input, Output, EventEmitter,
  OnInit, ChangeDetectionStrategy
} from '@angular/core';
import { Recipe } from '../../../core/models/recipe.model';
import { FavoritesService } from '../../../core/services/favorites.service';

@Component({
  selector: 'app-recipe-card',
  templateUrl: './recipe-card.component.html',
  styleUrls: ['./recipe-card.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RecipeCardComponent implements OnInit {
  /** The recipe to display — passed from a parent (smart) component */
  @Input() recipe!: Recipe;
  /** Emitted when user clicks "View Recipe" */
  @Output() viewRecipe = new EventEmitter<string>();

  isFavorite = false;
  starsArray: number[] = [];
  emptyStarsArray: number[] = [];

  constructor(private favoritesService: FavoritesService) {}

  ngOnInit(): void {
    this.isFavorite = this.favoritesService.isFavorite(this.recipe.id);
    const filled = Math.round(this.recipe.rating);
    this.starsArray = Array.from({ length: filled });
    this.emptyStarsArray = Array.from({ length: 5 - filled });
  }

  onToggleFavorite(event: Event): void {
    event.stopPropagation();
    this.favoritesService.toggleFavorite(this.recipe);
    this.isFavorite = this.favoritesService.isFavorite(this.recipe.id);
  }

  onView(): void {
    this.viewRecipe.emit(this.recipe.id);
  }

  trackByIndex(index: number): number { return index; }
}
