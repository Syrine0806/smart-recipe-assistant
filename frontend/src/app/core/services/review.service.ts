import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReviewsResponse, ReviewResponse } from '../models/review.model';

@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly api = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  getReviews(recipeId: string): Observable<ReviewsResponse> {
    return this.http.get<ReviewsResponse>(`${this.api}/recipes/${recipeId}/reviews`);
  }

  addReview(recipeId: string, rating: number, comment: string): Observable<ReviewResponse> {
    return this.http.post<ReviewResponse>(`${this.api}/recipes/${recipeId}/reviews`, { rating, comment });
  }

  updateReview(reviewId: string, rating: number, comment: string): Observable<ReviewResponse> {
    return this.http.put<ReviewResponse>(`${this.api}/reviews/${reviewId}`, { rating, comment });
  }

  deleteReview(reviewId: string): Observable<{ message: string; averageRating: number; reviewCount: number }> {
    return this.http.delete<{ message: string; averageRating: number; reviewCount: number }>(`${this.api}/reviews/${reviewId}`);
  }
}
