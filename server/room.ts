/**
 * 一服レースのルーム（サーバー側）。
 * ルーム1つ = ハッシュ1つ。フィールド:
 *   meta        … {round, seed, betEnd, raceStart}
 *   n:<pid> / c:<pid> / l:<pid> … 名前 / コイン / 借りた回数
 *   b:<pid>:<i> … いまのレースで i 番の子に賭けた額
 *   news:<seq>  … 速報（newsSeq で番号をふる）
 *   last        … 前のレースの結果（払い戻しは pid ごと）
 *   host        … ルームを作った人の pid（レースを始められるのはこの人だけ）
 *   paid:<round> / start:<round> … 二重に払い戻し・二重にスタートしないための印
 * レースの進み（賭け → レース → 結果）は時刻から決まるので、だれかが読みに来たときに結果を確定させる。
 */
import { raceNote, isReviveRound, CHARS, PLACES, REAL_AFTER_SEC, REAL_WIN_SEC, SITUATIONS, crowdOdds, drawSetup, guideChances, makeRace, seeded } from '../src/game/ippuku.js';
import { GAP_SEC, ROOM_COINS, ROOM_LOAN, betSec, netOf, type JoinResult, type News, type NewsKind, type Phase, type RoomAction, type RoomState } from '../src/online/types.js';
import type { Store } from './store.js';

const TTL = 60 * 60 * 12;
const MAX_PLAYERS = 40;
const KEEP_NEWS = 25;
const key = (code: string) => `yanikaji:room:${code}`;

type Meta = { round: number; seed: number; betEnd: number; raceStart: number };
type Last = { round: number; winner: number; note: string; odds: number | null; pool: number; pay: Record<string, [number, number]> };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const fmt = (n: number) => n.toLocaleString('ja-JP');

function randomId(len: number, chars: string): string {
  const a = new Uint32Array(len);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => chars[x % chars.length]).join('');
}

const newPid = () => randomId(16, 'abcdefghijkmnpqrstuvwxyz23456789');
const newCode = () => randomId(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ');
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;

function cleanName(name: unknown): string {
  const s = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 12);
  if (!s) throw new HttpError(400, '名前を入れてね');
  return s;
}

export function phaseOf(m: Meta, now: number): Phase {
  if (m.round === 0) return 'lobby';
  if (now < m.betEnd) return 'bet';
  if (now < m.raceStart + (REAL_WIN_SEC + REAL_AFTER_SEC) * 1000) return 'race';
  return 'result';
}

async function addNews(store: Store, code: string, text: string, kind: NewsKind) {
  const id = await store.hincrby(key(code), 'newsSeq', 1);
  await store.hset(key(code), { [`news:${id}`]: JSON.stringify({ id, text, kind }) });
  if (id > KEEP_NEWS) await store.hdel(key(code), [`news:${id - KEEP_NEWS}`]);
}

function betsOf(h: Record<string, string>) {
  const pools = CHARS.map(() => 0);
  const counts = CHARS.map(() => 0);
  const byPid: Record<string, number[]> = {};
  for (const [f, v] of Object.entries(h)) {
    if (!f.startsWith('b:')) continue;
    const [, pid, si] = f.split(':');
    const i = Number(si);
    const n = Number(v);
    if (!(n > 0) || !(i >= 0 && i < CHARS.length)) continue;
    pools[i] += n;
    counts[i]++;
    (byPid[pid] ??= CHARS.map(() => 0))[i] += n;
  }
  return { pools, counts, byPid };
}

