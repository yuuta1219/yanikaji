/** 0 以上 1 未満の乱数を返す関数。テストでは決まった値を返すものを渡す */
export type Rng = () => number;

/** ブラウザの暗号用乱数（Math.random より偏りがない） */
export const cryptoRng: Rng = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
};

/** 0 〜 n-1 の整数 */
export function randInt(n: number, rng: Rng = cryptoRng): number {
  return Math.floor(rng() * n);
}

/** 重みつきで1つ選ぶ（weights の添字を返す） */
export function pickWeighted(weights: readonly number[], rng: Rng = cryptoRng): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  return weights.length - 1;
}

/** 決まった順に値を返す乱数（テスト用）。使い切ったら最初に戻る */
export function seqRng(values: number[]): Rng {
  let i = 0;
  return () => values[i++ % values.length];
}
