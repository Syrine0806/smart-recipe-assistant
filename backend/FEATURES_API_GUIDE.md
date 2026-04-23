# Backend New Features - Frontend Integration Guide

> This document describes the 3 new backend features added to the Smart Recipe Assistant API.
> It contains everything a frontend developer needs to build the UI for these features:
> all endpoints, request/response shapes, authentication requirements, error cases, and UI recommendations.

**Base URL:** `http://localhost:3000`
**Auth Header format:** `Authorization: Bearer <jwt_token>`

---

## Authentication Context

All three features require the user to be **logged in** (JWT token in the `Authorization` header). The token is obtained from:

- `POST /api/auth/login` with `{ email, password }` — returns `{ user, token, expiresIn }`
- `POST /api/auth/register` with `{ username, email, password }` — returns `{ user, token, expiresIn }`

The JWT payload contains `{ userId, email, role }`. The token expires in 24 hours.

The **existing Recipe object** shape (used throughout these features) is:

```ts
interface Recipe {
  id:            string;
  title:         string;
  description:   string;
  ingredients:   string[];
  instructions:  string[];
  cookTime:      number;     // minutes
  prepTime:      number;     // minutes
  servings:      number;
  difficulty:    'easy' | 'medium' | 'hard';
  category:      string;
  image:         string;     // URL
  calories:      number;
  rating:        number;     // 0.0–5.0 (now dynamically updated by reviews)
  tags:          string[];
  nutritionInfo: object;
}
```

---

## Feature 1: User Reviews & Ratings

Allows authenticated users to rate recipes (1–5 stars) and leave text comments. Each user can submit **one review per recipe** (upsert behavior). When reviews are created, updated, or deleted, the recipe's `rating` field is **automatically recalculated** as the live average of all review ratings.

### Data Model

```ts
interface Review {
  id:        string;
  userId:    string;
  recipeId:  string;
  rating:    number;     // integer 1–5
  comment:   string;     // can be empty string
  username:  string;     // reviewer's display name (joined from users table)
  createdAt: string;     // ISO 8601 timestamp
  updatedAt: string;     // ISO 8601 timestamp
}
```

### Endpoints

#### GET `/api/recipes/:recipeId/reviews`
**Auth:** None (public)
**Purpose:** Fetch all reviews for a recipe, sorted newest first.

**Response (200):**
```json
{
  "reviews": [
    {
      "id": "1",
      "userId": "2",
      "recipeId": "5",
      "rating": 4,
      "comment": "Loved this recipe! Easy to make.",
      "username": "Chef Mario",
      "createdAt": "2026-04-23T10:00:00.000Z",
      "updatedAt": "2026-04-23T10:00:00.000Z"
    }
  ],
  "averageRating": 4.0,
  "reviewCount": 1
}
```

**Errors:**
- `404` — `{ error: "Recipe not found" }`

---

#### POST `/api/recipes/:recipeId/reviews`
**Auth:** Required (any logged-in user)
**Purpose:** Submit a new review, or update existing review if the user already reviewed this recipe (upsert).

**Request body:**
```json
{
  "rating": 4,
  "comment": "Great recipe, easy to follow!"
}
```

| Field     | Type    | Required | Constraints                    |
|-----------|---------|----------|--------------------------------|
| `rating`  | integer | Yes      | Must be between 1 and 5        |
| `comment` | string  | No       | Defaults to empty string `""`  |

**Response (201):**
```json
{
  "review": {
    "id": "1",
    "userId": "2",
    "recipeId": "5",
    "rating": 4,
    "comment": "Great recipe, easy to follow!",
    "username": "Chef Mario",
    "createdAt": "2026-04-23T10:00:00.000Z",
    "updatedAt": "2026-04-23T10:00:00.000Z"
  },
  "averageRating": 4.0,
  "reviewCount": 1
}
```

**Errors:**
- `400` — `{ error: "Rating must be an integer between 1 and 5" }`
- `401` — `{ error: "No token provided" }` or `{ error: "Invalid or expired token" }`
- `404` — `{ error: "Recipe not found" }`

