# Use Case Research — Smart Recipe Assistant

> Abstract summary for UML use case diagram generation.

---

## Actors

| Actor | Description |
|---|---|
| **Guest** | Unauthenticated visitor |
| **Authenticated User** | Logged-in user (role: `user`) |
| **Admin** | Administrator (role: `admin`) |
| **OpenAI Service** | External AI provider |

---

## Use Cases by Actor

### Guest
- Register new account
- Login to system
- Browse / search / filter recipes
- View recipe details
- View featured recipes
- View recipe reviews

### Authenticated User *(extends Guest)*
- Logout
- Chat with AI assistant
- Get AI recipe suggestions
- Add / remove favorites
- View favorites & personalized recommendations
- Create / view / update / delete meal plan
- Add / remove recipe from meal plan
- Generate shopping list
- Leave / edit / delete own review

### Admin *(extends Authenticated User)*
- Create / update / delete recipe
- View dashboard statistics
- Manage users (view, change role, delete)
- Manage all reviews (view, edit, delete)
- Manage all meal plans (view, delete)
- Manage all favorites (view, delete)

### OpenAI Service
- Process chat messages
- Re-rank recipe suggestions
- Generate response text

---

## Systems / Subsystems

| System | Route Prefix | Responsibility |
|---|---|---|
| **Authentication** | `/api/auth` | Register, login, JWT token verification |
| **Recipe** | `/api/recipes` | Browse, search, filter, CRUD (admin) |
| **Review & Rating** | `/api/recipes/:id/reviews`, `/api/reviews/:id` | Create/read/update/delete reviews, rating aggregation |
| **Favorites & Recommendations** | `/api/favorites` | Add/remove favorites, personalized suggestions |
| **Meal Planning** | `/api/meal-plans` | CRUD meal plans, shopping list generation |
| **AI Assistant** | `/api/ai` | GPT chatbot + ingredient-based recipe suggestions (w/ fallback) |
| **Admin Dashboard** | `/api/admin` | Stats, user/review/meal plan management |

---

## Architecture Notes

- **Auth**: JWT (24 h expiry), role-based guards (`AuthGuard`, `AdminGuard`)
- **Database**: Prisma ORM + PostgreSQL
- **Frontend**: Angular SPA, lazy-loaded feature modules
- **AI**: OpenAI optional — graceful regex/scoring fallback
- **Scoping**: Meal plans, favorites, and reviews are user-scoped
