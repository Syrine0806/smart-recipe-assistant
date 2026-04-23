export interface Review {
  id: string;
  userId: string;
  recipeId: string;
  rating: number;
  comment: string;
  username: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewsResponse {
  reviews: Review[];
  averageRating: number;
  reviewCount: number;
}

export interface ReviewResponse {
  review: Review;
  averageRating: number;
  reviewCount: number;
}
