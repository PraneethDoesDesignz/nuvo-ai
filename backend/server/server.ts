import { createApp } from './app.ts';

createApp(process.env.RENDER_GIT_COMMIT).listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
