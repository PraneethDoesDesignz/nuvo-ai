import { Routes } from '@angular/router';
import { loadLoginScreen, signedIn } from '../features/auth';
import { loadHomeScreen } from '../features/home';
import { loadPipelineScreen } from '../features/pipeline';
import { loadPrepScreen } from '../features/prep';
import { loadFindJobsScreen, loadFoundersScreen } from '../features/find-jobs';
import { loadResumeScreen, loadScoreScreen } from '../features/resume';
import { loadSettingsScreen } from '../features/settings';
import { loadTodayScreen } from '../features/today';
import { loadTrackerScreen } from '../features/tracker';

export const routes: Routes = [
  { path: 'login', loadComponent: loadLoginScreen },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./AppShell').then((m) => m.AppShell),
    children: [
      { path: '', pathMatch: 'full', title: 'Home - NuvoAI', loadComponent: loadHomeScreen },
      { path: 'today', title: 'Today - NuvoAI', loadComponent: loadTodayScreen },
      { path: 'resume', title: 'Resume - NuvoAI', loadComponent: loadResumeScreen },
      { path: 'resume/score', title: 'Resume Score - NuvoAI', loadComponent: loadScoreScreen },
      { path: 'tracker', title: 'Tracker - NuvoAI', loadComponent: loadTrackerScreen },
      { path: 'find-jobs', title: 'Find Jobs - NuvoAI', loadComponent: loadFindJobsScreen },
      {
        path: 'find-jobs/founders',
        title: 'Startup Founders - NuvoAI',
        loadComponent: loadFoundersScreen,
      },
      { path: 'pipeline', title: 'Pipeline - NuvoAI', loadComponent: loadPipelineScreen },
      { path: 'prep', title: 'Prep - NuvoAI', loadComponent: loadPrepScreen },
      { path: 'settings', title: 'Settings - NuvoAI', loadComponent: loadSettingsScreen },
    ],
  },
  { path: '**', redirectTo: '' },
];
