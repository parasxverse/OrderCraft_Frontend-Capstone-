import { CanActivateFn, ActivatedRouteSnapshot, Router } from '@angular/router';
import { AuthService } from '../services/authservice.service';
import { inject } from '@angular/core';

export const AuthGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }

  const expectedRoles: string[] = route.data?.['roles'];
  const userRole = auth.getRole()?.toUpperCase();

  if (expectedRoles && !expectedRoles.includes(userRole)) {
    alert('Unauthorized access');
    router.navigate(['/login']);
    return false;
  }

  return true;
};
