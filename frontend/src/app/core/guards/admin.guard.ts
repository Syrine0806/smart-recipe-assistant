import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * AdminGuard — protects /admin routes.
 * Redirects unauthenticated users to /auth/login and
 * non-admin users back to /home.
 */
@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  canActivate(): boolean | UrlTree {
    if (!this.auth.isAuthenticated()) {
      return this.router.createUrlTree(['/auth/login']);
    }
    if (!this.auth.isAdmin()) {
      return this.router.createUrlTree(['/home']);
    }
    return true;
  }
}
