import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/authservice.service';
import { inject } from '@angular/core';

export const AdminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const role = auth.getRole();
  if (role !== 'ADMIN') {
    router.navigate(['/unauthorized']); // Or redirect to /user
    return false;
  }
  return true;
};
