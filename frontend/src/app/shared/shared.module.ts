import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';

// Angular Material
import { MatCardModule }             from '@angular/material/card';
import { MatButtonModule }           from '@angular/material/button';
import { MatIconModule }             from '@angular/material/icon';
import { MatInputModule }            from '@angular/material/input';
import { MatFormFieldModule }        from '@angular/material/form-field';
import { MatChipsModule }            from '@angular/material/chips';
import { MatProgressSpinnerModule }  from '@angular/material/progress-spinner';
import { MatSelectModule }           from '@angular/material/select';
import { MatTooltipModule }          from '@angular/material/tooltip';
import { MatBadgeModule }            from '@angular/material/badge';
import { MatDividerModule }          from '@angular/material/divider';
import { MatSliderModule }           from '@angular/material/slider';
import { MatAutocompleteModule }     from '@angular/material/autocomplete';
import { MatTableModule }            from '@angular/material/table';
import { MatDialogModule }           from '@angular/material/dialog';
import { MatMenuModule }             from '@angular/material/menu';
import { MatToolbarModule }          from '@angular/material/toolbar';
import { MatProgressBarModule }      from '@angular/material/progress-bar';
import { MatSnackBarModule }         from '@angular/material/snack-bar';
import { MatTabsModule }             from '@angular/material/tabs';
import { MatSortModule }             from '@angular/material/sort';
import { MatPaginatorModule }        from '@angular/material/paginator';
import { MatDatepickerModule }       from '@angular/material/datepicker';
import { MatNativeDateModule }       from '@angular/material/core';

// Components
import { RecipeCardComponent }     from './components/recipe-card/recipe-card.component';
import { LoadingSpinnerComponent } from './components/loading-spinner/loading-spinner.component';
import { ErrorMessageComponent }   from './components/error-message/error-message.component';

// Pipes
import { TruncatePipe }        from './pipes/truncate.pipe';
import { DifficultyLabelPipe } from './pipes/difficulty-label.pipe';
import { ChatFormatPipe }      from './pipes/chat-format.pipe';

// Directives
import { HighlightDirective } from './directives/highlight.directive';
import { LazyImageDirective } from './directives/lazy-image.directive';

const MATERIAL_MODULES = [
  MatCardModule, MatButtonModule, MatIconModule, MatInputModule,
  MatFormFieldModule, MatChipsModule, MatProgressSpinnerModule,
  MatSelectModule, MatTooltipModule, MatBadgeModule, MatDividerModule,
  MatSliderModule, MatAutocompleteModule,
  MatTableModule, MatDialogModule, MatMenuModule, MatToolbarModule,
  MatProgressBarModule, MatSnackBarModule, MatTabsModule,
  MatSortModule, MatPaginatorModule,
  MatDatepickerModule, MatNativeDateModule,
];

const COMPONENTS  = [RecipeCardComponent, LoadingSpinnerComponent, ErrorMessageComponent];
const PIPES       = [TruncatePipe, DifficultyLabelPipe, ChatFormatPipe];
const DIRECTIVES  = [HighlightDirective, LazyImageDirective];

/**
 * SharedModule — exported to every Feature module that needs it.
 * Never provide singleton services here; that's CoreModule's job.
 */
@NgModule({
  declarations: [...COMPONENTS, ...PIPES, ...DIRECTIVES],
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    FormsModule,
    ...MATERIAL_MODULES,
  ],
  exports: [
    // Re-export Angular essentials so feature modules get them for free
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    FormsModule,
    // Re-export Material
    ...MATERIAL_MODULES,
    // Re-export own declarations
    ...COMPONENTS,
    ...PIPES,
    ...DIRECTIVES,
  ],
})
export class SharedModule {}