/** レースが終わっていたら、1回だけ払い戻す */
async function settle(store: Store, code: string, h: Record<string, string>, now: number): Promise<boolean> {
  const m: Meta = JSON.parse(h.meta);
  if (phaseOf(m, now) !== 'result' || h[`paid:${m.round}`]) return false;
  if (!(await store.hsetnx(key(code), `paid:${m.round}`, '1'))) return false;

  const race = makeRace(m.seed, isReviveRound(m.round));
  const w = race.winner;
  const { pools, byPid } = betsOf(h);
  const total = pools.reduce((a, b) => a + b, 0);
  const odds = crowdOdds(guideChances(drawSetup(seeded(m.seed))), pools)[w];
  const pay: Last['pay'] = {};
  const name = (pid: string) => h[`n:${pid}`] ?? '？';
  const winnerName = race.runners[w].char.name;
  const note = raceNote(race);

  const news: [string, NewsKind][] = [];
  if (total > 0 && pools[w] === 0) news.push([`全員はずれ！ ${fmt(total)}枚はオーナーのもの`, 'info']);

  for (const [pid, bets] of Object.entries(byPid)) {
    const bet = bets.reduce((a, b) => a + b, 0);
    const back = odds ? Math.floor(bets[w] * odds) : 0;
    pay[pid] = [bet, back];
    let coins = Number(h[`c:${pid}`] ?? 0);
    if (back > 0) coins = await store.hincrby(key(code), `c:${pid}`, back);
    if (back >= bet * 4 && back - bet >= 2000) news.push([`🎉 ${name(pid)} さんが ${winnerName} で +${fmt(back)}枚！`, 'big']);
    if (coins < 10) {
      await store.hincrby(key(code), `c:${pid}`, ROOM_LOAN);
      const loans = await store.hincrby(key(code), `l:${pid}`, 1);
      news.push([`💸 ${name(pid)} さんがすっからかん。やにかわから ${fmt(ROOM_LOAN)}枚借りた（借金 ${fmt(ROOM_LOAN * loans)}枚）`, 'info']);
    }
  }
  // 新しい順に並ぶので、1着の知らせを最後に入れていちばん上に出す
  news.push([`第${m.round}レース 最後まで吸っていたのは ${winnerName}${odds ? `（×${odds.toFixed(1)}）` : ''}${note ? `。${note}` : ''}`, 'win']);
  const last: Last = { round: m.round, winner: w, note, odds, pool: total, pay };
  await store.hset(key(code), { last: JSON.stringify(last) });
  for (const [t, k] of news) await addNews(store, code, t, k);
  return true;
}

export async function getState(store: Store, code: string, pid: string | null, now: number): Promise<RoomState> {
  code = code.toUpperCase();
  let h = await store.hgetall(key(code));
  if (!h.meta) throw new HttpError(404, 'そのルームは見つからない');
  if (await settle(store, code, h, now)) h = await store.hgetall(key(code));

  const m: Meta = JSON.parse(h.meta);
  const phase = phaseOf(m, now);
  const { pools, counts, byPid } = betsOf(h);
  let setup: RoomState['setup'] = null;
  if (m.round > 0) {
    const s = drawSetup(seeded(m.seed));
    setup = { place: PLACES.indexOf(s.place), situations: s.situations.map((x) => SITUATIONS.indexOf(x)) };
  }
  const pids = Object.keys(h)
    .filter((f) => f.startsWith('n:'))
    .map((f) => f.slice(2));
  const players = pids
    .map((p) => ({ name: h[`n:${p}`], coins: Number(h[`c:${p}`] ?? 0), loans: Number(h[`l:${p}`] ?? 0), me: p === pid }))
    .sort((a, b) => netOf(b) - netOf(a));
  const news: News[] = Object.entries(h)
    .filter(([f]) => f.startsWith('news:'))
    .map(([, v]) => JSON.parse(v) as News)
    .sort((a, b) => b.id - a.id)
    .slice(0, 20);
  const meRow = pid && h[`n:${pid}`] ? { name: h[`n:${pid}`], coins: Number(h[`c:${pid}`] ?? 0), loans: Number(h[`l:${pid}`] ?? 0) } : null;
  const lastRaw: Last | null = h.last ? JSON.parse(h.last) : null;
  const myPay = lastRaw && pid ? lastRaw.pay[pid] : undefined;

  return {
    now,
    code,
    round: m.round,
    phase,
    betEnd: m.betEnd,
    raceStart: m.raceStart,
    setup,
    seed: m.round > 0 && now >= m.betEnd ? m.seed : null,
    pools,
    counts,
    myBets: (pid && byPid[pid]) || CHARS.map(() => 0),
    me: meRow,
    players,
    hostName: h.host ? (h[`n:${h.host}`] ?? null) : null,
    isHost: !h.host || (!!pid && pid === h.host),
    news,
    last: lastRaw && { round: lastRaw.round, winner: lastRaw.winner, note: lastRaw.note ?? '', odds: lastRaw.odds, pool: lastRaw.pool, mine: myPay ? { bet: myPay[0], back: myPay[1] } : null },
  };
}

