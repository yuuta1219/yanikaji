/**
 * 一服レースのバランスを数える。
 *   node --experimental-strip-types scripts/ippuku-balance.mts [レース数] [luck] [info] [--json]
 * 人気の順（見えている情報から見積もった勝率の順）ごとに、実際に勝った割合を出す。
 */
import { CHARS, PLACES, SITUATIONS, TUNE, makeRace, placeEffect, winChances } from '../src/game/ippuku.ts';

const [n = '2000', luck, info, slow] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (luck) TUNE.luck = Number(luck);
if (info) TUNE.info = Number(info);
if (slow) TUNE.shachoSlow = Number(slow);
const N = Number(n);
const rankWins = [0, 0, 0, 0, 0];
const charWins = CHARS.map(() => 0);
const minP: number[] = [];
let third = 0, kura = 0, called = 0, sleep = 0, decided = 0, shacho = 0, shachoWin = 0;
const placeChar = PLACES.map(() => CHARS.map(() => 0));
const placeN = PLACES.map(() => 0);
const sitWin = SITUATIONS.map(() => 0);
const sitN = SITUATIONS.map(() => 0);
for (let s = 1; s <= N; s++) {
  const r = makeRace(s * 7919);
  const p = winChances({ place: r.place, situations: r.runners.map((x) => x.situation) }, 400, s);
  const order = p.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  rankWins[order.indexOf(r.winner)]++;
  charWins[r.winner]++;
  minP.push(Math.min(...p));
  const pi = PLACES.indexOf(r.place);
  placeN[pi]++;
  placeChar[pi][r.winner]++;
  r.runners.forEach((x, i) => {
    const si = SITUATIONS.indexOf(x.situation);
    sitN[si]++;
    if (i === r.winner) sitWin[si]++;
  });
  if (r.runners.some((x) => x.cigs >= 3)) third++;
  if (r.runners.some((x) => x.kura)) kura++;
  if (r.runners.some((x) => x.called)) called++;
  if (r.events.some((e) => e.kind === 'sleep')) sleep++;
  decided += r.runners[r.order[3]].out;
  const si = r.runners.findIndex((x) => x.shacho);
  if (si >= 0) {
    shacho++;
    if (si === r.winner) shachoWin++;
  }
}
const out = {
  N, luck: TUNE.luck, info: TUNE.info,
  rankWins: rankWins.map((x) => x / N),
  charWins: charWins.map((x) => x / N),
  minPBuckets: [[0, 0.01], [0.01, 0.03], [0.03, 0.06], [0.06, 0.1], [0.1, 1]].map(([a, b]) => minP.filter((x) => x >= a && x < b).length / N),
  thirdRate: third / N, shachoRate: shacho / N, shachoWin: shachoWin / Math.max(shacho, 1), kuraRate: kura / N, calledRate: called / N, sleepRate: sleep / N,
  avgDecidedSec: decided / N,
  placeChar: placeChar.map((row, i) => row.map((x) => x / placeN[i])),
  sitWin: sitWin.map((x, i) => x / sitN[i]),
  effects: PLACES.map((p) => CHARS.map((c) => placeEffect(c, p))),
};
if (process.argv.includes('--json')) console.log(JSON.stringify(out));
else {
  const pct = (x: number) => (x * 100).toFixed(1) + '%';
  console.log(`luck ${TUNE.luck} / info ${TUNE.info} / ${N}レース`);
  console.log('人気順の勝率', out.rankWins.map(pct).join(' '));
  console.log('キャラの勝率', CHARS.map((c, i) => `${c.name} ${pct(out.charWins[i])}`).join(' / '));
  console.log(`3本目が出る ${pct(out.thirdRate)} / ヤニクラ ${pct(out.kuraRate)} / 電話 ${pct(out.calledRate)} / 寝落ち ${pct(out.sleepRate)} / 社長 ${pct(out.shachoRate)}（来た子が勝つ ${pct(out.shachoWin)}） / 決着まで平均 ${Math.round(out.avgDecidedSec)}秒`);
}
