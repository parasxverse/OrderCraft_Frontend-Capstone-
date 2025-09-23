// import { bootstrapApplication } from '@angular/platform-browser';
// import { AppComponent } from './app/app.component';
// import { appConfig } from './app/app.config';
// import { mergeApplicationConfig } from '@angular/core';
// import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
// import { jwtInterceptor } from './app/interceptors/jwtinterceptor.interceptor';

// bootstrapApplication(AppComponent,
//   mergeApplicationConfig(appConfig, {
//     providers: [
//       provideHttpClient(withFetch(), withInterceptors([jwtInterceptor]))
//     ]
//   })
// );
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';


bootstrapApplication(AppComponent, appConfig);
