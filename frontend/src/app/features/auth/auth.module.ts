import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { AuthRoutingModule } from './auth-routing.module';
import { LoginComponent } from './login/login.component';
import { MatTabsModule } from '@angular/material/tabs';

@NgModule({
  declarations: [LoginComponent],
  imports: [SharedModule, AuthRoutingModule, MatTabsModule],
})
export class AuthModule {}
