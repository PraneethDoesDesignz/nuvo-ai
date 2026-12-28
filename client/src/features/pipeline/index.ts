export const loadPipelineScreen = () =>
  import('./screens/PipelineScreen').then((m) => m.PipelineScreen);
