import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './core/config/app.config';
import { App } from './App';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