---

#### PUT `/api/reviews/:id`
**Auth:** Required (must be the review author)
**Purpose:** Edit an existing review. Supports partial update (send only the fields to change).

**Request body (all fields optional):**
```json
{
  "rating": 5,
  "comment": "Updated: even better the second time!"
}
```

**Response (200):** Same shape as POST response (review + averageRating + reviewCount).

**Errors:**
- `400` — `{ error: "Rating must be an integer between 1 and 5" }`
- `401` — No token
- `403` — `{ error: "You can only edit your own reviews" }`
- `404` — `{ error: "Review not found" }`

---

#### DELETE `/api/reviews/:id`
**Auth:** Required (review author OR admin)
**Purpose:** Delete a review. Admins can delete any review.

**Response (200):**
```json
{
  "message": "Review deleted successfully",
  "averageRating": 3.5,
  "reviewCount": 2
}
```

**Errors:**
- `401` — No token
- `403` — `{ error: "You can only delete your own reviews" }`
- `404` — `{ error: "Review not found" }`

### Frontend UI Recommendations

- **Recipe detail page:** Show a reviews section below the recipe with average rating, review count, and the list of reviews. Each review shows a star rating, comment text, username, and date.
- **Review form:** A star-rating picker (1–5) and a text area for the comment. If the user already reviewed the recipe, pre-fill the form with their existing review and show "Update Review" instead of "Submit Review".
- **Delete button:** Show on the user's own review. Admins see a delete button on all reviews.
- **Star display:** The recipe's `rating` field is now a live average. Display it alongside `(X reviews)` count.

---

## Feature 2: Meal Planning & Auto-Generated Shopping Lists

Allows authenticated users to create weekly meal plans, assign recipes to specific days and meal slots (breakfast/lunch/dinner/snack), and auto-generate a consolidated, categorized shopping list from all the recipes in the plan.

**All meal plan endpoints require authentication.** A user can only see and manage their own meal plans.

### Data Models

```ts
interface MealPlan {
  id:        string;
  userId:    string;
  name:      string;     // e.g., "Week of April 21"
  startDate: string;     // ISO date "2026-04-21"
  endDate:   string;     // ISO date "2026-04-27"
  createdAt: string;
  updatedAt: string;
  itemCount?: number;    // only in list view (GET /api/meal-plans)
  items?:    MealPlanItem[];  // only in detail view (GET /api/meal-plans/:id)
}

interface MealPlanItem {
  id:         string;
  mealPlanId: string;
  recipeId:   string;
  dayOfWeek:  number;    // 0=Sunday, 1=Monday, ..., 6=Saturday
  dayName:    string;    // "Sunday", "Monday", etc.
  mealType:   'breakfast' | 'lunch' | 'dinner' | 'snack';
  servings:   number;    // how many servings for this slot
  createdAt:  string;
  recipe?:    Recipe;    // full recipe details (included in detail view)
}

interface ShoppingListCategory {
  category: string;      // "Produce", "Dairy & Eggs", "Meat & Seafood", "Grains & Bread", "Pantry & Spices", "Other"
  items: ShoppingListItem[];
}

interface ShoppingListItem {
  name:     string;      // original ingredient string, e.g. "2 cups flour"
  quantity: number | null;
  unit:     string | null;
  neededBy: string;      // "1 recipe" or "3 recipes"
}
```

### Endpoints

#### GET `/api/meal-plans`
**Auth:** Required
**Purpose:** Get all meal plans for the logged-in user (sorted by start date, newest first).

**Response (200):**
```json
{
  "mealPlans": [
    {
      "id": "1",
      "userId": "2",
      "name": "Week of April 21",
      "startDate": "2026-04-21",
      "endDate": "2026-04-27",
      "createdAt": "2026-04-23T10:00:00.000Z",
      "updatedAt": "2026-04-23T10:00:00.000Z",
      "itemCount": 5
    }
  ],
  "total": 1
}
```

