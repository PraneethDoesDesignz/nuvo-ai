// Copies the public settings from the environment into the web app. Everything else stays out.
import { writeFileSync } from 'node:fs';

const { SUPABASE_URL: supabaseUrl = '', SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey = '' } =
  process.env;

if (!supabaseUrl.startsWith('https://')) throw new Error('SUPABASE_URL is missing or not https');
if (!supabasePublishableKey.startsWith('sb_publishable_'))
  throw new Error('SUPABASE_PUBLISHABLE_KEY is missing or is not a publishable key');

const apiUrl = process.env['API_URL'] || 'http://localhost:3000';
if (process.env['VERCEL'] && !apiUrl.startsWith('https://'))
  throw new Error('API_URL is missing or not https');

writeFileSync(
  new URL('../src/core/config/env.config.ts', import.meta.url),
  `// Generated from .env by scripts/writeEnvConfig.ts. Do not edit or commit.
export const env = ${JSON.stringify({ supabaseUrl, supabasePublishableKey, apiUrl }, null, 2)};
`,
);
