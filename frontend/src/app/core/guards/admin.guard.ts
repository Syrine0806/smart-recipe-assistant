import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { Observable, map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  canActivate(): Observable<boolean | UrlTree> {
    return this.auth.ready$.pipe(
      take(1),
      map(() => {
        if (!this.auth.isAuthenticated()) {
          return this.router.createUrlTree(['/auth/login']);
        }
        if (!this.auth.isAdmin()) {
          return this.router.createUrlTree(['/home']);
        }
        return true;
      })
    );
  }
}
