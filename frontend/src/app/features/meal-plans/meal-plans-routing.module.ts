import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MealPlansComponent } from './meal-plans.component';
import { PlanDetailComponent } from './components/plan-detail/plan-detail.component';

const routes: Routes = [
  { path: '',    component: MealPlansComponent },
  { path: ':id', component: PlanDetailComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MealPlansRoutingModule {}