async function addPlayer(store: Store, code: string, name: string, h: Record<string, string>): Promise<string> {
  if (Object.keys(h).filter((f) => f.startsWith('n:')).length >= MAX_PLAYERS) throw new HttpError(400, 'このルームは満員');
  const taken = new Set(Object.entries(h).filter(([f]) => f.startsWith('n:')).map(([, v]) => v));
  let n = name;
  for (let k = 2; taken.has(n); k++) n = `${name}${k}`;
  const pid = newPid();
  await store.hset(key(code), { [`n:${pid}`]: n, [`c:${pid}`]: ROOM_COINS, [`l:${pid}`]: 0 });
  await store.expire(key(code), TTL);
  await addNews(store, code, `${n} さんが入店`, 'info');
  return pid;
}

export async function act(store: Store, a: RoomAction, now: number): Promise<JoinResult | { ok: true }> {
  if (a.action === 'create') {
    const name = cleanName(a.name);
    let code = newCode();
    for (let k = 0; k < 10 && (await store.exists(key(code))); k++) code = newCode();
    const meta: Meta = { round: 0, seed: 0, betEnd: 0, raceStart: 0 };
    await store.hset(key(code), { meta: JSON.stringify(meta) });
    const pid = await addPlayer(store, code, name, {});
    await store.hset(key(code), { host: pid });
    return { code, pid };
  }

  const code = String(a.code ?? '').toUpperCase().trim();
  const h = await store.hgetall(key(code));
  if (!h.meta) throw new HttpError(404, 'そのルームは見つからない');

  if (a.action === 'join') {
    const pid = await addPlayer(store, code, cleanName(a.name), h);
    return { code, pid };
  }

  if (!h[`n:${a.pid}`]) throw new HttpError(403, 'このルームに入っていない');
  const m: Meta = JSON.parse(h.meta);
  const phase = phaseOf(m, now);

  if (a.action === 'start') {
    // 古いルーム（host がない）は、だれでも始められる
    if (h.host && h.host !== a.pid) throw new HttpError(403, 'レースを始められるのは、ルームを作った人だけ');
    if (phase === 'bet' || phase === 'race') return { ok: true };
    const round = m.round + 1;
    // 何人かが同時に押しても、始まるのは1回だけ
    if (!(await store.hsetnx(key(code), `start:${round}`, '1'))) return { ok: true };
    await settle(store, code, h, now);
    const old = Object.keys(h).filter((f) => f.startsWith('b:') || f.startsWith('paid:') || (f.startsWith('start:') && f !== `start:${round}`));
    await store.hdel(key(code), old);
    const betEnd = now + betSec(round) * 1000;
    const next: Meta = { round, seed: newSeed(), betEnd, raceStart: betEnd + GAP_SEC * 1000 };
    await store.hset(key(code), { meta: JSON.stringify(next) });
    await store.expire(key(code), TTL);
    const place = drawSetup(seeded(next.seed)).place;
    await addNews(store, code, `第${round}レース 受付開始！ 場面は「${place.name}」`, 'info');
    return { ok: true };
  }

  if (a.action === 'bet') {
    if (phase !== 'bet') throw new HttpError(400, 'いまは賭けられない');
    const i = Number(a.i);
    const amount = Math.floor(Number(a.amount));
    if (!(i >= 0 && i < CHARS.length) || !(amount > 0 && amount <= 1_000_000)) throw new HttpError(400, '賭け方がおかしい');
    const left = await store.hincrby(key(code), `c:${a.pid}`, -amount);
    if (left < 0) {
      await store.hincrby(key(code), `c:${a.pid}`, amount);
      throw new HttpError(400, 'コインが足りない');
    }
    const mine = await store.hincrby(key(code), `b:${a.pid}:${i}`, amount);
    if (mine >= 5000 && mine - amount < 5000) await addNews(store, code, `💸 ${h[`n:${a.pid}`]} さんが ${CHARS[i].name} に ${fmt(mine)}枚！`, 'bet');
    return { ok: true };
  }

  throw new HttpError(400, 'わからない操作');
}
