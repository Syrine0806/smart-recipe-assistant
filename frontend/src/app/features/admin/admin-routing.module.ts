import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminLayoutComponent }    from './layout/admin-layout.component';
import { DashboardComponent }      from './dashboard/dashboard.component';
import { UsersComponent }          from './users/users.component';
import { AdminRecipesComponent }   from './recipes/recipes.component';
import { AdminReviewsComponent }   from './reviews/reviews.component';
import { AdminMealPlansComponent } from './meal-plans/meal-plans.component';
import { AdminFavoritesComponent } from './favorites/favorites.component';

const routes: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '',           redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard',  component: DashboardComponent },
      { path: 'users',      component: UsersComponent },
      { path: 'recipes',    component: AdminRecipesComponent },
      { path: 'reviews',    component: AdminReviewsComponent },
      { path: 'meal-plans', component: AdminMealPlansComponent },
      { path: 'favorites',  component: AdminFavoritesComponent },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminRoutingModule {}
