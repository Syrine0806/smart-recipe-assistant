# Backend Data Models — Class Diagram Reference

Complete inventory of every data model, attribute, relationship, and operation in the Smart Recipe Assistant backend.

---

## 1. Database Entities (6 tables)

### 1.1 User

**Source:** `db/schema.sql:12-20`, row mapper in `routes/auth.js:10-12` and `routes/admin.js:30-31`

| Attribute  | DB Column  | DB Type       | JS Type | Constraints / Notes                                       |
| ---------- | ---------- | ------------- | ------- | --------------------------------------------------------- |
| id         | id         | SERIAL PK     | string  | Auto-increment, cast to string in API                     |
| username   | username   | VARCHAR(100)  | string  | NOT NULL                                                  |
| email      | email      | VARCHAR(255)  | string  | NOT NULL, UNIQUE                                          |
| password   | password   | VARCHAR(255)  | string  | NOT NULL, bcrypt hash (never exposed in API)              |
| role       | role       | VARCHAR(20)   | string  | NOT NULL, DEFAULT 'user', CHECK IN ('user', 'admin')     |
| createdAt  | created_at | TIMESTAMPTZ   | string  | NOT NULL, DEFAULT NOW()                                   |
| updatedAt  | updated_at | TIMESTAMPTZ   | string  | NOT NULL, DEFAULT NOW()                                   |

**Operations (routes/auth.js + routes/admin.js):**

- `register(username, email, password): User + token`
- `login(email, password): User + token`
- `verify(token): User`
- `listAll(): User[]` (admin)
- `updateRole(id, role): User` (admin)
- `delete(id): void` (admin, cannot delete admin users)

**Relationships:**

- 1:N → Review (user_id FK, CASCADE delete)
- 1:N → MealPlan (user_id FK, CASCADE delete)
- 1:N → Favorite (user_id FK, CASCADE delete)

---

### 1.2 Recipe

**Source:** `db/schema.sql:22-40`, row mapper in `routes/recipes.js:8-26` (canonical `toRecipe()`)

| Attribute     | DB Column      | DB Type      | JS Type  | Constraints / Notes                                                          |
| ------------- | -------------- | ------------ | -------- | ---------------------------------------------------------------------------- |
| id            | id             | SERIAL PK    | string   | Cast to string                                                               |
| title         | title          | VARCHAR(255) | string   | NOT NULL                                                                     |
| description   | description    | TEXT         | string   | NOT NULL                                                                     |
| ingredients   | ingredients    | TEXT[]       | string[] | NOT NULL, DEFAULT '{}'                                                       |
| instructions  | instructions   | TEXT[]       | string[] | NOT NULL, DEFAULT '{}'                                                       |
| cookTime      | cook_time      | INTEGER      | number   | NOT NULL, DEFAULT 0 (minutes)                                                |
| prepTime      | prep_time      | INTEGER      | number   | NOT NULL, DEFAULT 0 (minutes)                                                |
| servings      | servings       | INTEGER      | number   | NOT NULL, DEFAULT 1                                                          |
| difficulty    | difficulty     | VARCHAR(20)  | string   | NOT NULL, DEFAULT 'easy', CHECK IN ('easy','medium','hard')                  |
| category      | category       | VARCHAR(100) | string   | NOT NULL                                                                     |
| image         | image          | TEXT         | string   | NOT NULL, DEFAULT '' (URL)                                                   |
| calories      | calories       | INTEGER      | number   | NOT NULL, DEFAULT 0                                                          |
| rating        | rating         | NUMERIC(2,1) | number   | NOT NULL, DEFAULT 0.0, auto-recalculated from reviews                        |
| tags          | tags           | TEXT[]       | string[] | NOT NULL, DEFAULT '{}'                                                       |
| nutritionInfo | nutrition_info | JSONB        | object   | NOT NULL, DEFAULT '{}', shape: `{ protein, carbs, fat, fiber }` (all numbers)|
| createdAt     | created_at     | TIMESTAMPTZ  | string   | NOT NULL, DEFAULT NOW()                                                      |
| updatedAt     | updated_at     | TIMESTAMPTZ  | string   | NOT NULL, DEFAULT NOW()                                                      |

