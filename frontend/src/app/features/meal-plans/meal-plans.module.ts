import { NgModule } from '@angular/core';
import { SharedModule }            from '../../shared/shared.module';
import { MealPlansRoutingModule }  from './meal-plans-routing.module';
import { MealPlansComponent }      from './meal-plans.component';
import { PlanDetailComponent }     from './components/plan-detail/plan-detail.component';

@NgModule({
  declarations: [
    MealPlansComponent,
    PlanDetailComponent,
  ],
  imports: [
    SharedModule,
    MealPlansRoutingModule,
  ],
})
export class MealPlansModule {}
