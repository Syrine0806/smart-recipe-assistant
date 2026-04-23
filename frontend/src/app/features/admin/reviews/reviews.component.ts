import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AdminService, AdminReview } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-admin-reviews',
  templateUrl: './reviews.component.html',
  styleUrls: ['./reviews.component.scss'],
})
export class AdminReviewsComponent implements OnInit, OnDestroy {
  reviews: AdminReview[] = [];
  filtered: AdminReview[] = [];
  loading = true;
  error = '';
  searchTerm = '';
  deletingId: string | null = null;

  editingReview: AdminReview | null = null;
  editRating = 0;
  editComment = '';
  saving = false;

  readonly displayedColumns = ['id', 'username', 'recipeTitle', 'rating', 'comment', 'createdAt', 'actions'];
  readonly ratingOptions = [1, 2, 3, 4, 5];

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly adminService: AdminService,
    private readonly notification: NotificationService,
  ) {}

  ngOnInit(): void {
    this.loadReviews();
  }

  loadReviews(): void {
    this.loading = true;
    this.adminService.getReviews().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.reviews = res.reviews;
        this.applyFilter();
        this.loading = false;
      },
      error: () => { this.error = 'Failed to load reviews.'; this.loading = false; },
    });
  }

  applyFilter(): void {
    const q = this.searchTerm.toLowerCase().trim();
    this.filtered = q
      ? this.reviews.filter(r =>
          (r.username || '').toLowerCase().includes(q) ||
          (r.recipeTitle || '').toLowerCase().includes(q) ||
          (r.comment || '').toLowerCase().includes(q)
        )
      : [...this.reviews];
  }

  openEdit(review: AdminReview): void {
    this.editingReview = review;
    this.editRating = review.rating;
    this.editComment = review.comment;
  }

  cancelEdit(): void {
    this.editingReview = null;
  }

  saveEdit(): void {
    if (!this.editingReview) return;
    this.saving = true;

    this.adminService.updateReview(this.editingReview.id, {
      rating: this.editRating,
      comment: this.editComment,
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        const idx = this.reviews.findIndex(r => r.id === this.editingReview!.id);
        if (idx !== -1) this.reviews[idx] = res.review;
        this.applyFilter();
        this.editingReview = null;
        this.saving = false;
        this.notification.success('Review updated.');
      },
      error: () => {
        this.notification.error('Failed to update review.');
        this.saving = false;
      },
    });
  }

  deleteReview(review: AdminReview): void {
    if (!confirm(`Delete review #${review.id} by ${review.username}?`)) return;
    this.deletingId = review.id;

    this.adminService.deleteReview(review.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.reviews = this.reviews.filter(r => r.id !== review.id);
        this.applyFilter();
        this.deletingId = null;
        this.notification.success('Review deleted.');
      },
      error: () => {
        this.notification.error('Failed to delete review.');
        this.deletingId = null;
      },
    });
  }

  trackByIndex(index: number): number { return index; }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