**DB Indexes:** category, difficulty, tags (GIN), rating DESC

**Operations (routes/recipes.js):**

- `list(search?, category?, difficulty?, maxCookTime?, tags?): Recipe[]` (public)
- `getById(id): Recipe` (public)
- `getCategories(): string[]` (public)
- `getFeatured(): Recipe[]` (public, rating >= 4.7, limit 6)
- `create(data): Recipe` (admin only)
- `update(id, partialData): Recipe` (admin only, COALESCE partial update)
- `delete(id): void` (admin only)

**Relationships:**

- 1:N → Review (recipe_id FK, CASCADE delete)
- 1:N → MealPlanItem (recipe_id FK, CASCADE delete)
- 1:N → Favorite (recipe_id FK, CASCADE delete)

---

### 1.3 Review

**Source:** `db/schema.sql:51-60`, row mapper in `routes/reviews.js:25-36`

| Attribute | DB Column  | DB Type     | JS Type | Constraints / Notes                          |
| --------- | ---------- | ----------- | ------- | -------------------------------------------- |
| id        | id         | SERIAL PK   | string  | Cast to string                               |
| userId    | user_id    | INTEGER FK  | string  | NOT NULL, REFERENCES users(id) CASCADE       |
| recipeId  | recipe_id  | INTEGER FK  | string  | NOT NULL, REFERENCES recipes(id) CASCADE     |
| rating    | rating     | INTEGER     | number  | NOT NULL, CHECK 1-5                          |
| comment   | comment    | TEXT        | string  | NOT NULL, DEFAULT ''                         |
| username  | —          | —           | string  | Joined from users table (not stored)         |
| createdAt | created_at | TIMESTAMPTZ | string  | NOT NULL, DEFAULT NOW()                      |
| updatedAt | updated_at | TIMESTAMPTZ | string  | NOT NULL, DEFAULT NOW()                      |

**Unique constraint:** `(user_id, recipe_id)` — one review per user per recipe

**DB Indexes:** recipe_id, user_id

**Operations (routes/reviews.js):**

- `listByRecipe(recipeId): { reviews, averageRating, reviewCount }` (public)
- `createOrUpdate(userId, recipeId, rating, comment): Review` (auth, upsert on conflict)
- `update(id, partialData): Review` (auth, owner only)
- `delete(id): void` (auth, owner or admin)

**Side effects:**

- Every create/update/delete triggers `recalculateRating(recipeId)` which updates `recipes.rating` to `AVG(reviews.rating)` for that recipe.

**Relationships:**

- N:1 → User (user_id FK)
- N:1 → Recipe (recipe_id FK)

---

### 1.4 MealPlan

**Source:** `db/schema.sql:69-77`, row mapper in `routes/mealPlans.js:13-23`

| Attribute | DB Column  | DB Type      | JS Type | Constraints / Notes                        |
| --------- | ---------- | ------------ | ------- | ------------------------------------------ |
| id        | id         | SERIAL PK    | string  | Cast to string                             |
| userId    | user_id    | INTEGER FK   | string  | NOT NULL, REFERENCES users(id) CASCADE     |
| name      | name       | VARCHAR(255) | string  | NOT NULL                                   |
| startDate | start_date | DATE         | string  | NOT NULL                                   |
| endDate   | end_date   | DATE         | string  | NOT NULL, must be >= startDate             |
| itemCount | —          | —            | number  | Computed via subquery (not stored)         |
| createdAt | created_at | TIMESTAMPTZ  | string  | NOT NULL, DEFAULT NOW()                    |
| updatedAt | updated_at | TIMESTAMPTZ  | string  | NOT NULL, DEFAULT NOW()                    |

**DB Index:** user_id

**Operations (routes/mealPlans.js):**

- `listByUser(userId): MealPlan[]` (auth, with itemCount)
- `getById(id, userId): MealPlan + items[]` (auth, ownership check)
- `create(userId, name, startDate, endDate): MealPlan` (auth)
- `update(id, partialData): MealPlan` (auth, owner only, COALESCE)
- `delete(id): void` (auth, owner only, CASCADE deletes items)
- `getShoppingList(id): ShoppingList` (auth, owner only)

