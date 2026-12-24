import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { provideRouter } from '@angular/router';
import { routes } from './app/app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { inject, provideAppInitializer } from '@angular/core';
import { OfflineApp } from './app/services/offline-app';
import { watchConnection } from './app/services/saved-recipes';

bootstrapApplication(App,
  {
    providers: [
      provideHttpClient(withInterceptors([watchConnection])),
      provideRouter(routes),
      provideAppInitializer(() => { inject(OfflineApp); })
    ]
  })
  .catch((err) => console.error(err));
