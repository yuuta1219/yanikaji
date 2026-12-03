/**
 * ビデオポーカー（ジャックス・オア・ベター）。
 * 5枚配る → 残すカードを選ぶ → 残りを引きなおす → 役で払い戻し。
 * 払い戻しは「賭け金の何倍が戻るか」。ワンペアは J 以上のときだけ。
 */
import { type Card, newDeck, shuffle } from './cards';
import { type Rng, cryptoRng } from './rng';

export type Hand =
  | 'royal' | 'straightFlush' | 'four' | 'fullHouse' | 'flush' | 'straight'
  | 'three' | 'twoPair' | 'jacks' | 'none';

export const PAYTABLE: { hand: Hand; name: string; pay: number }[] = [
  { hand: 'royal', name: 'ロイヤルフラッシュ', pay: 800 },
  { hand: 'straightFlush', name: 'ストレートフラッシュ', pay: 50 },
  { hand: 'four', name: 'フォーカード', pay: 25 },
  { hand: 'fullHouse', name: 'フルハウス', pay: 9 },
  { hand: 'flush', name: 'フラッシュ', pay: 6 },
  { hand: 'straight', name: 'ストレート', pay: 4 },
  { hand: 'three', name: 'スリーカード', pay: 3 },
  { hand: 'twoPair', name: 'ツーペア', pay: 2 },
  { hand: 'jacks', name: 'ジャックス・オア・ベター', pay: 1 },
];

export function evaluate(cards: readonly Card[]): Hand {
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.values()].sort((a, b) => b - a);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const unique = counts.size === 5;
  const wheel = unique && ranks.join() === '2,3,4,5,14'; // A-2-3-4-5
  const straight = unique && (ranks[4] - ranks[0] === 4 || wheel);
  if (straight && flush) return ranks[0] === 10 ? 'royal' : 'straightFlush';
  if (groups[0] === 4) return 'four';
  if (groups[0] === 3 && groups[1] === 2) return 'fullHouse';
  if (flush) return 'flush';
  if (straight) return 'straight';
  if (groups[0] === 3) return 'three';
  if (groups[0] === 2 && groups[1] === 2) return 'twoPair';
  if (groups[0] === 2) {
    const pair = [...counts].find(([, n]) => n === 2)![0];
    if (pair >= 11) return 'jacks';
  }
  return 'none';
}

export function payOf(h: Hand): number {
  return PAYTABLE.find((p) => p.hand === h)?.pay ?? 0;
}

export function handName(h: Hand): string {
  return PAYTABLE.find((p) => p.hand === h)?.name ?? '役なし';
}

export type PokerRound = { deck: Card[]; hand: Card[] };

export function deal(rng: Rng = cryptoRng): PokerRound {
  const deck = shuffle(newDeck(), rng);
  return { hand: deck.splice(0, 5), deck };
}

/** held[i] が true のカードを残し、ほかを山から引きなおす */
export function draw(round: PokerRound, held: readonly boolean[]): Card[] {
  const deck = [...round.deck];
  return round.hand.map((c, i) => (held[i] ? c : deck.shift()!));
}
