import { Routes } from '@angular/router';
import { loadLoginScreen, signedIn } from '../features/auth';
import { loadTodayScreen } from '../features/today';

export const routes: Routes = [
  { path: 'login', loadComponent: loadLoginScreen },
  { path: '', pathMatch: 'full', canActivate: [signedIn], loadComponent: loadTodayScreen },
  { path: '**', redirectTo: '' },
];
