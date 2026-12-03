import { useRef, useState } from 'react';
import { BET_LABEL, WHEEL, colorOf, payout, spin, totalBet, type Bets } from '../game/roulette';
import { ChipPicker, fmt, type GameProps } from './common';
import { sfx } from './sound';

const SEG = 360 / WHEEL.length;
const SPIN_MS = 4200;

function Wheel({ rot, ball }: { rot: number; ball: number | null }) {
  const r = 100;
  return (
    <div className="wheel-wrap">
      <div className="wheel-pointer" />
      <svg viewBox="-110 -110 220 220" className="wheel" style={{ transform: `rotate(${rot}deg)`, transitionDuration: `${SPIN_MS}ms` }}>
        <circle r="108" fill="#5a3a1c" stroke="#c9a24a" strokeWidth="3" />
        {WHEEL.map((n, i) => {
          const a0 = ((i - 0.5) * SEG - 90) * (Math.PI / 180);
          const a1 = ((i + 0.5) * SEG - 90) * (Math.PI / 180);
          const col = colorOf(n);
          const fill = col === 'green' ? '#1f6b45' : col === 'red' ? '#a32228' : '#1b1b1f';
          const p = `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 0 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
          return (
            <g key={n}>
              <path d={p} fill={fill} stroke="#c9a24a" strokeWidth="0.6" />
              <text transform={`rotate(${i * SEG}) translate(0 -88)`} textAnchor="middle" dominantBaseline="middle" className={ball === n ? 'wn hit' : 'wn'}>
                {n}
              </text>
            </g>
          );
        })}
        <circle r="62" fill="#3b2614" stroke="#c9a24a" strokeWidth="2" />
        <circle r="18" fill="#c9a24a" />
        <path d="M0 -50 L6 0 L0 50 L-6 0 Z M-50 0 L0 6 L50 0 L0 -6 Z" fill="#e0c06a" />
      </svg>
    </div>
  );
}

export function Roulette({ coins, spend, settle }: GameProps) {
  const [chip, setChip] = useState(100);
  const [bets, setBets] = useState<Bets>({});
  const [last, setLast] = useState<Bets>({});
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [msg, setMsg] = useState('チップを選んで、盤に置いてね');
  const timer = useRef<number>(0);

  const sum = totalBet(bets);

  function place(key: string) {
    if (spinning) return;
    if (sum + chip > coins) {
      setMsg('コインが足りないよ');
      return;
    }
    sfx.chip();
    setResult(null);
    setBets((b) => ({ ...b, [key]: (b[key] ?? 0) + chip }));
  }

  function go() {
    if (spinning || sum === 0 || !spend(sum)) return;
    const n = spin();
    const i = WHEEL.indexOf(n as (typeof WHEEL)[number]);
    const target = -i * SEG;
    const base = rot - (((rot % 360) + 360) % 360);
    setRot(base + 360 * 6 + ((target % 360) + 360) % 360);
    setSpinning(true);
    setResult(null);
    setMsg('ノー・モア・ベット');
    const ticks = window.setInterval(() => sfx.tick(), 120);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      window.clearInterval(ticks);
      sfx.stop();
      const back = payout(bets, n);
      setResult(n);
      setHistory((h) => [n, ...h].slice(0, 14));
      setLast(bets);
      setBets({});
      setSpinning(false);
      setMsg(back > 0 ? `${n}！ ${fmt(back)} 枚の払い戻し` : `${n}。……はずれ`);
      settle(sum, back);
    }, SPIN_MS);
  }

  function rebet() {
    const s = totalBet(last);
    if (spinning || s === 0 || s > coins) return;
    sfx.chip();
    setBets(last);
  }

  const cell = (key: string, label: React.ReactNode, cls = '') => {
    const win = result !== null && key.startsWith('n:') && Number(key.slice(2)) === result;
    return (
      <button key={key} className={`rcell ${cls}${win ? ' win' : ''}`} onClick={() => place(key)} disabled={spinning}>
        {label}
        {bets[key] ? <span className="stack">{bets[key] >= 1000 ? `${bets[key] / 1000}K` : bets[key]}</span> : null}
      </button>
    );
  };

  const rows = [3, 2, 1].map((r) => Array.from({ length: 12 }, (_, k) => k * 3 + r));

  return (
    <div className="game roulette">
      <div className="roulette-top">
        <Wheel rot={rot} ball={result} />
        <div className="roulette-side">
          <div className={`rresult ${result !== null ? colorOf(result) : ''}`}>{result ?? '—'}</div>
          <div className="history">
            {history.map((n, i) => (
              <span key={i} className={`hdot ${colorOf(n)}`}>{n}</span>
            ))}
          </div>
          <p className="msg">{msg}</p>
        </div>
      </div>

      <div className="board-scroll">
        <div className="board">
          {cell('n:0', '0', 'zero green')}
          <div className="nums">
            {rows.map((row, ri) => (
              <div className="nrow" key={ri}>
                {row.map((n) => cell(`n:${n}`, n, colorOf(n)))}
                {cell(`c${3 - ri}`, BET_LABEL[`c${3 - ri}`], 'col')}
              </div>
            ))}
            <div className="nrow outs">
              {cell('d1', BET_LABEL.d1, 'wide4')}
              {cell('d2', BET_LABEL.d2, 'wide4')}
              {cell('d3', BET_LABEL.d3, 'wide4')}
              <span className="col-pad" />
            </div>
            <div className="nrow outs">
              {cell('low', BET_LABEL.low, 'wide2')}
              {cell('even', BET_LABEL.even, 'wide2')}
              {cell('red', '◆', 'wide2 red')}
              {cell('black', '◆', 'wide2 black')}
              {cell('odd', BET_LABEL.odd, 'wide2')}
              {cell('high', BET_LABEL.high, 'wide2')}
              <span className="col-pad" />
            </div>
          </div>
        </div>
      </div>

      <div className="controls">
        <ChipPicker value={chip} onChange={setChip} coins={coins} />
        <span className="betsum">賭け: {fmt(sum)}</span>
        <button className="btn ghost" onClick={() => setBets({})} disabled={spinning || sum === 0}>クリア</button>
        <button className="btn ghost" onClick={rebet} disabled={spinning || totalBet(last) === 0 || sum > 0}>同じ賭け</button>
        <button className="btn gold" onClick={go} disabled={spinning || sum === 0}>スピン</button>
      </div>
    </div>
  );
}
