export const loadFindJobsScreen = () =>
  import('./screens/FindJobsScreen').then((m) => m.FindJobsScreen);
export const loadFoundersScreen = () =>
  import('./screens/FoundersScreen').then((m) => m.FoundersScreen);
