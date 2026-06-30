export interface MealPlan {
  id: string;
  userId: string;
  name: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  updatedAt: string;
  itemCount?: number;
}

export interface MealPlanItem {
  id: string;
  mealPlanId: string;
  recipeId: string;
  dayOfWeek: number;
  dayName: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  servings: number;
  createdAt: string;
  recipe?: {
    id: string;
    title: string;
    description: string;
    ingredients: string[];
    cookTime: number;
    prepTime: number;
    servings: number;
    difficulty: string;
    category: string;
    image: string;
    calories: number;
    rating: number;
    tags: string[];
  };
}

export interface MealPlanDetail extends MealPlan {
  items: MealPlanItem[];
}

export interface AiMealPlanResponse extends MealPlanDetail {
  message: string;
  targetDailyCalories?: number | null;
  calorieTolerance?: number | null;
  dailyCalories?: { dayOfWeek: number; dayName: string; calories: number }[];
  source: 'openai';
}

export interface MealPlansResponse {
  mealPlans: MealPlan[];
  total: number;
}

export interface ShoppingListCategory {
  category: string;
  items: {
    name: string;
    quantity: number | null;
    unit: string | null;
    neededBy: string;
  }[];
}

export interface ShoppingListResponse {
  mealPlan: MealPlan;
  shoppingList: ShoppingListCategory[];
  totalRecipes: number;
  totalItems: number;
}