**Relationships:**

- N:1 → User (user_id FK)
- 1:N → MealPlanItem (meal_plan_id FK, CASCADE delete)

---

### 1.5 MealPlanItem

**Source:** `db/schema.sql:81-89`, row mapper in `routes/mealPlans.js:26-53`

| Attribute  | DB Column     | DB Type    | JS Type | Constraints / Notes                                        |
| ---------- | ------------- | ---------- | ------- | ---------------------------------------------------------- |
| id         | id            | SERIAL PK  | string  | Cast to string                                             |
| mealPlanId | meal_plan_id  | INTEGER FK | string  | NOT NULL, REFERENCES meal_plans(id) CASCADE                |
| recipeId   | recipe_id     | INTEGER FK | string  | NOT NULL, REFERENCES recipes(id) CASCADE                   |
| dayOfWeek  | day_of_week   | INTEGER    | number  | NOT NULL, CHECK 0-6 (0=Sun, 6=Sat)                        |
| dayName    | —             | —          | string  | Computed from dayOfWeek lookup, not stored                 |
| mealType   | meal_type     | VARCHAR(20)| string  | NOT NULL, CHECK IN ('breakfast','lunch','dinner','snack')  |
| servings   | servings      | INTEGER    | number  | NOT NULL, DEFAULT 1                                        |
| recipe     | —             | —          | Recipe  | Joined object (when fetched with plan detail), not stored  |
| createdAt  | created_at    | TIMESTAMPTZ| string  | NOT NULL, DEFAULT NOW()                                    |

**DB Index:** meal_plan_id

**Operations (routes/mealPlans.js):**

- `addToMealPlan(mealPlanId, recipeId, dayOfWeek, mealType, servings?): MealPlanItem` (auth)
- `removeFromMealPlan(mealPlanId, itemId): void` (auth, ownership via parent plan)

**Relationships:**

- N:1 → MealPlan (meal_plan_id FK)
- N:1 → Recipe (recipe_id FK)

---

### 1.6 Favorite

**Source:** `db/schema.sql:97-103`, operations in `routes/favorites.js`

| Attribute  | DB Column  | DB Type     | JS Type | Constraints / Notes                                     |
| ---------- | ---------- | ----------- | ------- | ------------------------------------------------------- |
| id         | id         | SERIAL PK   | number  | Auto-increment (not exposed in API)                     |
| userId     | user_id    | INTEGER FK  | string  | NOT NULL, REFERENCES users(id) CASCADE                  |
| recipeId   | recipe_id  | INTEGER FK  | string  | NOT NULL, REFERENCES recipes(id) CASCADE                |
| createdAt  | created_at | TIMESTAMPTZ | string  | NOT NULL, DEFAULT NOW() (exposed as `favoritedAt`)      |

**Unique constraint:** `(user_id, recipe_id)` — can't favorite the same recipe twice

**DB Indexes:** user_id, recipe_id

**Operations (routes/favorites.js):**

- `listByUser(userId): FavoritedRecipe[]` (auth, includes full recipe + favoritedAt)
- `add(userId, recipeId): void` (auth, 409 on duplicate)
- `remove(userId, recipeId): void` (auth, 404 if not found)
- `check(userId, recipeId): { isFavorited: boolean }` (auth)
- `getRecommendations(userId): RecommendedRecipe[]` (auth)

**Relationships:**

- N:1 → User (user_id FK)
- N:1 → Recipe (recipe_id FK)

---

## 2. Value Objects / DTOs (no table, API-only)

### 2.1 PreferenceProfile

**Source:** `routes/favorites.js:193-229` (`buildPreferenceProfile()`)

| Field         | Type                                | Description                          |
| ------------- | ----------------------------------- | ------------------------------------ |
| categories    | `{ name, count, weight }[]`         | Sorted descending by count           |
| tags          | `{ name, count, weight }[]`         | Sorted descending by count           |
| avgDifficulty | string                              | Most favorited difficulty level      |
| avgCalories   | number                              | Mean calories across favorites       |
| diffCounts    | `{ easy, medium, hard }` (numbers)  | Raw difficulty distribution          |
| totalRecipes  | number                              | Count of favorites analyzed          |

