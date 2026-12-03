/**
 * ルームのデータ置き場。ルーム1つ = ハッシュ1つ（1回の HGETALL で全部読めるように）。
 * 本番は Upstash Redis、手元（npm run dev）とテストはメモリ。
 */
import { Redis } from '@upstash/redis';

export interface Store {
  hgetall(key: string): Promise<Record<string, string>>;
  hget(key: string, field: string): Promise<string | null>;
  hset(key: string, values: Record<string, string | number>): Promise<void>;
  /** フィールドがなければ入れて true。あれば何もしないで false（二重の払い戻しを防ぐ） */
  hsetnx(key: string, field: string, value: string): Promise<boolean>;
  hincrby(key: string, field: string, n: number): Promise<number>;
  hdel(key: string, fields: string[]): Promise<void>;
  exists(key: string): Promise<boolean>;
  expire(key: string, sec: number): Promise<void>;
}

/** 値はすべて文字列で返す（Upstash は JSON を勝手にほどくので、そろえる） */
const str = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));

export function redisStore(): Store {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Upstash の環境変数（KV_REST_API_URL / KV_REST_API_TOKEN）がない');
  const r = new Redis({ url, token, automaticDeserialization: false });
  return {
    async hgetall(key) {
      // automaticDeserialization: false だと [field, value, field, value, ...] の配列で返ってくる
      const h = (await r.hgetall<Record<string, unknown>>(key)) as unknown;
      if (Array.isArray(h)) {
        const o: Record<string, string> = {};
        for (let i = 0; i + 1 < h.length; i += 2) o[String(h[i])] = str(h[i + 1]);
        return o;
      }
      return Object.fromEntries(Object.entries((h ?? {}) as Record<string, unknown>).map(([k, v]) => [k, str(v)]));
    },
    async hget(key, field) {
      const v = await r.hget<unknown>(key, field);
      return v === null || v === undefined ? null : str(v);
    },
    async hset(key, values) {
      await r.hset(key, values);
    },
    async hsetnx(key, field, value) {
      return (await r.hsetnx(key, field, value)) === 1;
    },
    async hincrby(key, field, n) {
      return r.hincrby(key, field, n);
    },
    async hdel(key, fields) {
      if (fields.length) await r.hdel(key, ...fields);
    },
    async exists(key) {
      return (await r.exists(key)) === 1;
    },
    async expire(key, sec) {
      await r.expire(key, sec);
    },
  };
}

export function memoryStore(): Store {
  const m = new Map<string, Map<string, string>>();
  const h = (key: string) => {
    let x = m.get(key);
    if (!x) m.set(key, (x = new Map()));
    return x;
  };
  return {
    async hgetall(key) {
      return Object.fromEntries(m.get(key) ?? []);
    },
    async hget(key, field) {
      return m.get(key)?.get(field) ?? null;
    },
    async hset(key, values) {
      for (const [k, v] of Object.entries(values)) h(key).set(k, String(v));
    },
    async hsetnx(key, field, value) {
      if (h(key).has(field)) return false;
      h(key).set(field, value);
      return true;
    },
    async hincrby(key, field, n) {
      const v = Number(h(key).get(field) ?? 0) + n;
      h(key).set(field, String(v));
      return v;
    },
    async hdel(key, fields) {
      for (const f of fields) m.get(key)?.delete(f);
    },
    async exists(key) {
      return (m.get(key)?.size ?? 0) > 0;
    },
    async expire() {},
  };
}
