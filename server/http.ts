/** /api/room の中身。Vercel の関数と、手元の Vite の両方から使う */
import { HttpError, act, getState } from './room.js';
import type { Store } from './store.js';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function handleRoom(req: Request, store: Store): Promise<Response> {
  try {
    const now = Date.now();
    if (req.method === 'GET') {
      const u = new URL(req.url);
      return json(await getState(store, u.searchParams.get('code') ?? '', u.searchParams.get('pid'), now));
    }
    if (req.method === 'POST') return json(await act(store, await req.json(), now));
    return json({ error: 'GET か POST だけ' }, 405);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'サーバーでエラーが起きた' }, 500);
  }
}
