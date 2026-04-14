import { Component, Input, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-error-message',
  template: `
    <div class="error-wrap fade-in-up">
      <mat-icon class="error-icon">error_outline</mat-icon>
      <h3 class="error-title">{{ title }}</h3>
      <p class="error-body">{{ message }}</p>
      <button *ngIf="showRetry" mat-raised-button color="primary" (click)="retry.emit()">
        <mat-icon>refresh</mat-icon> Try Again
      </button>
    </div>
  `,
  styles: [`
    .error-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 48px 24px;
      gap: 12px;
      text-align: center;
    }
    .error-icon {
      font-size: 56px;
      width: 56px;
      height: 56px;
      color: #ef5350;
    }
    .error-title {
      margin: 0;
      font-size: 1.2rem;
      font-weight: 700;
      color: var(--text-primary);
    }
    .error-body {
      margin: 0;
      color: var(--text-secondary);
      max-width: 380px;
    }
  `]
})
export class ErrorMessageComponent {
  @Input() title = 'Something went wrong';
  @Input() message = 'An unexpected error occurred. Please try again.';
  @Input() showRetry = true;
  @Output() retry = new EventEmitter<void>();
}
