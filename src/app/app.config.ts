import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { jwtInterceptor } from './interceptors/jwtinterceptor.interceptor';
// import { provideAnimations } from '@angular/platform-browser/animations';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    // 👇 Add withFetch() here:
    provideHttpClient(
      withFetch(),
      withInterceptors([jwtInterceptor]),
    ),
    // provideAnimations(),
  ]
};
