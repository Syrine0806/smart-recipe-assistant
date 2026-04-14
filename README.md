# Smart Recipe Assistant — Angular Project

An AI-powered recipe web application built with Angular 17 (NgModules architecture), Angular Material, and a Node.js/Express backend.

---

## Project Structure

```
AngularProject/
├── backend/                    # Node.js / Express API
│   ├── data/recipes.json       # 15 curated recipes
│   ├── routes/
│   │   ├── auth.js             # JWT authentication
│   │   ├── recipes.js          # Recipe CRUD + filtering
│   │   └── ai.js               # AI suggestion + chatbot
│   ├── server.js
│   └── package.json
│
└── frontend/                   # Angular 17 application
    └── src/app/
        ├── core/               # Singleton services, guards, interceptors
        │   ├── guards/         # AuthGuard
        │   ├── interceptors/   # AuthInterceptor, LoadingInterceptor
        │   ├── models/         # TypeScript interfaces
        │   └── services/       # AuthService, RecipeService, AIService, FavoritesService...
        ├── shared/             # Reusable components, pipes, directives
        │   ├── components/     # RecipeCard, LoadingSpinner, ErrorMessage
        │   ├── pipes/          # TruncatePipe, DifficultyLabelPipe, ChatFormatPipe
        │   └── directives/     # HighlightDirective, LazyImageDirective
        ├── layout/             # Header, Footer
        ├── features/           # Lazy-loaded feature modules
        │   ├── home/
        │   ├── recipes/        # List, Detail, Filter
        │   ├── ai-assistant/   # Ingredient input, AI suggestions, Chatbot
        │   ├── favorites/
        │   └── auth/           # Login / Register with Reactive Forms
        └── not-found/          # 404 page
```

---

## How to Run

### 1. Backend

```bash
cd backend
npm install
npm run dev        # starts on http://localhost:3000
```

**Demo credentials:** `demo@example.com` / `demo123`

### 2. Frontend

```bash
cd frontend
npm install
npm start          # starts on http://localhost:4200
```

---

## Angular Best Practices Implemented

| Practice | Implementation |
|---|---|
| Modular architecture | CoreModule, SharedModule, 5 lazy-loaded Feature modules |
| Lazy loading | All feature routes use `loadChildren` |
| Smart vs Dumb components | Smart: RecipeList, AIAssistant; Dumb: RecipeCard, RecipeFilter, AiSuggestions |
| @Input / @Output | RecipeCard, RecipeFilter, AiSuggestions, IngredientInput |
| Reactive Forms | Login, Register — with validation & custom error messages |
| RxJS Observables | All HTTP calls, BehaviorSubject for auth & favorites state |
| HTTP Interceptors | AuthInterceptor (JWT), LoadingInterceptor (progress bar) |
| Route Guards | AuthGuard on /ai-assistant and /favorites |
| Route Parameters | /recipes/:id with switchMap |
| Custom Pipes | TruncatePipe, DifficultyLabelPipe, ChatFormatPipe |
| Custom Directives | HighlightDirective (hover), LazyImageDirective (IntersectionObserver) |
| Lifecycle Hooks | OnInit, OnDestroy (unsubscribe), AfterViewChecked (chat scroll) |
| ChangeDetectionStrategy.OnPush | RecipeCard, AiSuggestions (dumb components) |
| OnPush + trackBy | RecipeList, Favorites for performance |
| Responsive UI | CSS Grid + Flexbox, breakpoints throughout |
| Loading & error states | Global progress bar + per-view skeletons + error components |

---

## Suggested Improvements

1. **NgRx / Signals** — replace BehaviorSubject state management with NgRx Store or Angular Signals (Angular 16+)
2. **PWA** — add `@angular/pwa` for offline support and "Add to Home Screen"
3. **Real OpenAI integration** — replace the backend keyword matcher with `gpt-4o-mini` for richer responses
4. **Unit tests** — test services with `HttpClientTestingModule`, components with `TestBed`
5. **E2E tests** — Playwright or Cypress for full user-flow coverage
6. **Server-Side Rendering** — `ng add @angular/ssr` for SEO and initial load performance
7. **Image optimization** — add WebP format + CDN for recipe images
8. **i18n** — `@angular/localize` for multi-language support
