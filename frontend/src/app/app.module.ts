import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

// Routing & Core
import { AppRoutingModule } from './app-routing.module';
import { CoreModule } from './core/core.module';
import { SharedModule } from './shared/shared.module';

// Root Component
import { AppComponent } from './app.component';

// Layout
import { HeaderComponent } from './layout/header/header.component';
import { FooterComponent } from './layout/footer/footer.component';

// Not Found (eager — used by wildcard route)
import { NotFoundComponent } from './not-found/not-found.component';

// Material modules used at root level
import { MatToolbarModule }      from '@angular/material/toolbar';
import { MatMenuModule }         from '@angular/material/menu';
import { MatProgressBarModule }  from '@angular/material/progress-bar';
import { MatDividerModule }      from '@angular/material/divider';

@NgModule({
  declarations: [
    AppComponent,
    HeaderComponent,
    FooterComponent,
    NotFoundComponent,
  ],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    AppRoutingModule,
    CoreModule,
    SharedModule,
    MatToolbarModule,
    MatMenuModule,
    MatProgressBarModule,
    MatDividerModule,
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
