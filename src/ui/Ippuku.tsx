import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARS, REAL_WIN_SEC, fixedOdds, REVIVE_FREEZE_SEC, isReviveRound, makeRace, raceNote, reviveRealAt, winChances, worldTime } from '../game/ippuku';
import { randInt } from '../game/rng';
import { ChipPicker, fmt, type GameProps } from './common';
import { BetBoard } from './ippuku/BetBoard';
import { RaceView } from './ippuku/RaceView';
import { useRaceClock } from './ippuku/useRaceClock';
import { WinShow } from './ippuku/WinShow';
import { bgm, raceRate } from './bgm';
import { sfx } from './sound';

const empty = () => CHARS.map(() => 0);

/** 一服レース（1人で遊ぶ版）。オッズは、見えている情報から見積もった勝率で決まる */
export function Ippuku({ coins, spend, settle, onEvent }: GameProps & { onEvent?: (kind: 'third' | 'kura' | 'shacho', name: string) => void }) {
  const [seed, setSeed] = useState(() => randInt(2 ** 31));
  // 何レース目か。3レースに1回、復活のヤニカスが起きる
  const [round, setRound] = useState(1);
  const race = useMemo(() => makeRace(seed, isReviveRound(round)), [seed, round]);
  // 開発用: window.__seed(123) でレースを決める。__round(3) で復活のヤニカスが起きるレースにする
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __seed: setSeed, __round: setRound });
  }, []);
  const setup = useMemo(() => ({ place: race.place, situations: race.runners.map((r) => r.situation) }), [race]);
  const odds = useMemo(() => winChances(setup, 1500, seed ^ 0x5bd1e995).map(fixedOdds), [setup, seed]);
  const [chip, setChip] = useState(100);
  const [bets, setBets] = useState(empty);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [done, setDone] = useState<{ back: number; bet: number } | null>(null);
  const t = useRaceClock(startAt);
  const total = bets.reduce((a, b) => a + b, 0);
  const said = useRef(new Set<string>());

  // レース中の実況と、終わったときの払い戻し
  useEffect(() => {
    if (startAt === null || done) return;
    const w = worldTime(race, t);
    for (const e of race.events) {
      const k = `${e.t}:${e.who}`;
      if (e.big && e.t <= w && !said.current.has(k)) {
        said.current.add(k);
        if ((e.kind === 'third' || e.kind === 'kura' || e.kind === 'shacho') && !said.current.has(e.kind)) {
          said.current.add(e.kind);
          onEvent?.(e.kind, race.runners[e.who].char.name);
        }
        sfx.tick();
      }
    }
    const rv = reviveRealAt(race);
    if (rv !== null && t >= rv && !said.current.has('revive')) {
      said.current.add('revive');
      sfx.stop();
    }
    if (rv !== null && t >= rv + REVIVE_FREEZE_SEC && !said.current.has('revived')) {
      said.current.add('revived');
      sfx.big();
    }
    if (t < REAL_WIN_SEC) bgm.setRate(raceRate(t, REAL_WIN_SEC));
    if (t >= REAL_WIN_SEC && !said.current.has('win')) {
      said.current.add('win');
      bgm.stop();
      // 決着したらその場で表彰して、払い戻す
      const back = Math.floor(bets[race.winner] * odds[race.winner]);
      setDone({ back, bet: total });
      settle(total, back);
      if (back > 0) sfx.big();
      else sfx.win();
    }
  }, [t, startAt, done, race, bets, odds, total, settle, onEvent]);

  // 画面を出たら BGM を止める
  useEffect(() => () => bgm.stop(), []);

  function start() {
    if (total <= 0 || !spend(total)) return;
    sfx.chip();
    said.current = new Set();
    setStartAt(Date.now());
    bgm.start();
  }

  function next() {
    setSeed(randInt(2 ** 31));
    setRound((r) => r + 1);
    setBets(empty());
    setStartAt(null);
    setDone(null);
  }

  if (startAt === null) {
    return (
      <div className="game ippuku">
        <BetBoard
          place={race.place}
          situations={setup.situations}
          odds={odds}
          bets={bets}
          onAdd={(i) => {
            if (total + chip > coins) return;
            sfx.chip();
            setBets((b) => b.map((v, k) => (k === i ? v + chip : v)));
          }}
        />
        <div className="controls sticky">
          <ChipPicker value={chip} onChange={setChip} coins={coins - total} />
          <div className="row">
            <button className="btn ghost" onClick={() => setBets(empty())} disabled={!total}>やめる</button>
            <button className="btn gold big" onClick={start} disabled={!total}>
              {total ? `${fmt(total)} 枚でスタート` : '子をタップして賭ける'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const winner = race.runners[race.winner];
  const note = raceNote(race);
  return (
    <div className="game ippuku">
      <RaceView race={race} t={t} mine={bets} />
      {done && (
        <WinShow char={winner.char} odds={odds[race.winner]} note={note || 'みんな2本吸った'}>
          <div className={`win-pay ${done.back > 0 ? 'win' : 'lose'}`}>
            {done.back > 0 ? `+${fmt(done.back)} 枚！` : 'はずれ……'}
            {done.back > 0 && <small>{fmt(done.bet)} 枚賭けて</small>}
          </div>
          <button className="btn gold big" onClick={next}>次のレース</button>
        </WinShow>
      )}
    </div>
  );
}