---

#### GET `/api/meal-plans/:id`
**Auth:** Required (owner only)
**Purpose:** Get a single meal plan with all its items and full recipe details.

**Response (200):**
```json
{
  "id": "1",
  "userId": "2",
  "name": "Week of April 21",
  "startDate": "2026-04-21",
  "endDate": "2026-04-27",
  "createdAt": "2026-04-23T10:00:00.000Z",
  "updatedAt": "2026-04-23T10:00:00.000Z",
  "items": [
    {
      "id": "1",
      "mealPlanId": "1",
      "recipeId": "3",
      "dayOfWeek": 1,
      "dayName": "Monday",
      "mealType": "breakfast",
      "servings": 2,
      "createdAt": "2026-04-23T10:05:00.000Z",
      "recipe": {
        "id": "3",
        "title": "Fluffy Banana Pancakes",
        "description": "...",
        "ingredients": ["2 ripe bananas", "2 eggs", "1 cup flour", "..."],
        "cookTime": 20,
        "prepTime": 10,
        "servings": 4,
        "difficulty": "easy",
        "category": "Breakfast",
        "image": "https://...",
        "calories": 320,
        "rating": 4.5,
        "tags": ["breakfast", "sweet"]
      }
    }
  ]
}
```

**Items are sorted by:** `dayOfWeek` ascending, then `mealType`.

**Errors:**
- `401` — No token
- `404` — `{ error: "Meal plan not found" }` (also if it belongs to another user)

---

#### POST `/api/meal-plans`
**Auth:** Required
**Purpose:** Create a new meal plan.

**Request body:**
```json
{
  "name": "Week of April 21",
  "startDate": "2026-04-21",
  "endDate": "2026-04-27"
}
```

| Field       | Type   | Required | Constraints                      |
|-------------|--------|----------|----------------------------------|
| `name`      | string | Yes      | Non-empty                        |
| `startDate` | string | Yes      | ISO date format (YYYY-MM-DD)     |
| `endDate`   | string | Yes      | Must be >= startDate             |

**Response (201):** MealPlan object (without items).

**Errors:**
- `400` — `{ error: "name, startDate, and endDate are required" }`
- `400` — `{ error: "endDate must be after startDate" }`
- `401` — No token

---

#### PUT `/api/meal-plans/:id`
**Auth:** Required (owner only)
**Purpose:** Update a meal plan's name or date range. Supports partial update.

**Request body (all fields optional):**
```json
{
  "name": "Updated Plan Name",
  "startDate": "2026-04-22",
  "endDate": "2026-04-28"
}
```

**Response (200):** Updated MealPlan object.

**Errors:**
- `401` — No token
- `404` — Meal plan not found

---

#### DELETE `/api/meal-plans/:id`
**Auth:** Required (owner only)
**Purpose:** Delete a meal plan and all its items (cascade).

**Response (200):**
```json
{ "message": "Meal plan deleted successfully" }
```

**Errors:**
- `401` — No token
- `404` — Meal plan not found

---

#### POST `/api/meal-plans/:id/items`
**Auth:** Required (owner only)
**Purpose:** Add a recipe to a specific day/meal slot in the plan.

**Request body:**
```json
{
  "recipeId": 5,
  "dayOfWeek": 1,
  "mealType": "dinner",
  "servings": 2
}
```

| Field       | Type    | Required | Constraints                                         |
|-------------|---------|----------|-----------------------------------------------------|
| `recipeId`  | number  | Yes      | Must reference an existing recipe                    |
| `dayOfWeek` | integer | Yes      | 0 (Sunday) through 6 (Saturday)                      |
| `mealType`  | string  | Yes      | One of: `"breakfast"`, `"lunch"`, `"dinner"`, `"snack"` |
| `servings`  | number  | No       | Defaults to 1                                        |

**Response (201):** MealPlanItem object (without recipe details).

