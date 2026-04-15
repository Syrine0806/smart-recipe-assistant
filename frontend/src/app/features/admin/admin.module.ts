import { NgModule } from '@angular/core';
import { SharedModule }        from '../../shared/shared.module';
import { AdminRoutingModule }  from './admin-routing.module';
import { DashboardComponent }  from './dashboard/dashboard.component';
import { UsersComponent }      from './users/users.component';

@NgModule({
  declarations: [
    DashboardComponent,
    UsersComponent,
  ],
  imports: [
    SharedModule,
    AdminRoutingModule,
  ],
})
export class AdminModule {}
