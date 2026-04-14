import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-loading-spinner',
  template: `
    <div class="spinner-wrap" [class.overlay]="overlay">
      <mat-spinner [diameter]="diameter" color="primary"></mat-spinner>
      <p *ngIf="message" class="spinner-msg">{{ message }}</p>
    </div>
  `,
  styles: [`
    .spinner-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 48px;
      gap: 16px;
    }
    .spinner-wrap.overlay {
      position: fixed;
      inset: 0;
      background: rgba(255,255,255,.75);
      z-index: 9999;
      backdrop-filter: blur(2px);
    }
    .spinner-msg {
      color: var(--text-secondary);
      font-size: 14px;
      margin: 0;
    }
  `]
})
export class LoadingSpinnerComponent {
  @Input() diameter = 48;
  @Input() overlay = false;
  @Input() message = '';
}