**Errors:**
- `400` — Missing required fields or invalid dayOfWeek/mealType
- `401` — No token
- `404` — Meal plan not found or recipe not found

---

#### DELETE `/api/meal-plans/:id/items/:itemId`
**Auth:** Required (owner only)
**Purpose:** Remove a recipe from a meal plan.

**Response (200):**
```json
{ "message": "Item removed from meal plan" }
```

**Errors:**
- `401` — No token
- `404` — Meal plan or item not found

---

#### GET `/api/meal-plans/:id/shopping-list`
**Auth:** Required (owner only)
**Purpose:** Auto-generate a consolidated shopping list from all recipes in the plan.

The backend:
1. Collects all ingredients from all recipes in the meal plan
2. Adjusts quantities based on servings (plan servings / recipe default servings)
3. Deduplicates identical ingredients and sums their quantities
4. Categorizes each ingredient into: `Produce`, `Dairy & Eggs`, `Meat & Seafood`, `Grains & Bread`, `Pantry & Spices`, or `Other`
5. Groups items by category

**Response (200) — with items:**
```json
{
  "mealPlan": {
    "id": "1",
    "userId": "2",
    "name": "Week of April 21",
    "startDate": "2026-04-21",
    "endDate": "2026-04-27",
    "createdAt": "...",
    "updatedAt": "..."
  },
  "shoppingList": [
    {
      "category": "Dairy & Eggs",
      "items": [
        { "name": "2 large eggs", "quantity": 4, "unit": "large", "neededBy": "2 recipes" },
        { "name": "1 cup milk", "quantity": 1, "unit": "cup", "neededBy": "1 recipe" }
      ]
    },
    {
      "category": "Produce",
      "items": [
        { "name": "2 ripe bananas", "quantity": 2, "unit": "ripe", "neededBy": "1 recipe" }
      ]
    }
  ],
  "totalRecipes": 3,
  "totalItems": 15
}
```

**Response (200) — empty plan:**
```json
{
  "mealPlan": { "..." : "..." },
  "shoppingList": [],
  "totalRecipes": 0,
  "message": "No recipes in this meal plan yet. Add some recipes to generate a shopping list!"
}
```

### Frontend UI Recommendations

- **Meal plans list page:** Show all plans as cards with name, date range, item count, and edit/delete actions.
- **Meal plan detail page:** A weekly calendar/grid layout with days as columns (or rows) and meal types (breakfast, lunch, dinner, snack) as rows (or sub-sections). Each cell shows the assigned recipe (image, title, calories). Include a "+" button in each cell to add a recipe. Include a remove button on each item.
- **Add recipe to plan:** A modal/dialog that lets the user pick a recipe (from the existing recipe list or search), select the day and meal type, and set servings.
- **Shopping list page/view:** Accessible from the meal plan detail page via a "Generate Shopping List" button. Display items grouped by category with checkboxes so users can check off items as they shop. Show `neededBy` to give context.
- **Day-of-week mapping:** 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday. The backend also returns `dayName` as a string.

---

## Feature 3: User Favorites & Personalized Recommendations

Allows users to favorite/bookmark recipes and receive personalized recommendations based on their preference profile (derived from their favorites).

### Data Models

```ts
// Favorite is a Recipe with an extra field
interface FavoritedRecipe extends Recipe {
  favoritedAt: string;   // ISO 8601 timestamp
}

// Recommendation is a Recipe with a reason
interface RecommendedRecipe extends Recipe {
  reason: string;        // human-readable explanation, e.g. "Because you like Italian recipes"
}

interface PreferenceProfile {
  topCategories: string[];  // e.g. ["Italian", "Asian", "Breakfast"]
  topTags:       string[];  // e.g. ["quick", "healthy", "vegetarian"]
  avgDifficulty: string;    // "easy", "medium", or "hard"
  avgCalories:   number;    // e.g. 420
}
```

### Endpoints

#### GET `/api/favorites`
**Auth:** Required
**Purpose:** Get all favorited recipes for the logged-in user, sorted newest first.

