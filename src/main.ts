import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { provideRouter } from '@angular/router';
import { routes } from './app/app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { watchConnection } from './app/services/saved-recipes';

bootstrapApplication(App,
  {
    providers: [
      provideHttpClient(withInterceptors([watchConnection])),
      provideRouter(routes)
    ]
  })
  .catch((err) => console.error(err));
