export interface NutritionInfo {
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  ingredients: string[];
  instructions: string[];
  cookTime: number;
  prepTime: number;
  servings: number;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  image: string;
  calories: number;
  rating: number;
  tags: string[];
  nutritionInfo?: NutritionInfo;
  isFavorite?: boolean;
  matchScore?: number;
  matchedIngredients?: string[];
  missingIngredients?: string[];
  aiReason?: string;
}

export interface GeneratedRecipe {
  title: string;
  description: string;
  ingredients: string[];
  instructions: string[];
  cookTime: number;
  prepTime: number;
  servings: number;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  calories: number;
  tags: string[];
  nutritionInfo?: NutritionInfo;
}

export interface RecipeFilter {
  search?: string;
  category?: string;
  difficulty?: string;
  maxCookTime?: number;
  tags?: string[];
}

export interface RecipesResponse {
  recipes: Recipe[];
  total: number;
}

export interface AISuggestionResponse {
  suggestions: Recipe[];
  message: string;
  ingredientsProvided: string[];
  source: 'openai' | 'fallback';
}

export interface GeneratedRecipeResponse {
  recipe: GeneratedRecipe;
  message: string;
  ingredientsProvided: string[];
  source: 'openai' | 'fallback';
}