**Response (200):**
```json
{
  "favorites": [
    {
      "id": "5",
      "title": "Lemon Herb Baked Salmon",
      "description": "...",
      "ingredients": ["..."],
      "instructions": ["..."],
      "cookTime": 25,
      "prepTime": 10,
      "servings": 2,
      "difficulty": "medium",
      "category": "Seafood",
      "image": "https://...",
      "calories": 420,
      "rating": 4.8,
      "tags": ["healthy", "high-protein"],
      "nutritionInfo": {},
      "favoritedAt": "2026-04-23T10:00:00.000Z"
    }
  ],
  "total": 1
}
```

---

#### POST `/api/favorites/:recipeId`
**Auth:** Required
**Purpose:** Add a recipe to the user's favorites.

**Request:** No body needed. The `recipeId` is in the URL.

**Response (201):**
```json
{
  "message": "Recipe added to favorites",
  "recipeId": "5"
}
```

**Errors:**
- `401` — No token
- `404` — `{ error: "Recipe not found" }`
- `409` — `{ error: "Recipe already in favorites" }`

---

#### DELETE `/api/favorites/:recipeId`
**Auth:** Required
**Purpose:** Remove a recipe from the user's favorites.

**Response (200):**
```json
{
  "message": "Recipe removed from favorites",
  "recipeId": "5"
}
```

**Errors:**
- `401` — No token
- `404` — `{ error: "Recipe not in favorites" }`

---

#### GET `/api/favorites/check/:recipeId`
**Auth:** Required
**Purpose:** Check if a specific recipe is in the user's favorites. Use this to render the favorite toggle state on recipe cards/detail pages.

**Response (200):**
```json
{
  "isFavorited": true,
  "recipeId": "5"
}
```

---

#### GET `/api/favorites/recommendations`
**Auth:** Required
**Purpose:** Get personalized recipe recommendations based on the user's favorites.

