/**
 * スロット（3リール・1ライン）。
 * 3つそろうと倍率ぶん戻る。左から 🍒🍒 は2倍、左はしの 🍒 1つは1倍（賭け金が戻る）。
 * 重みと倍率で、払い戻し率（RTP）が 0.9〜1.0 になるようにしてある（テストで確かめる）。
 */
import { pickWeighted, type Rng, cryptoRng } from './rng';

export type Sym = 'cherry' | 'lemon' | 'clover' | 'bell' | 'diamond' | 'yani';

export const SYMBOLS: { id: Sym; face: string; weight: number; three: number }[] = [
  { id: 'cherry', face: '🍒', weight: 6, three: 5 },
  { id: 'lemon', face: '🍋', weight: 5, three: 10 },
  { id: 'clover', face: '🍀', weight: 4, three: 20 },
  { id: 'bell', face: '🔔', weight: 3, three: 40 },
  { id: 'diamond', face: '💎', weight: 2, three: 100 },
  { id: 'yani', face: 'ヤニ', weight: 1, three: 500 },
];

const W = SYMBOLS.map((s) => s.weight);

export function spinReels(rng: Rng = cryptoRng): [Sym, Sym, Sym] {
  return [0, 1, 2].map(() => SYMBOLS[pickWeighted(W, rng)].id) as [Sym, Sym, Sym];
}

/** 倍率（賭け金こみで何倍戻るか）。0 ならはずれ */
export function slotMultiplier(r: readonly Sym[]): number {
  if (r[0] === r[1] && r[1] === r[2]) return SYMBOLS.find((s) => s.id === r[0])!.three;
  if (r[0] === 'cherry' && r[1] === 'cherry') return 2;
  if (r[0] === 'cherry') return 1;
  return 0;
}

/** 理論上の払い戻し率（全部の組み合わせを数える） */
export function theoreticalRtp(): number {
  const total = W.reduce((a, b) => a + b, 0);
  let ev = 0;
  for (const a of SYMBOLS) for (const b of SYMBOLS) for (const c of SYMBOLS) {
    const p = (a.weight * b.weight * c.weight) / total ** 3;
    ev += p * slotMultiplier([a.id, b.id, c.id]);
  }
  return ev;
}

export const faceOf = (id: Sym) => SYMBOLS.find((s) => s.id === id)!.face;
