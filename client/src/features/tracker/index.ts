export const loadTrackerScreen = () =>
  import('./screens/TrackerScreen').then((m) => m.TrackerScreen);
export { TrackerService } from './services/tracker.service';
