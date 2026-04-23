import { Component } from '@angular/core';

interface NavItem {
  label: string;
  icon: string;
  route: string;
}

@Component({
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss'],
})
export class AdminLayoutComponent {
  readonly navItems: NavItem[] = [
    { label: 'Dashboard',  icon: 'dashboard',        route: '/admin/dashboard'  },
    { label: 'Users',      icon: 'people',            route: '/admin/users'      },
    { label: 'Recipes',    icon: 'restaurant_menu',   route: '/admin/recipes'    },
    { label: 'Reviews',    icon: 'rate_review',       route: '/admin/reviews'    },
    { label: 'Meal Plans', icon: 'calendar_month',    route: '/admin/meal-plans' },
    { label: 'Favorites',  icon: 'favorite',          route: '/admin/favorites'  },
  ];

  sidebarCollapsed = false;

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  trackByRoute(_: number, item: NavItem): string { return item.route; }
}
