/** Vercel の関数。データは Upstash Redis（Vercel の Marketplace でつなぐと環境変数が入る） */
import { handleRoom } from '../server/http.js';
import { redisStore } from '../server/store.js';

export function GET(req: Request) {
  return handleRoom(req, redisStore());
}

export function POST(req: Request) {
  return handleRoom(req, redisStore());
}
