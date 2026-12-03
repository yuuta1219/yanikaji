import { useEffect, useRef, useState } from 'react';
import { bacPayout, newShoe, playRound, total, type BacBets, type BacResult, type Side } from '../game/baccarat';
import type { Card } from '../game/cards';
import { CardView, ChipPicker, fmt, type GameProps } from './common';
import { sfx } from './sound';

const SIDES: { side: Side; name: string; odds: string }[] = [
  { side: 'player', name: 'プレイヤー', odds: '1 : 1' },
  { side: 'tie', name: 'タイ', odds: '8 : 1' },
  { side: 'banker', name: 'バンカー', odds: '0.95 : 1' },
];
/** i 枚目を配る時刻（3枚目からは少し間をおく） */
const dealAt = (i: number) => 350 + i * 450 + Math.max(0, i - 3) * 300;
const WIN_NAME: Record<Side, string> = { player: 'プレイヤーの勝ち', banker: 'バンカーの勝ち', tie: 'タイ（引き分け）' };

export function Baccarat({ coins, spend, settle }: GameProps) {
  const [chip, setChip] = useState(100);
  const [bets, setBets] = useState<BacBets>({});
  const [shown, setShown] = useState<{ player: Card[]; banker: Card[] }>({ player: [], banker: [] });
  const [result, setResult] = useState<BacResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [road, setRoad] = useState<Side[]>([]);
  const [msg, setMsg] = useState('チップを置いて、ディール');
  const shoe = useRef<Card[]>(newShoe());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const sum = (bets.player ?? 0) + (bets.banker ?? 0) + (bets.tie ?? 0);

  function place(s: Side) {
    if (busy) return;
    if (sum + chip > coins) {
      setMsg('コインが足りないよ');
      return;
    }
    sfx.chip();
    if (result) {
      setResult(null);
      setShown({ player: [], banker: [] });
    }
    setBets((b) => ({ ...b, [s]: (b[s] ?? 0) + chip }));
  }

  function go() {
    if (busy || sum === 0 || !spend(sum)) return;
    if (shoe.current.length < 30) shoe.current = newShoe();
    const r = playRound(shoe.current);
    setBusy(true);
    setResult(null);
    setMsg('');
    // 配る順: P B P B、そのあと3枚目
    const order: [keyof typeof shown, Card][] = [
      ['player', r.player[0]], ['banker', r.banker[0]], ['player', r.player[1]], ['banker', r.banker[1]],
      ...(r.player[2] ? [['player', r.player[2]] as [keyof typeof shown, Card]] : []),
      ...(r.banker[2] ? [['banker', r.banker[2]] as [keyof typeof shown, Card]] : []),
    ];
    setShown({ player: [], banker: [] });
    order.forEach(([who, c], i) => {
      timers.current.push(
        window.setTimeout(() => {
          sfx.card();
          setShown((s) => ({ ...s, [who]: [...s[who], c] }));
        }, dealAt(i)),
      );
    });
    const end = dealAt(order.length - 1) + 700;
    timers.current.push(
      window.setTimeout(() => {
        const back = bacPayout(bets, r.winner);
        setResult(r);
        setRoad((rd) => [...rd, r.winner].slice(-36));
        setMsg(`${WIN_NAME[r.winner]}。${back > 0 ? `${fmt(back)} 枚の払い戻し` : ''}`);
        setBets({});
        setBusy(false);
        settle(sum, back);
      }, end),
    );
  }

  return (
    <div className="game baccarat">
      <div className="bac-table">
        {(['player', 'banker'] as const).map((who) => (
          <div key={who} className={`bac-side ${who}${result?.winner === who ? ' winner' : ''}`}>
            <h3>{who === 'player' ? 'PLAYER' : 'BANKER'}</h3>
            <div className="hand small">
              {shown[who].map((c, i) => <CardView key={i} card={c} />)}
            </div>
            <div className="bac-total">{shown[who].length ? total(shown[who]) : ''}</div>
          </div>
        ))}
      </div>
      <p className="msg">{msg}</p>

      <div className="bac-bets">
        {SIDES.map(({ side, name, odds }) => (
          <button key={side} className={`bac-spot ${side}${result?.winner === side ? ' winner' : ''}`} onClick={() => place(side)} disabled={busy}>
            <b>{name}</b>
            <small>{odds}</small>
            {bets[side] ? <span className="stack">{fmt(bets[side]!)}</span> : null}
          </button>
        ))}
      </div>

      <div className="controls">
        <ChipPicker value={chip} onChange={setChip} coins={coins} />
        <span className="betsum">賭け: {fmt(sum)}</span>
        <button className="btn ghost" onClick={() => setBets({})} disabled={busy || sum === 0}>クリア</button>
        <button className="btn gold" onClick={go} disabled={busy || sum === 0}>ディール</button>
      </div>

      <div className="road" aria-label="これまでの結果">
        {road.map((w, i) => <span key={i} className={`rd ${w}`}>{w === 'player' ? 'P' : w === 'banker' ? 'B' : 'T'}</span>)}
      </div>
    </div>
  );
}