The recommendation engine:
1. Analyzes all favorited recipes to build a preference profile (top categories, top tags, preferred difficulty, average calorie range)
2. Scores every non-favorited recipe against the profile using weighted scoring:
   - **Category match:** up to 40 points (weighted by how often user favorites that category)
   - **Tag overlap:** up to 30 points (weighted by tag frequency in favorites)
   - **Difficulty match:** 15 points if it matches the user's most-favorited difficulty
   - **Calorie proximity:** up to 15 points (within 30% of the user's average calorie preference)
   - **Rating bonus:** up to 10 points (higher-rated recipes score higher)
3. Returns top 6 results with a human-readable `reason` string

**Response (200) — with favorites:**
```json
{
  "recommendations": [
    {
      "id": "12",
      "title": "Mushroom Risotto",
      "description": "...",
      "ingredients": ["..."],
      "instructions": ["..."],
      "cookTime": 35,
      "prepTime": 10,
      "servings": 4,
      "difficulty": "medium",
      "category": "Italian",
      "image": "https://...",
      "calories": 480,
      "rating": 4.7,
      "tags": ["italian", "comfort-food"],
      "nutritionInfo": {},
      "reason": "Because you like Italian recipes"
    }
  ],
  "message": "Based on your 3 favorites, here are recipes you'll love!",
  "profile": {
    "topCategories": ["Italian", "Asian"],
    "topTags": ["quick", "healthy", "high-protein"],
    "avgDifficulty": "medium",
    "avgCalories": 420
  }
}
```

**Response (200) — no favorites yet (fallback to top-rated):**
```json
{
  "recommendations": [
    {
      "id": "8",
      "title": "Chicken Stir-Fry",
      "...": "...",
      "reason": "Top rated recipe"
    }
  ],
  "message": "You have no favorites yet! Here are our top-rated recipes to get you started."
}
```

### Frontend UI Recommendations

- **Favorite toggle button:** Place a heart/bookmark icon on every recipe card and on the recipe detail page. Use `GET /api/favorites/check/:recipeId` to determine initial state, or batch-check by comparing the recipe list against `GET /api/favorites`. Toggle calls `POST` (to add) or `DELETE` (to remove).
- **Favorites page:** A dedicated page listing all favorited recipes as cards, sorted by most recently favorited.
- **Recommendations section:** Display on the home page or a dedicated "For You" page. Show the 6 recommended recipe cards, each with the `reason` string displayed as a subtitle/badge (e.g., "Because you like Italian recipes"). Show the user's preference profile summary if desired.
- **Empty state:** When the user has no favorites, the recommendations endpoint returns top-rated recipes with a helpful message. Display this with a prompt like "Start favoriting recipes to get personalized recommendations!"

---

## Updated Admin Dashboard

The `GET /api/admin/stats` endpoint now returns 3 additional fields:

```json
{
  "totalUsers": 4,
  "totalRecipes": 25,
  "totalCategories": 8,
  "adminUsers": 1,
  "regularUsers": 3,
  "totalReviews": 0,
  "totalMealPlans": 0,
  "totalFavorites": 0,
  "byDifficulty": { "easy": 10, "medium": 10, "hard": 5 },
  "byCategory": { "Italian": 4, "Asian": 3, "..." : "..." }
}
```

New fields: `totalReviews`, `totalMealPlans`, `totalFavorites`. These should be displayed as additional stat cards on the admin dashboard.

---

## Complete Endpoint Summary (New Only)

| # | Method   | Route                                  | Auth     | Feature          |
|---|----------|----------------------------------------|----------|------------------|
| 1 | `GET`    | `/api/recipes/:recipeId/reviews`       | None     | Reviews          |
| 2 | `POST`   | `/api/recipes/:recipeId/reviews`       | User     | Reviews          |
| 3 | `PUT`    | `/api/reviews/:id`                     | User*    | Reviews          |
| 4 | `DELETE` | `/api/reviews/:id`                     | User*/Admin | Reviews       |
| 5 | `GET`    | `/api/meal-plans`                      | User     | Meal Planning    |
| 6 | `GET`    | `/api/meal-plans/:id`                  | User     | Meal Planning    |
| 7 | `POST`   | `/api/meal-plans`                      | User     | Meal Planning    |
| 8 | `PUT`    | `/api/meal-plans/:id`                  | User     | Meal Planning    |
| 9 | `DELETE` | `/api/meal-plans/:id`                  | User     | Meal Planning    |
|10 | `POST`   | `/api/meal-plans/:id/items`            | User     | Meal Planning    |
|11 | `DELETE` | `/api/meal-plans/:id/items/:itemId`    | User     | Meal Planning    |
|12 | `GET`    | `/api/meal-plans/:id/shopping-list`    | User     | Meal Planning    |
|13 | `GET`    | `/api/favorites`                       | User     | Favorites        |
|14 | `POST`   | `/api/favorites/:recipeId`             | User     | Favorites        |
|15 | `DELETE` | `/api/favorites/:recipeId`             | User     | Favorites        |
|16 | `GET`    | `/api/favorites/check/:recipeId`       | User     | Favorites        |
|17 | `GET`    | `/api/favorites/recommendations`       | User     | Recommendations  |

*User = must be the resource owner (own review, own meal plan)

**Total new endpoints: 17** (bringing the total API to 34 endpoints)

---

## Error Response Format

All errors follow the same shape:

```json
{
  "error": "Human-readable error message"
}
```

Common HTTP status codes:
- `400` — Validation error (missing/invalid fields)
- `401` — Not authenticated (no token or expired token)
- `403` — Not authorized (e.g., editing someone else's review)
- `404` — Resource not found
- `409` — Conflict (e.g., recipe already favorited)
- `500` — Internal server error

---

## AI Features (OpenAI GPT Integration)

Both AI endpoints have been upgraded to use OpenAI's `gpt-4o-mini` model. When the OpenAI API is unavailable (no key, rate limit, network error), they silently fall back to the original local/rule-based implementations. Every response includes a `source` field (`"openai"` or `"fallback"`) so the frontend can optionally indicate the response quality.

### POST `/api/ai/chat` -- GPT-Powered Chatbot

**Auth:** None (public)
**Purpose:** Multi-turn conversational chatbot that is aware of all recipes in the database.

**Request body:**
```json
{
  "message": "What can I make for a quick dinner?",
  "history": [
    { "role": "user", "content": "Hi!" },
    { "role": "assistant", "content": "Hello! I'm your Smart Recipe Assistant..." }
  ]
}
```

| Field     | Type   | Required | Description |
|-----------|--------|----------|-------------|
| `message` | string | Yes      | The user's current message |
| `history` | array  | No       | Previous conversation messages. Each entry: `{ role: "user" \| "assistant", content: string }`. Defaults to `[]`. |

**Response (200):**
```json
{
  "response": "For a quick dinner, I'd recommend **Chicken Stir-Fry** (35min, 380cal, medium)...",
  "timestamp": "2026-04-23T10:00:00.000Z",
  "source": "openai"
}
```

| Field       | Type   | Description |
|-------------|--------|-------------|
| `response`  | string | The chatbot's reply (markdown formatted) |
| `timestamp` | string | ISO 8601 timestamp |
| `source`    | string | `"openai"` if GPT answered, `"fallback"` if the regex chatbot answered |

**Frontend responsibilities:**
1. Maintain a `history` array in component state.
2. Before sending, push `{ role: "user", content: message }` to history.
3. After receiving, push `{ role: "assistant", content: response }` to history.
4. Send the full history with each request.
5. Provide a "New Chat" button that clears the history.
6. Show a typing/loading indicator while waiting (GPT takes 1-3 seconds).
7. History is trimmed server-side to the last 18 messages to prevent token overflow.

---

### POST `/api/ai/suggest` -- GPT-Enhanced Recipe Suggestions

**Auth:** None (public)
**Purpose:** Suggest recipes based on user-provided ingredients. Uses local scoring as a pre-filter, then GPT re-ranks and adds personalized explanations.

**Request body (unchanged):**
```json
{
  "ingredients": ["chicken", "garlic", "soy sauce"]
}
```

**Response (200):**
```json
{
  "suggestions": [
    {
      "id": "3",
      "title": "Chicken Stir-Fry",
      "description": "...",
      "ingredients": ["chicken breast", "broccoli", "..."],
      "instructions": ["..."],
      "cookTime": 20,
      "prepTime": 15,
      "servings": 3,
      "difficulty": "medium",
      "category": "dinner",
      "image": "https://...",
      "calories": 380,
      "rating": 4.6,
      "tags": ["asian", "healthy"],
      "nutritionInfo": {},
      "matchScore": 30,
      "matchedIngredients": ["chicken breast", "garlic", "soy sauce"],
      "missingIngredients": ["broccoli", "bell pepper", "carrots", "ginger", "sesame oil", "cornstarch", "vegetable oil"],
      "aiReason": "A perfect match! You have the three core flavoring ingredients. The missing vegetables and oils are common pantry staples."
    }
  ],
  "message": "Great news! I found recipes that work well with chicken, garlic, and soy sauce!",
  "ingredientsProvided": ["chicken", "garlic", "soy sauce"],
  "source": "openai"
}
```

**New/changed fields vs. original:**

| Field | Type | New? | Description |
|-------|------|------|-------------|
| `aiReason` | string | Yes | GPT-generated explanation per suggestion (only present when source is `"openai"`) |
| `message` | string | Changed | GPT-generated overall message (more natural than the original templates) |
| `source` | string | Yes | `"openai"` or `"fallback"` |

All existing fields (`matchScore`, `matchedIngredients`, `missingIngredients`) are preserved for backward compatibility.

**Frontend recommendations:**
- Display `aiReason` (when present) as a subtitle under each suggestion card.
- No request body changes needed -- fully backward compatible with existing frontend code.
- Optionally show a small badge/icon when `source` is `"openai"` vs `"fallback"`.
