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

  constructor(private favoritesService: FavoritesService) {}

  ngOnInit(): void {
    this.isFavorite = this.favoritesService.isFavorite(this.recipe.id);
  }

  onToggleFavorite(event: Event): void {
    event.stopPropagation();
    this.favoritesService.toggleFavorite(this.recipe);
    this.isFavorite = this.favoritesService.isFavorite(this.recipe.id);
  }

  onView(): void {
    this.viewRecipe.emit(this.recipe.id);
  }

  get stars(): number[] {
    return Array.from({ length: Math.round(this.recipe.rating) }, (_, i) => i);
  }

  get emptyStars(): number[] {
    return Array.from({ length: 5 - Math.round(this.recipe.rating) }, (_, i) => i);
  }
}
