/** コインの残りなどを localStorage に保存する */
export type Save = {
  coins: number;
  /** すっからかんになって、やにかわから借りた回数 */
  loans: number;
  /** いちばん多く持っていたコイン */
  best: number;
  /** 10万枚をこえたと言われたか */
  richSaid: boolean;
};

export const START_COINS = 10000;
const KEY = 'yanikaji:v1';

export function newSave(): Save {
  return { coins: START_COINS, loans: 0, best: START_COINS, richSaid: false };
}

export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<Save>;
    if (typeof s.coins !== 'number') return null;
    return { ...newSave(), ...s };
  } catch {
    return null;
  }
}

export function writeSave(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // 保存できなくても遊べる
  }
}

/** 賭けの結果にオーナーがどう反応するか（bet: 賭けた額、back: 戻ってきた額） */
export function reaction(bet: number, back: number): 'jackpot' | 'bigWin' | 'win' | 'push' | 'lose' {
  if (back === 0) return 'lose';
  if (back === bet) return 'push';
  if (back < bet) return 'lose';
  if (back >= bet * 10 && back - bet >= 1000) return 'bigWin';
  return 'win';
}
