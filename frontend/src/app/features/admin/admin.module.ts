import { NgModule } from '@angular/core';
import { SharedModule }              from '../../shared/shared.module';
import { AdminRoutingModule }        from './admin-routing.module';
import { AdminLayoutComponent }      from './layout/admin-layout.component';
import { DashboardComponent }        from './dashboard/dashboard.component';
import { UsersComponent }            from './users/users.component';
import { AdminRecipesComponent }     from './recipes/recipes.component';
import { AdminReviewsComponent }     from './reviews/reviews.component';
import { AdminMealPlansComponent }   from './meal-plans/meal-plans.component';
import { AdminFavoritesComponent }   from './favorites/favorites.component';

@NgModule({
  declarations: [
    AdminLayoutComponent,
    DashboardComponent,
    UsersComponent,
    AdminRecipesComponent,
    AdminReviewsComponent,
    AdminMealPlansComponent,
    AdminFavoritesComponent,
  ],
  imports: [
    SharedModule,
    AdminRoutingModule,
  ],
})
export class AdminModule {}
