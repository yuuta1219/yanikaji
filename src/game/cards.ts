import { randInt, type Rng, cryptoRng } from './rng';

export type Suit = 'S' | 'H' | 'D' | 'C';
/** rank: 2〜14（11=J, 12=Q, 13=K, 14=A） */
export type Card = { rank: number; suit: Suit };

export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const SUIT_FACE: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

export function rankFace(rank: number): string {
  return ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Record<number, string>)[rank] ?? String(rank);
}

export function isRed(c: Card): boolean {
  return c.suit === 'H' || c.suit === 'D';
}

export function newDeck(decks = 1): Card[] {
  const out: Card[] = [];
  for (let d = 0; d < decks; d++) for (const suit of SUITS) for (let rank = 2; rank <= 14; rank++) out.push({ rank, suit });
  return out;
}

/** フィッシャー–イェーツでまぜる（もとの配列を変える） */
export function shuffle<T>(a: T[], rng: Rng = cryptoRng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1, rng);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 文字で書いたカード（"AS", "10H", "QD"）を作る。テスト用 */
export function c(s: string): Card {
  const suit = s.slice(-1) as Suit;
  const r = s.slice(0, -1);
  const rank = ({ J: 11, Q: 12, K: 13, A: 14 } as Record<string, number>)[r] ?? Number(r);
  return { rank, suit };
}
