import { createServer } from 'node:http';

export const createApp = (commit = 'local') =>
  createServer((req, res) => {
    const found = req.method === 'GET' && req.url === '/health';
    res.writeHead(found ? 200 : 404, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    });
    // The deploy workflow compares the commit to confirm the new version is live.
    res.end(JSON.stringify(found ? { ok: true, commit } : { error: 'Not found' }));
  });
