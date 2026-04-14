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

