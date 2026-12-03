/**
 * ルーレット（ヨーロピアン。0 が1つ、0〜36 の37マス）。
 * 賭け方のキー:
 *   n:<数字>  1点賭け（36倍で戻る = 35:1）
 *   red / black / odd / even / low(1-18) / high(19-36)  （2倍で戻る）
 *   d1 / d2 / d3  ダース（1-12, 13-24, 25-36。3倍で戻る）
 *   c1 / c2 / c3  列（盤の横1列。c1 = 1,4,7…34。3倍で戻る）
 * 0 が出たら、外側の賭け（赤黒など）はすべて負け。
 */
import { randInt, type Rng, cryptoRng } from './rng';

/** ホイールの並び（0 から時計回り） */
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26] as const;

export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type Color = 'red' | 'black' | 'green';
export function colorOf(n: number): Color {
  if (n === 0) return 'green';
  return RED.has(n) ? 'red' : 'black';
}

export type Bets = Record<string, number>;

/** その賭けが当たったときに戻る倍率（賭け金こみ）。外れなら 0 */
export function multiplier(key: string, n: number): number {
  if (key.startsWith('n:')) return Number(key.slice(2)) === n ? 36 : 0;
  if (n === 0) return 0;
  switch (key) {
    case 'red': return RED.has(n) ? 2 : 0;
    case 'black': return RED.has(n) ? 0 : 2;
    case 'odd': return n % 2 === 1 ? 2 : 0;
    case 'even': return n % 2 === 0 ? 2 : 0;
    case 'low': return n <= 18 ? 2 : 0;
    case 'high': return n >= 19 ? 2 : 0;
    case 'd1': return n <= 12 ? 3 : 0;
    case 'd2': return n >= 13 && n <= 24 ? 3 : 0;
    case 'd3': return n >= 25 ? 3 : 0;
    case 'c1': return n % 3 === 1 ? 3 : 0;
    case 'c2': return n % 3 === 2 ? 3 : 0;
    case 'c3': return n % 3 === 0 ? 3 : 0;
  }
  throw new Error(`知らない賭け方: ${key}`);
}

/** 出た目に対して、戻ってくるコインの合計（賭け金こみ） */
export function payout(bets: Bets, n: number): number {
  let sum = 0;
  for (const [k, v] of Object.entries(bets)) sum += v * multiplier(k, n);
  return sum;
}

export function totalBet(bets: Bets): number {
  return Object.values(bets).reduce((a, b) => a + b, 0);
}

export function spin(rng: Rng = cryptoRng): number {
  return WHEEL[randInt(WHEEL.length, rng)];
}

export const BET_LABEL: Record<string, string> = {
  red: '赤', black: '黒', odd: '奇数', even: '偶数', low: '1〜18', high: '19〜36',
  d1: '1st 12', d2: '2nd 12', d3: '3rd 12', c1: '2to1', c2: '2to1', c3: '2to1',
};
