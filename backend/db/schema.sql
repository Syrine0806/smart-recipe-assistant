DROP TABLE IF EXISTS meal_plan_items CASCADE;
DROP TABLE IF EXISTS meal_plans CASCADE;
DROP TABLE IF EXISTS favorites CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS recipes CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ═══════════════════════════════════════════════════════════════════════════════
-- Core tables
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE users (
  id         SERIAL PRIMARY KEY,
  username   VARCHAR(100) NOT NULL,
  email      VARCHAR(255) NOT NULL UNIQUE,
  password   VARCHAR(255) NOT NULL,
  role       VARCHAR(20)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE recipes (
  id             SERIAL PRIMARY KEY,
  title          VARCHAR(255) NOT NULL,
  description    TEXT         NOT NULL,
  ingredients    TEXT[]       NOT NULL DEFAULT '{}',
  instructions   TEXT[]       NOT NULL DEFAULT '{}',
  cook_time      INTEGER      NOT NULL DEFAULT 0,
  prep_time      INTEGER      NOT NULL DEFAULT 0,
  servings       INTEGER      NOT NULL DEFAULT 1,
  difficulty     VARCHAR(20)  NOT NULL DEFAULT 'easy' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  category       VARCHAR(100) NOT NULL,
  image          TEXT         NOT NULL DEFAULT '',
  calories       INTEGER      NOT NULL DEFAULT 0,
  rating         NUMERIC(2,1) NOT NULL DEFAULT 0.0,
  tags           TEXT[]       NOT NULL DEFAULT '{}',
  nutrition_info JSONB        NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_recipes_category   ON recipes (category);
CREATE INDEX idx_recipes_difficulty  ON recipes (difficulty);
CREATE INDEX idx_recipes_tags        ON recipes USING GIN (tags);
CREATE INDEX idx_recipes_rating      ON recipes (rating DESC);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Feature 1: Reviews & Ratings
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE reviews (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id  INTEGER      NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  rating     INTEGER      NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment    TEXT         NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, recipe_id)
);

CREATE INDEX idx_reviews_recipe  ON reviews (recipe_id);
CREATE INDEX idx_reviews_user    ON reviews (user_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Feature 2: Meal Planning & Shopping Lists
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE meal_plans (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       VARCHAR(255) NOT NULL,
  start_date DATE         NOT NULL,
  end_date   DATE         NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_meal_plans_user ON meal_plans (user_id);

CREATE TABLE meal_plan_items (
  id           SERIAL PRIMARY KEY,
  meal_plan_id INTEGER     NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  recipe_id    INTEGER     NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  day_of_week  INTEGER     NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  meal_type    VARCHAR(20) NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  servings     INTEGER     NOT NULL DEFAULT 1,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_meal_plan_items_plan ON meal_plan_items (meal_plan_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Feature 3: Favorites
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE favorites (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id  INTEGER     NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, recipe_id)
);

CREATE INDEX idx_favorites_user   ON favorites (user_id);
CREATE INDEX idx_favorites_recipe ON favorites (recipe_id);
