import type { JoinResult, RoomAction, RoomState } from './types';

async function call<T>(res: Promise<Response>): Promise<T> {
  const r = await res;
  const body = await r.json().catch(() => ({ error: '通信に失敗した' }));
  if (!r.ok) throw new Error(body.error ?? '通信に失敗した');
  return body as T;
}

export const roomApi = {
  state: (code: string, pid: string) => call<RoomState>(fetch(`./api/room?code=${encodeURIComponent(code)}&pid=${encodeURIComponent(pid)}`, { cache: 'no-store' })),
  act: <T = { ok: true }>(a: RoomAction) =>
    call<T>(fetch('./api/room', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a) })),
  create: (name: string) => roomApi.act<JoinResult>({ action: 'create', name }),
  join: (code: string, name: string) => roomApi.act<JoinResult>({ action: 'join', code, name }),
};

const KEY = 'yanikaji:room';
export type Session = { code: string; pid: string };

export function loadSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return s?.code && s?.pid ? s : null;
  } catch {
    return null;
  }
}
export function saveSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    /* 保存できなくても遊べる */
  }
}
