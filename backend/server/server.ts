import { createApp } from './app.ts';

const { env } = process;
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, GROQ_API_KEY, GEMINI_API_KEY } = env;
const ready = SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY && GROQ_API_KEY;

createApp(
  env.RENDER_GIT_COMMIT,
  ready
    ? {
        supabaseUrl: SUPABASE_URL,
        publishableKey: SUPABASE_PUBLISHABLE_KEY,
        groqUrl: 'https://api.groq.com',
        groqKey: GROQ_API_KEY,
        geminiUrl: 'https://generativelanguage.googleapis.com',
        geminiKey: GEMINI_API_KEY,
        appOrigin: env.APP_ORIGIN || 'http://localhost:4200',
      }
    : undefined,
).listen(Number(env.PORT ?? 3000), '0.0.0.0');
