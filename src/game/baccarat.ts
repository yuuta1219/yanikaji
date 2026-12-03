/**
 * バカラ（8デッキのシュー）。
 * 賭け: プレイヤー（2倍で戻る）・バンカー（5% の手数料。1.95倍）・タイ（9倍 = 8:1）。
 * タイのとき、プレイヤーとバンカーへの賭けは戻ってくる。
 * 3枚目のルールはふつうのバカラのとおり。
 */
import { type Card, newDeck, shuffle } from './cards';
import { type Rng, cryptoRng } from './rng';

export type Side = 'player' | 'banker' | 'tie';
export type BacBets = Partial<Record<Side, number>>;

/** 10・J・Q・K は 0、A は 1 */
export function point(c: Card): number {
  if (c.rank === 14) return 1;
  return c.rank >= 10 ? 0 : c.rank;
}

export function total(cards: readonly Card[]): number {
  return cards.reduce((s, c) => s + point(c), 0) % 10;
}

export type BacResult = { player: Card[]; banker: Card[]; winner: Side };

/** shoe の先頭から引いていく（shoe は変わる） */
export function playRound(shoe: Card[]): BacResult {
  // 配る順は P B P B
  const [p1, b1, p2, b2] = shoe.splice(0, 4);
  const player = [p1, p2];
  const banker = [b1, b2];
  const p = total(player);
  const b = total(banker);
  if (p < 8 && b < 8) {
    let third: Card | undefined;
    if (p <= 5) {
      third = shoe.shift()!;
      player.push(third);
    }
    if (bankerDraws(b, third)) banker.push(shoe.shift()!);
  }
  const pt = total(player);
  const bt = total(banker);
  return { player, banker, winner: pt > bt ? 'player' : bt > pt ? 'banker' : 'tie' };
}

/** バンカーが3枚目を引くか（playerThird はプレイヤーの3枚目。引いていなければ undefined） */
export function bankerDraws(b: number, playerThird: Card | undefined): boolean {
  if (playerThird === undefined) return b <= 5;
  const t = point(playerThird);
  if (b <= 2) return true;
  if (b === 3) return t !== 8;
  if (b === 4) return t >= 2 && t <= 7;
  if (b === 5) return t >= 4 && t <= 7;
  if (b === 6) return t === 6 || t === 7;
  return false;
}

/** 戻ってくるコイン（賭け金こみ。バンカーの手数料は切り捨て） */
export function bacPayout(bets: BacBets, winner: Side): number {
  const p = bets.player ?? 0;
  const b = bets.banker ?? 0;
  const t = bets.tie ?? 0;
  if (winner === 'tie') return p + b + t * 9;
  if (winner === 'player') return p * 2;
  return b + Math.floor(b * 0.95);
}

export function newShoe(rng: Rng = cryptoRng): Card[] {
  return shuffle(newDeck(8), rng);
}
