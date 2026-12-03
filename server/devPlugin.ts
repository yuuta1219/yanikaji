/** 手元（npm run dev）で /api/room を動かす。データはメモリ（再起動で消える） */
import type { Plugin } from 'vite';
import { handleRoom } from './http.js';
import { memoryStore } from './store.js';

export function devRoomApi(): Plugin {
  const store = memoryStore();
  return {
    name: 'yanikaji-dev-room-api',
    configureServer(server) {
      server.middlewares.use('/api/room', async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const url = `http://localhost${req.originalUrl ?? req.url}`;
        const r = await handleRoom(new Request(url, { method: req.method, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined, headers: { 'content-type': 'application/json' } }), store);
        res.statusCode = r.status;
        r.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(await r.text());
      });
    },
  };
}