**Exposed in API as (trimmed):**

```json
{
  "topCategories": ["Italian", "Asian"],
  "topTags": ["quick", "healthy"],
  "avgDifficulty": "medium",
  "avgCalories": 420
}
```

---

### 2.2 ShoppingListItem (computed)

**Source:** `routes/mealPlans.js:249-302`

| Field    | Type    | Description                                                                                          |
| -------- | ------- | ---------------------------------------------------------------------------------------------------- |
| name     | string  | Original ingredient string                                                                           |
| quantity | number? | Parsed quantity (adjusted for servings), null if unparsable                                           |
| unit     | string? | Parsed unit (e.g. "cups"), null if unparsable                                                        |
| neededBy | string  | "1 recipe" or "N recipes"                                                                            |
| category | string  | Auto-categorized: Produce, Dairy & Eggs, Meat & Seafood, Grains & Bread, Pantry & Spices, or Other  |

---

### 2.3 JwtPayload

**Source:** `routes/auth.js:30`, `middleware/authenticate.js:10`

| Field  | Type   | Description                      |
| ------ | ------ | -------------------------------- |
| userId | string | User.id as string                |
| email  | string | User.email                       |
| role   | string | "user" or "admin"                |
| iat    | number | Issued-at (added by jwt.sign)    |
| exp    | number | Expiration (24h TTL)             |

---

## 3. Service / Infrastructure Classes

### 3.1 OpenAIClient (singleton)

**Source:** `config/openai.js`

- `getClient(): OpenAI | null` — lazy init, returns null if no API key
- `MODEL: string` — defaults to `"gpt-4o-mini"`

### 3.2 RecipeContextService (cached)

**Source:** `services/recipeContext.js`

- `getRecipeContext(): Promise<string>` — compact text of all recipes, 5-minute TTL cache

### 3.3 DatabasePool

**Source:** `config/db.js`

- `pool: pg.Pool` — max 20 connections, 2s connect timeout
- `query(text, params): Promise<QueryResult>`

---

## 4. Relationship Summary (ER Diagram)

```
User  ──1──N──>  Review         (user_id FK, CASCADE)
User  ──1──N──>  MealPlan       (user_id FK, CASCADE)
User  ──1──N──>  Favorite       (user_id FK, CASCADE)

Recipe ──1──N──>  Review         (recipe_id FK, CASCADE)
Recipe ──1──N──>  MealPlanItem   (recipe_id FK, CASCADE)
Recipe ──1──N──>  Favorite       (recipe_id FK, CASCADE)

MealPlan ──1──N──>  MealPlanItem (meal_plan_id FK, CASCADE)
```

**Junction / associative tables:**

- `Favorite` — User↔Recipe M:N (pure join, no payload beyond timestamp)
- `Review` — User↔Recipe M:N with payload (rating, comment)

---

## 5. Enum Values

| Enum               | Values                                                                                       | Used In                   |
| ------------------ | -------------------------------------------------------------------------------------------- | ------------------------- |
| UserRole           | `user`, `admin`                                                                              | User.role                 |
| Difficulty         | `easy`, `medium`, `hard`                                                                     | Recipe.difficulty         |
| MealType           | `breakfast`, `lunch`, `dinner`, `snack`                                                      | MealPlanItem.mealType     |
| DayOfWeek          | `0`–`6` (Sun–Sat)                                                                            | MealPlanItem.dayOfWeek    |
| IngredientCategory | `Produce`, `Dairy & Eggs`, `Meat & Seafood`, `Grains & Bread`, `Pantry & Spices`, `Other`   | ShoppingListItem.category |
| AISource           | `openai`, `fallback`                                                                         | AI endpoint responses     |
| ReviewRating       | `1`, `2`, `3`, `4`, `5`                                                                     | Review.rating             |

---

## 6. NutritionInfo JSONB Shape

Stored in `Recipe.nutritionInfo` as JSONB. All values are numbers (grams).

```json
{
  "protein": 24,
  "carbs": 4,
  "fat": 26,
  "fiber": 1
}
```
