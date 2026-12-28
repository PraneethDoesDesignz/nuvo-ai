export { ResumeService } from './services/resume.service';
export type { Resume } from './services/resume.service';
export const loadResumeScreen = () => import('./screens/ResumeScreen').then((m) => m.ResumeScreen);
export const loadScoreScreen = () => import('./screens/ScoreScreen').then((m) => m.ScoreScreen);
