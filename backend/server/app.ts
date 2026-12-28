import { createServer, type IncomingMessage } from 'node:http';
import { adviseResume, readTargets } from './adviseResume.ts';
import { AiError } from './askGroq.ts';
import { labelResume } from './labelResume.ts';

const MAX_BODY_BYTES = 100 * 1024;
const AI_ROUTES = ['/ai/label-resume', '/ai/advise-resume'];

export interface AiConfig {
  supabaseUrl: string;
  publishableKey: string;
  groqUrl: string;
  groqKey: string;
  /** The only web address allowed to call the AI routes from a browser. */
  appOrigin: string;
}

export const createApp = (commit = 'local', ai?: AiConfig) =>
  createServer(async (req, res) => {
    const send = (status: number, body: object) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    // The deploy workflow compares the commit to confirm the new version is live.
    if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, commit });
    if (!AI_ROUTES.includes(req.url!) || !['POST', 'OPTIONS'].includes(req.method!))
      return send(404, { error: 'Not found' });
    if (!ai) return send(503, { error: 'AI is not set up on this server.' });

    res.setHeader('access-control-allow-origin', ai.appOrigin);
    res.setHeader('vary', 'origin');
    if (req.method === 'OPTIONS') {
      res.setHeader('access-control-allow-headers', 'authorization, content-type');
      res.setHeader('access-control-max-age', '600');
      return res.writeHead(204).end();
    }
    try {
      if (!(await signedInWithMfa(req.headers.authorization, ai)))
        return send(401, { error: 'Sign in again.' });
      const body = await readJson(req);
      if (typeof body?.text !== 'string' || !body.text.trim())
        return send(400, { error: 'Resume text is missing.' });
      const groq = { url: ai.groqUrl, key: ai.groqKey };
      if (req.url === '/ai/label-resume') return send(200, await labelResume(body.text, groq));
      const targets = readTargets(body.targets, body.text);
      if (!targets) return send(400, { error: 'The lines to rewrite are missing or wrong.' });
      send(200, await adviseResume(body.text, targets, groq));
    } catch (error) {
      if (error instanceof AiError) return send(error.status, { error: error.message });
      console.error(`${req.url} failed:`, (error as Error).name);
      send(500, { error: 'Something went wrong.' });
    }
  });

async function signedInWithMfa(authorization: string | undefined, ai: AiConfig) {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(authorization ?? '')?.[1];
  if (!token) return false;
  // Supabase checks the signature and expiry, so the claims can be trusted after this.
  const user = await fetch(`${ai.supabaseUrl}/auth/v1/user`, {
    headers: { authorization: `Bearer ${token}`, apikey: ai.publishableKey },
    signal: AbortSignal.timeout(10_000),
  });
  if (!user.ok) return false;
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).aal === 'aal2';
}

async function readJson(
  req: IncomingMessage,
): Promise<{ text?: unknown; targets?: unknown } | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new AiError(413, 'This resume is too long.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return null;
  }
}
