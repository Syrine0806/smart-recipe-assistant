import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil, switchMap } from 'rxjs';
import { RecipeService } from '../../../../core/services/recipe.service';
import { FavoritesService } from '../../../../core/services/favorites.service';
import { ReviewService } from '../../../../core/services/review.service';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { Recipe } from '../../../../core/models/recipe.model';
import { Review } from '../../../../core/models/review.model';

@Component({
  selector: 'app-recipe-detail',
  templateUrl: './recipe-detail.component.html',
  styleUrls: ['./recipe-detail.component.scss']
})
export class RecipeDetailComponent implements OnInit, OnDestroy {
  recipe: Recipe | null = null;
  isLoading = true;
  error = '';
  isFavorite = false;
  checkedIngredients = new Set<string>();
  checkedSteps = new Set<number>();

  reviews: (Review & { _starsArray: number[]; _emptyStarsArray: number[] })[] = [];
  averageRating = 0;
  reviewCount = 0;
  reviewRating = 0;
  reviewComment = '';
  submittingReview = false;
  userReview: Review | null = null;

  starsArray: number[] = [];
  emptyStarsArray: number[] = [];
  readonly ratingOptions = [1, 2, 3, 4, 5];

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private recipeService: RecipeService,
    private favoritesService: FavoritesService,
    private reviewService: ReviewService,
    public authService: AuthService,
    private notification: NotificationService,
  ) {}

  ngOnInit(): void {
    this.route.params.pipe(
      switchMap(params => {
        this.isLoading = true;
        this.error = '';
        return this.recipeService.getRecipeById(params['id']);
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: recipe => {
        this.recipe = recipe;
        this.computeStars();
        this.isFavorite = this.favoritesService.isFavorite(recipe.id);
        this.isLoading = false;
        this.loadReviews();
      },
      error: () => {
        this.error = 'Recipe not found or the server is unavailable.';
        this.isLoading = false;
      }
    });
  }

  loadReviews(): void {
    if (!this.recipe) return;
    this.reviewService.getReviews(this.recipe.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.reviews = res.reviews.map(r => ({
          ...r,
          _starsArray: Array.from({ length: r.rating }),
          _emptyStarsArray: Array.from({ length: 5 - r.rating }),
        }));
        this.averageRating = res.averageRating;
        this.reviewCount = res.reviewCount;
        const userId = this.authService.currentUser?.id;
        this.userReview = userId ? this.reviews.find(r => r.userId === userId) || null : null;
        if (this.userReview) {
          this.reviewRating = this.userReview.rating;
          this.reviewComment = this.userReview.comment;
        }
      },
      error: () => {},
    });
  }

  submitReview(): void {
    if (!this.recipe || this.reviewRating < 1 || this.reviewRating > 5) {
      this.notification.error('Please select a rating (1-5).');
      return;
    }
    this.submittingReview = true;

    this.reviewService.addReview(this.recipe.id, this.reviewRating, this.reviewComment)
      .pipe(takeUntil(this.destroy$)).subscribe({
        next: res => {
          this.notification.success('Review submitted!');
          this.submittingReview = false;
          this.loadReviews();
          if (this.recipe) { this.recipe.rating = res.averageRating; this.computeStars(); }
        },
        error: () => {
          this.notification.error('Failed to submit review.');
          this.submittingReview = false;
        },
      });
  }

  deleteReview(reviewId: string): void {
    if (!confirm('Delete your review?')) return;
    this.reviewService.deleteReview(reviewId).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.notification.success('Review deleted.');
        this.userReview = null;
        this.reviewRating = 0;
        this.reviewComment = '';
        this.loadReviews();
        if (this.recipe) { this.recipe.rating = res.averageRating; this.computeStars(); }
      },
      error: () => this.notification.error('Failed to delete review.'),
    });
  }

  setRating(star: number): void {
    this.reviewRating = star;
  }

  toggleFavorite(): void {
    if (!this.recipe) return;
    this.favoritesService.toggleFavorite(this.recipe);
    this.isFavorite = this.favoritesService.isFavorite(this.recipe.id);
  }

  toggleIngredient(ingredient: string): void {
    this.checkedIngredients.has(ingredient)
      ? this.checkedIngredients.delete(ingredient)
      : this.checkedIngredients.add(ingredient);
  }

  toggleStep(index: number): void {
    this.checkedSteps.has(index)
      ? this.checkedSteps.delete(index)
      : this.checkedSteps.add(index);
  }

  private computeStars(): void {
    if (this.recipe) {
      const filled = Math.round(this.recipe.rating);
      this.starsArray = Array.from({ length: filled });
      this.emptyStarsArray = Array.from({ length: 5 - filled });
    }
  }

  trackByIndex(index: number): number { return index; }
  trackByReviewId(_: number, rev: Review): string { return rev.id; }

  goBack(): void {
    this.router.navigate(['/recipes']);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
