import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService }      from '../../core/services/auth.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { User } from '../../core/models/user.model';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss']
})
export class HeaderComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  favoritesCount = 0;
  isAdmin        = false;

  private readonly subs = new Subscription();

  constructor(
    public  readonly authService:      AuthService,
    private readonly favoritesService: FavoritesService,
    private readonly router:           Router
  ) {}

  ngOnInit(): void {
    this.subs.add(
      this.authService.currentUser$.subscribe(u => {
        this.currentUser = u;
        this.isAdmin     = u?.role === 'admin';
      })
    );
    this.subs.add(
      this.favoritesService.favorites$.subscribe(f => (this.favoritesCount = f.length))
    );
  }

  logout(): void {
    this.authService.logout();
  }

  navigateTo(path: string): void {
    this.router.navigate([path]);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }
}
