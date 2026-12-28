export const loadPipelineScreen = () =>
  import('./screens/PipelineScreen').then((m) => m.PipelineScreen);
export { PipelineService } from './services/pipeline.service';
